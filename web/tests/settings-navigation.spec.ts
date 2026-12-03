import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

for (const width of [375, 1280])
  for (const theme of ["dark", "light"]) {
    test(`two preferences and current about page ${width} ${theme}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 900 });
      await installBackend(page, theme);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto("/settings");
      await preparePageForReview(page, theme);
      await expect(page.getByRole("combobox")).toHaveCount(2);
      await expect(page.locator(".studio-settings-subnav")).toHaveCount(0);
      await expect(page.getByRole("checkbox")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "清除后端数据", exact: true }),
      ).toHaveCount(0);
      await page.screenshot({
        path: info.outputPath(`preferences-${width}-${theme}.png`),
        fullPage: true,
      });
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(axe.violations).toEqual([]);
      await page.getByRole("link", { name: "关于", exact: true }).click();
      await expect(page).toHaveURL(/\/settings\/about$/);
      await expect(
        page.getByRole("link", { name: "源码与问题反馈", exact: false }),
      ).toHaveAttribute("href", "https://github.com/panghuli-studio/Sub-Store");
      await expect(
        page.getByRole("link", { name: "版本记录", exact: false }),
      ).toHaveAttribute(
        "href",
        "https://github.com/panghuli-studio/Sub-Store/releases",
      );
      await expect(page.locator(".studio-about-features")).toContainText(
        "订阅与组合",
      );
      await expect(page.locator(".studio-about-features")).toContainText(
        "文件",
      );
      await expect(page.locator(".studio-settings-about")).not.toContainText(
        /Gist|GitLab|Telegram|备份|日志/,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(`about-${width}-${theme}.png`),
        fullPage: true,
      });
      const aboutAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(aboutAxe.violations).toEqual([]);
      expect(errors).toEqual([]);
    });
  }

test("theme and language remain drafts until save and survive reload", async ({
  page,
}) => {
  const { db, requests } = await installBackend(page);
  await page.goto("/settings");
  await page.locator("#appearance-theme").click();
  await expect(page.getByRole("option")).toHaveText([
    "跟随系统",
    "浅色",
    "深色",
  ]);
  await page.getByRole("option", { name: "浅色", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator(".cancel-btn").click();
  await expect(page.locator("#appearance-theme")).toHaveText("深色");
  expect(requests.filter((r) => r.method === "PATCH")).toHaveLength(0);
  await page.locator("#appearance-theme").click();
  await page.getByRole("option", { name: "浅色", exact: true }).click();
  await page.locator("#appearance-language").click();
  await page.getByRole("option", { name: "English", exact: true }).click();
  await page.locator(".save-btn").click();
  await expect.poll(() => db.settings.theme.name).toBe("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#settings-detail-title")).toHaveText(
    "Appearance and language",
  );
  await page.reload();
  await expect(page.locator("#appearance-theme")).toHaveText("Light");
  await expect(page.locator("#appearance-language")).toHaveText("English");
});

test("system theme follows the OS while a manual theme stays selected", async ({
  page,
}) => {
  await installBackend(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings");
  await page.locator("#appearance-theme").click();
  await page.getByRole("option", { name: "跟随系统", exact: true }).click();
  await page.locator(".save-btn").click();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator("#appearance-theme").click();
  await page.getByRole("option", { name: "浅色", exact: true }).click();
  await page.locator(".save-btn").click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("failed preference saves preserve the current theme and language", async ({
  page,
}) => {
  await installBackend(page);
  await page.goto("/settings");
  await page.locator("#appearance-theme").click();
  await page.getByRole("option", { name: "浅色", exact: true }).click();
  await page.locator("#appearance-language").click();
  await page.getByRole("option", { name: "English", exact: true }).click();
  await page.route("**/api/settings", (r) =>
    r.request().method() === "PATCH"
      ? r.fulfill({
          status: 500,
          json: { status: "failed", error: { message: "Save failed" } },
        })
      : r.fallback(),
  );
  await page.locator(".save-btn").click();
  await expect(page.locator(".Toastify__toast--error")).toHaveCount(1);
  await expect(page.locator(".Toastify__toast--error")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("#settings-detail-title")).toHaveText("外观与语言");
  await expect(page.locator(".save-btn")).toBeEnabled();
});
