import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

for (const width of [375, 1280])
  for (const theme of ["light", "dark"]) {
    test(`inline settings navigation and saving ${width} ${theme}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 812 });
      const { requests, db } = await installBackend(page, theme);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto("/settings");
      await preparePageForReview(page, theme);
      if (width === 375) {
        await expect(page.locator(".studio-setting-card")).toHaveCount(10);
        await expect(page.locator(".studio-setting-card").first()).toHaveCSS(
          "height",
          "56px",
        );
        await expect(
          page.locator(".studio-setting-card strong").first(),
        ).toHaveCSS("font-size", "15px");
        await expect(
          page.locator(".studio-setting-card strong").first(),
        ).toHaveCSS("font-weight", "500");
        await page
          .locator(".studio-setting-card")
          .filter({ hasText: "请求配置" })
          .click();
      } else {
        await expect(page.locator("#settings-detail-title")).toHaveText(
          "GitHub 配置",
        );
        await expect(page.locator(".studio-setting-card")).toHaveCount(0);
        await page
          .locator(".studio-settings-subnav")
          .getByRole("link", { name: "请求配置", exact: true })
          .click();
      }
      await expect(page).toHaveURL(/\/settings\/requests$/);
      await expect(page.locator(".studio-route-dialog")).toHaveCount(0);
      const timeout = page.locator("#timeoutInput");
      await timeout.fill("12345");
      await page.locator(".cancel-btn").click();
      await expect(timeout).toHaveValue("10000");
      expect(requests.filter((r) => r.method === "PATCH")).toHaveLength(0);
      await timeout.fill("12345");
      await page.locator(".save-btn").click();
      await expect.poll(() => db.settings.defaultTimeout).toBe("12345");
      await expect(page).toHaveURL(/\/settings\/requests$/);
      await page.reload();
      await expect(timeout).toHaveValue("12345");
      await preparePageForReview(page, theme);
      await page.screenshot({
        path: info.outputPath(`request-${width}-${theme}.png`),
        fullPage: true,
      });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(axe.violations).toEqual([]);
      if (width === 375) {
        await page
          .locator(".studio-settings-heading")
          .getByRole("button")
          .click();
        await expect(page).toHaveURL(/\/settings$/);
        await expect(page.locator(".studio-setting-card")).toHaveCount(10);
        await expect(page.locator('[data-group="requests"]')).toBeFocused();
      } else {
        await page
          .locator(".studio-settings-subnav")
          .getByRole("link", { name: "缓存配置", exact: true })
          .click();
        await page.goBack();
        await expect(page.locator("#settings-detail-title")).toHaveText(
          "请求配置",
        );
        await page.goForward();
        await expect(page.locator("#settings-detail-title")).toHaveText(
          "缓存配置",
        );
        await page.reload();
        await expect(page.locator("#settings-detail-title")).toHaveText(
          "缓存配置",
        );
      }
      expect(errors).toEqual([]);
    });
  }

test("logs stay on the settings route and legacy links enter inline groups", async ({
  page,
}) => {
  await installBackend(page);
  await page.goto("/my?tab=cache");
  await expect(page.locator("#settings-detail-title")).toHaveText("缓存配置");
  await page.goto("/settings/more");
  await expect(page).toHaveURL(/\/settings\/appearance$/);
  await expect(page.locator(".studio-appearance-form")).toBeVisible();
  await page
    .locator(".studio-settings-subnav")
    .getByRole("button", { name: "Sub-Store 日志", exact: true })
    .click();
  await expect(page.locator(".logs-overlay-panel")).toBeVisible();
  await expect(page).toHaveURL(/\/settings\/appearance$/);
});

test("appearance settings keep changes as a draft until save", async ({
  page,
}) => {
  const { requests, db } = await installBackend(page);
  await page.goto("/settings/appearance");
  const toggle = page.locator("#appearance-useNarrowModeOnWideScreen");
  const before = db.settings.appearanceSetting.useNarrowModeOnWideScreen;
  await toggle.click();
  expect(requests.filter((r) => r.method === "PATCH")).toHaveLength(0);
  await page.locator(".cancel-btn").click();
  expect(db.settings.appearanceSetting.useNarrowModeOnWideScreen).toBe(before);
  await toggle.click();
  await page.locator(".save-btn").click();
  await expect
    .poll(() => db.settings.appearanceSetting.useNarrowModeOnWideScreen)
    .toBe(true);
});

for (const width of [375, 1280])
  for (const theme of ["light", "dark"]) {
    test(`all settings groups remain usable ${width} ${theme}`, async ({
      page,
    }, info) => {
      test.setTimeout(120000);
      await page.setViewportSize({ width, height: 812 });
      await installBackend(page, theme);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      for (const group of [
        "github",
        "requests",
        "cache",
        "frontend",
        "appearance",
        "backends",
        "backup",
        "language",
        "about",
      ]) {
        await page.goto("/settings/" + group);
        await preparePageForReview(page, theme);
        await expect(page.locator("#settings-detail-title")).toBeVisible();
        await expect(page.locator(".studio-route-dialog")).toHaveCount(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: info.outputPath(`${group}-${width}-${theme}.png`),
          fullPage: true,
        });
        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(axe.violations, group).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }

test("backend forms check real endpoints, save edits and cancel without changing storage", async ({
  page,
}) => {
  await installBackend(page);
  await page.goto("/settings/backends");
  await page.getByRole("button", { name: "新建后端", exact: true }).click();
  await page.locator("#backend-name").fill("test-backend");
  await page.locator("#backend-url").fill("http://127.0.0.1:4402");
  await page.getByRole("button", { name: "检查连接", exact: true }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.locator(".save-btn").click();
  await expect(
    page
      .locator(".studio-settings-backend")
      .filter({ hasText: "test-backend" }),
  ).toBeVisible();
  await page
    .locator(".studio-settings-backend")
    .filter({ hasText: "test-backend" })
    .getByRole("button", { name: "编辑配置", exact: true })
    .click();
  await page.locator("#backend-name").fill("discarded-name");
  await page.locator(".cancel-btn").click();
  await expect(
    page
      .locator(".studio-settings-backend")
      .filter({ hasText: "discarded-name" }),
  ).toHaveCount(0);
  await page
    .locator(".studio-settings-backend")
    .filter({ hasText: "test-backend" })
    .getByRole("button", { name: "编辑配置", exact: true })
    .click();
  await page.locator("#backend-url").fill("http://localhost:4402");
  await page.locator(".save-btn").click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("hostAPI") || "{}").apis?.find(
            (api) => api.name === "test-backend",
          )?.url,
      ),
    )
    .toBe("http://localhost:4402");
});

test("appearance drafts start with the loaded backend settings", async ({
  page,
}) => {
  const { db } = await installBackend(page);
  db.settings.theme.auto = false;
  db.settings.appearanceSetting.isShowIcon = false;
  await page.goto("/settings/appearance");
  await expect(page.locator("main.studio-page")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  await expect(page.locator("#appearance-theme-auto")).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.locator("#appearance-isShowIcon")).toHaveAttribute(
    "aria-checked",
    "false",
  );
});
