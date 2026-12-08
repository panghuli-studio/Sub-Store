import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";

const GiB = 1024 ** 3;
const card = (page: Page, name: string) =>
  page.locator(".studio-card").filter({ has: page.getByRole("heading", { name, exact: true }) });
const editor = (page: Page) => page.locator(".studio-route-dialog");
const quota = (page: Page) => editor(page).locator(".quota-fields");
const patched = (requests: any[], path = "/api/sub/JMS-demo") =>
  requests.find((r) => r.method === "PATCH" && r.path === path)?.payload;
async function choose(page: Page, label: string, option: string) {
  await quota(page).getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function openQuota(page: Page, name: string) {
  await card(page, name).getByRole("button", { name, exact: true }).click();
  await editor(page).getByRole("button", { name: /额度与重置/ }).click();
}

test("subscription cards list their actions, and open the editor elsewhere", async ({ page }) => {
  await installBackend(page);
  await page.goto("/subs");
  for (const [name, actions] of [
    ["JMS · 示例订阅", [/^立即更新/, "更新间隔", "预览处理结果", "订阅二维码", "测试全部节点", "删除订阅", "展开节点列表"]],
    ["ByWave · 示例订阅", [/^立即更新/, "预览处理结果", "节点二维码", "测试全部节点", "删除订阅", "展开节点列表"]],
    ["全部来源 · 示例组合", [/^立即更新/, "预览处理结果", "测试全部节点", "删除订阅", "展开节点列表"]],
  ] as const) {
    const buttons = card(page, name).locator(".studio-card-actions button");
    await expect(buttons).toHaveCount(actions.length);
    for (const [i, action] of actions.entries())
      await expect(buttons.nth(i)).toHaveAccessibleName(action);
  }
  await card(page, "JMS · 示例订阅").getByRole("button", { name: /^立即更新/ }).click();
  await expect(page).toHaveURL(/\/subs$/);

  // locator.click waits for the card to stop moving; raw mouse coordinates do not.
  const target = card(page, "ByWave · 示例订阅");
  await expect(page.locator("main.studio-page")).toHaveAttribute("aria-busy", "false");
  await target.click({ position: { x: 70, y: 5 } });
  await expect(page).toHaveURL(/\/edit\/subs\/ByWave-demo$/);

  await page.goto("/subs");
  const title = card(page, "全部来源 · 示例组合").getByRole("button", { name: "全部来源 · 示例组合", exact: true });
  await title.focus();
  await title.press("Enter");
  await expect(page).toHaveURL(/\/edit\/collections\/all$/);
});

test("quota disclosure exists only for single subscriptions and replaces the tab bar", async ({ page }) => {
  await installBackend(page);
  await page.goto("/edit/collections/all");
  await expect(editor(page).getByRole("tab")).toHaveCount(0);
  await expect(page.getByText("自定义流量信息")).toHaveCount(0);
  await page.goto("/edit/subs/JMS-demo");
  await expect(editor(page).getByRole("button", { name: /额度与重置/ })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByText("自定义流量信息")).toHaveCount(0);
});

test("values the subscription returns may stay blank; the rest block saving", async ({ page }) => {
  const { db, requests } = await installBackend(page);
  db.subs[0].noFlow = false;
  db.subs[0].subUserinfo = "plan_name=Legacy";
  db.preview = { total: 100 * GiB, used: 12.5 * GiB, expires: 1893456000 };
  await page.goto("/subs");
  await card(page, "JMS · 示例订阅").getByRole("button", { name: "JMS · 示例订阅", exact: true }).click();
  await editor(page).locator(".submit-btn").click();

  const dialog = page.getByText("请补全额度与重置信息").last();
  await expect(dialog).toBeVisible();
  await expect(editor(page).getByRole("button", { name: /额度与重置/ })).toHaveAttribute("aria-expanded", "true");
  expect(patched(requests)).toBeUndefined();
  await page.locator(".nut-dialog__footer-ok").filter({ hasText: "去修改" }).click();

  await expect(quota(page).getByRole("spinbutton", { name: "总流量（GB）" })).toHaveAttribute("placeholder", "订阅返回 100 GB");
  await expect(quota(page).getByRole("spinbutton", { name: "已用流量（GB）" })).toHaveAttribute("placeholder", "订阅返回 12.5 GB");
  await expect(quota(page)).toContainText("订阅返回 2030-01-01");
  const resetDay = quota(page).getByRole("spinbutton", { name: "每月几号重置" });
  await expect(resetDay).toHaveAttribute("aria-invalid", "true");
  await expect(resetDay).toBeFocused();
  await resetDay.fill("11");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)?.quota).toEqual({ plan: "cycle", reset: "monthly", resetDay: 11, expiry: "date" });
  expect(patched(requests).subUserinfo).toBe("plan_name=Legacy");
});

test("a local subscription saves an unlimited plan that never expires", async ({ page }) => {
  const { db, requests } = await installBackend(page);
  db.subs[1].noFlow = false;
  await page.goto("/subs");
  await openQuota(page, "ByWave · 示例订阅");
  await choose(page, "计费方式", "不限量");
  await choose(page, "有效期", "长期有效");
  await expect(quota(page).getByRole("spinbutton")).toHaveCount(0);
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests, "/api/sub/ByWave-demo")?.quota).toEqual({ plan: "unlimited", expiry: "forever" });
});

