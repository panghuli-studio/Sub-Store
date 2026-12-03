import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";

test("retired routes, navigation and startup requests stay absent", async ({
  page,
}) => {
  const { requests } = await installBackend(page);
  await page.goto("/settings");
  await expect(page.locator("#appearance-theme")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /同步|备份|日志|高级设置/ }),
  ).toHaveCount(0);
  expect(
    requests.some(
      (r) =>
        /^\/api\/(artifacts?|sync|logs|storage)(\/|$)/.test(r.path) ||
        r.path === "/api/utils/backup",
    ),
  ).toBe(false);
  for (const path of [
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
  await page.goto("/settings");
  await expect(page.getByRole("combobox")).toHaveCount(2);
});


test('retired custom skins fall back to the approved system palettes', async ({page}) => {
  const {db}=await installBackend(page);
  db.settings.theme={auto:false,name:'mocha',dark:'monokai',light:'lightblue'};
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/settings');
  await expect(page.locator('#appearance-theme')).toHaveText('跟随系统');
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.emulateMedia({colorScheme:'light'});
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});
