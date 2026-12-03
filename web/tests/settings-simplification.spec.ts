import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";

test("retired routes, navigation and startup requests stay absent", async ({
  page,
}) => {
  const { requests } = await installBackend(page);
  await page.goto("/about");
  await expect(page.locator("#about-title")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /同步|备份|日志|高级设置|设置/ }),
  ).toHaveCount(0);
  expect(
    requests.some(
      (r) =>
        /^\/api\/(artifacts?|sync|logs|storage)(\/|$)/.test(r.path) ||
        r.path === "/api/utils/backup",
    ),
  ).toBe(false);
  for (const path of [
    "/settings",
    "/settings/appearance",
    "/settings/language",
    "/my",
    "/sync",
    "/edit/sync/old-task",
    "/logs",
    "/settings/logs",
    "/settings/backup",
    "/settings/advanced",
    "/settings/api",
    "/settings/github",
  ]) {
    await page.goto(path);
    await expect(
      page.locator(
        ".studio-settings-inline,.logs-page-wrapper,.studio-card-artifact",
      ),
    ).toHaveCount(0);
  }
});

test("legacy appearance preferences cannot hide navigation or change the approved style", async ({
  page,
}) => {
  const { db } = await installBackend(page);
  Object.assign(db.settings.appearanceSetting, {
    isShowIcon: false,
    istabBar2: true,
    useNarrowModeOnWideScreen: true,
    iconFit: "fill",
    editorGroupingMode: "disabled",
  });
  await page.addInitScript(() => {
    localStorage.setItem("appearanceSetting.istabBar2", "1");
    localStorage.setItem("appearanceSetting.useNarrowModeOnWideScreen", "1");
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/files");
  await expect(page.locator(".studio-sidebar")).toBeVisible();
  await expect(
    page
      .locator(".studio-sidebar")
      .getByRole("link", { name: "文件", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".studio-symbol").first()).toBeVisible();
  await expect(page.locator(".studio-symbol").first()).toHaveCSS(
    "--studio-icon-fit",
    "contain",
  );
  await page.goto("/about");
  await expect(page.getByRole("combobox")).toHaveCount(0);
});