test("a day-count cycle and a re-entered used value are saved as filled", async ({ page }) => {
  const { db, requests } = await installBackend(page);
  db.subs[0].noFlow = false;
  db.subs[0].quota = { plan: "cycle", total: 100, used: 5, usedAt: "2026-01-02", reset: "monthly", resetDay: 3, expiry: "date", expire: "2027-01-15" };
  await page.goto("/subs");
  await openQuota(page, "JMS · 示例订阅");
  const used = quota(page).getByRole("spinbutton", { name: "已用流量（GB）" });
  await expect(used).toHaveValue("5");
  await used.fill("6");
  await used.fill("5");
  await choose(page, "重置方式", "每隔固定天数");
  await quota(page).getByLabel("任一次重置日期").fill("2026-11-05");
  await quota(page).getByRole("spinbutton", { name: "周期天数" }).fill("30");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)?.quota).toEqual({ plan: "cycle", total: 100, used: 5, reset: "days", startDate: "2026-11-05", cycleDays: 30, expiry: "date", expire: "2027-01-15" });
});

test("editors preserve unlimited and never-expiring plans behind compact cards", async ({ page }) => {
  const { db } = await installBackend(page);
  db.subs[0].noFlow = false;
  db.subs[1].noFlow = false;
  db.subs[0].quota = { plan: "unlimited", expiry: "forever" };
  db.subs[1].quota = { plan: "pack", total: 10, used: 4, expiry: "forever" };
  db.flow = {
    "JMS-demo": { quota: { plan: "unlimited" } },
    "ByWave-demo": { total: 10 * GiB, usage: { upload: 0, download: 4 * GiB }, quota: { plan: "pack" } },
  };
  await page.goto("/subs");
  await expect(page.locator('.studio-card-detail')).toHaveCount(0);
  await openQuota(page, 'JMS · 示例订阅');
  await expect(quota(page).getByRole('combobox').first()).toContainText('不限量');
  await expect(quota(page)).toContainText('长期有效');
  await page.goto('/subs');
  await openQuota(page, 'ByWave · 示例订阅');
  await expect(quota(page).getByRole('spinbutton', { name: '总流量（GB）', exact: true })).toHaveValue('10');
  await expect(quota(page).getByRole('spinbutton', { name: '已用流量（GB）', exact: true })).toHaveValue('4');
  await expect(quota(page)).toContainText('长期有效');
});

for (const [kind, name, path, display] of [
  ["subscription", "JMS-demo", "/api/sub/JMS-demo", "JMS · 示例订阅"],
  ["collection", "all", "/api/collection/all", "全部来源 · 示例组合"],
]) {
  test(`a ${kind} is deleted from its card`, async ({ page }) => {
    const { requests } = await installBackend(page);
    await page.goto("/subs");
    await card(page, display).getByRole("button", { name: "删除订阅", exact: true }).click();
    await expect(page.locator(".nut-dialog__footer-cancel:visible")).toHaveText("取消");
    await expect(page.getByText("归档", { exact: true })).toHaveCount(0);
    const deleted = page.waitForRequest((r) => r.method() === "DELETE" && new URL(r.url()).pathname === path);
    await page.locator(".nut-dialog__footer-ok").filter({ hasText: "确认删除" }).click();
    expect(new URL((await deleted).url()).searchParams.has("mode")).toBe(false);
    await expect.poll(() => requests.some((r) => r.method === "DELETE" && r.path === path)).toBe(true);
    await expect(page).toHaveURL(/\/subs$/);
    await expect(card(page, display)).toHaveCount(0);
  });
}

test("single subscriptions have cancel and save, while collections keep save", async ({ page }) => {
  await installBackend(page);
  await page.goto("/edit/subs/UNTITLED");
  await expect(editor(page).locator(".submit-btn")).toBeVisible();
  await expect(editor(page).getByRole("button", { name: "删除订阅" })).toHaveCount(0);
  for (const path of ["/edit/subs/JMS-demo", "/edit/collections/all"]) {
    await page.goto(path);
    await expect(editor(page).locator(".bottom-btn-wrapper .studio-button, .bottom-btn-wrapper .nut-button")).toHaveCount(path.includes("/subs/") ? 2 : 1);
    for (const name of ["删除订阅", "预览处理结果", "订阅二维码", "节点二维码"])
      await expect(editor(page).getByRole("button", { name })).toHaveCount(0);
  }
});

for (const width of [375, 1280]) {
  test(`editor actions stay inside the dialog at ${width}`, async ({ page }) => {
    await installBackend(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/edit/subs/JMS-demo");
    await expect(editor(page).locator(".submit-btn")).toBeVisible();
    await expect
      .poll(() =>
        editor(page).evaluate((dialog) => {
          const outer = dialog.getBoundingClientRect();
          const buttons = [...dialog.querySelectorAll(".bottom-btn-wrapper .studio-button, .bottom-btn-wrapper .nut-button")];
          return buttons.length === 2 && buttons.every((button) => {
            const r = button.getBoundingClientRect();
            return r.left >= outer.left && r.right <= outer.right && r.height >= 44;
          });
        }),
      )
      .toBe(true);
  });
}

for (const theme of ["dark"]) {
  test(`quota fields and editor actions pass axe, with errors shown (${theme})`, async ({ page }) => {
    const { db } = await installBackend(page, theme);
    db.subs[1].noFlow = false;
    await page.goto("/edit/subs/ByWave-demo");
    await editor(page).locator(".submit-btn").click();
    await page.locator(".nut-dialog__footer-ok").filter({ hasText: "去修改" }).click();
    await expect(page.locator(".nut-dialog")).toBeHidden();
    await expect(quota(page).getByRole("spinbutton", { name: "总流量（GB）" })).toHaveAttribute("aria-invalid", "true");
    const result = await new AxeBuilder({ page })
      .include(".quota-fields")
      .include(".bottom-btn-wrapper")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
  });
}
