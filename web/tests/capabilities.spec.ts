import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";

for (const simple of [false, true]) {
  test(`compact subscription cards omit type and summary rows (simple=${simple})`, async ({ page }) => {
    const { db } = await installBackend(page);
    db.settings.appearanceSetting.isSimpleMode = simple;
    db.settings.appearanceSetting.isSimpleShowRemark = true;
    db.subs[0].remark = 'A remark that belongs in the editor';
    await page.goto('/subs');
    await expect(page.locator('.studio-card')).toHaveCount(3);
    await expect(page.locator('.studio-card-type, .studio-card-detail, .studio-card-footer')).toHaveCount(0);
    await expect(page.locator('.studio-card').first()).not.toContainText(db.subs[0].remark);
    await page.getByRole('button', { name: 'JMS · 示例订阅', exact: true }).click();
    await expect(page.locator('.studio-route-dialog')).toBeVisible();
  });
  test(`compact sync cards expose the real switch without a description row (simple=${simple})`, async ({ page }) => {
    const { db } = await installBackend(page);
    db.settings.appearanceSetting.isSimpleMode = simple;
    db.settings.appearanceSetting.isSimpleShowRemark = true;
    db.artifacts[0].remark = 'A sync remark';
    await page.goto('/sync');
    const card = page.locator('.studio-card').first();
    await expect(card.getByRole('checkbox')).not.toBeChecked();
    await expect(card.locator('.studio-card-type, .studio-card-detail, .studio-card-footer')).toHaveCount(0);
    await expect(card).not.toContainText(db.artifacts[0].remark);
  });
}

test("log actions are reachable inside the route dialog", async ({ page }) => {
  await installBackend(page);
  await page.goto("/logs");
  await expect(page.locator(".logs-page-wrapper")).toBeVisible();
  const refresh = page.getByRole("button", { name: "刷新", exact: true });
  await expect(refresh).toBeEnabled();
  await refresh.click({ trial: true, timeout: 1500 });
  await page.getByRole("button", { name: "多选", exact: true }).click();
  await expect(page.locator(".logs-selection-actions")).toBeVisible();
});

test("saved collapsed sections can be restored without opening management", async ({ page }) => {
  await installBackend(page);
  await page.addInitScript(() => localStorage.setItem("sub-fold", JSON.stringify({ sub: { all: 1 }, col: { all: 1 } })));
  await page.goto("/subs");
  await expect(page.locator(".studio-card")).toHaveCount(0);
  await page.getByRole("button", { name: "展开全部分组", exact: true }).click();
  await expect(page.locator(".studio-card")).toHaveCount(3);
});

test("language preference remains reachable from settings", async ({ page }) => {
  await installBackend(page);
  await page.goto('/settings/language');
  await page.locator('.studio-settings-inline').getByRole('combobox').click();
  await page.getByRole('option', { name: 'English', exact: true }).click();
  await page.locator('.studio-settings-inline .save-btn').click();
  await expect(page.locator('#settings-detail-title')).toContainText('Language');
});

test("sync management keeps the upstream platform and empty-list guards", async ({ page }) => {
  const { db } = await installBackend(page);
  db.settings.syncPlatform = "gitlab";
  db.artifacts[0].sync = false;
  await page.goto("/sync");
  await page.getByRole("button", { name: "筛选与批量管理", exact: true }).click();
  const bulk = page.locator(".studio-management-bulk");
  await expect(bulk.getByRole("button", { name: "下载", exact: true })).toHaveCount(0);
  db.artifacts = [];
  await page.reload();
  await page.getByRole("button", { name: "筛选与批量管理", exact: true }).click();
  await expect(bulk.getByRole("button", { name: "上传", exact: true })).toHaveCount(0);
});

test("mobile search can expose both a source filter and collapsed state", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await installBackend(page);
  await page.addInitScript(() => {
    localStorage.setItem("sub-tag", "remote");
    localStorage.setItem("sub-fold", JSON.stringify({ sub: { remote: 1 } }));
  });
  await page.goto("/subs");
  const expand = page.getByRole("button", { name: "展开全部分组", exact: true });
  await expect(expand).toBeVisible();
  await expect(page.getByRole("button", { name: "清除筛选：远程订阅", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expand.click();
  await expect(page.locator(".studio-card")).toHaveCount(1);
});

test("sharing is gone from navigation, and its routes are not pages", async ({ page }) => {
  await installBackend(page);
  await page.goto("/subs");
  await expect(page.getByRole("link", { name: "分享", exact: true })).toHaveCount(0);
  await page.goto("/shares");
  await expect(page.locator(".studio-card")).toHaveCount(0);
  await expect(page.locator(".studio-detail-heading")).toHaveCount(0);
});

test("archive is gone from navigation, and its route is not a page", async ({ page }) => {
  await installBackend(page);
  await page.goto("/subs");
  await expect(page.getByRole("link", { name: "归档", exact: true })).toHaveCount(0);
  await page.goto("/archives");
  await expect(page.locator(".studio-card")).toHaveCount(0);
  await expect(page.locator(".studio-detail-heading")).toHaveCount(0);
});
