import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";

const NAME = "JMS · 示例订阅";
const card = (page: Page, name: string) =>
  page.locator(".studio-card").filter({ has: page.getByRole("heading", { name, exact: true }) });
const editor = (page: Page) => page.locator(".studio-route-dialog");
const select = (page: Page, name: string) => editor(page).getByRole("combobox", { name, exact: true });
async function choose(page: Page, label: string, option: string) {
  await select(page, label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
const patched = (requests: any[]) =>
  requests.find((r) => r.method === "PATCH" && r.path === "/api/sub/JMS-demo")?.payload;

async function manualBackend(page: Page, status: { updatedAt: string | null; hasContent: boolean }) {
  const backend = await installBackend(page);
  backend.db.subs[0].updateMode = "manual";
  const state = { status, updates: 0, fail: "" };
  await page.route("**/api/subs/manual-status", (route) =>
    route.fulfill({ json: { status: "success", data: { "JMS-demo": state.status } } }),
  );
  await page.route("**/api/sub/update/JMS-demo", async (route) => {
    state.updates++;
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (state.fail) {
      return route.fulfill({
        status: 400,
        json: { status: "failed", error: { code: "MANUAL_UPDATE_FAILED", message: state.fail } },
      });
    }
    state.status = { updatedAt: "2026-11-28T06:32:00Z", hasContent: true };
    return route.fulfill({ json: { status: "success", data: { ...state.status, nodeCount: 3 } } });
  });
  return { ...backend, state };
}

test("a manual card shows its last update and updates only through its button", async ({ page }) => {
  const downloads: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/download/")) downloads.push(request.url());
  });
  const { state } = await manualBackend(page, { updatedAt: null, hasContent: false });
  await page.goto("/subs");
  const target = card(page, NAME);
  await expect(target).toContainText("仅手动 · 尚未更新");
  expect(state.updates).toBe(0);

  const button = target.getByRole("button", { name: "手动更新", exact: true });
  await button.click();
  await expect(target.locator(".studio-refresh")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText("已更新", { exact: true })).toBeVisible();
  await expect(target).toContainText(/仅手动 · 更新于 11\/2[78] \d\d:\d\d/);
  expect(state.updates).toBe(1);
  expect(downloads).toEqual([]);
  await expect(page).toHaveURL(/\/subs$/);
  expect((await new AxeBuilder({ page }).include(".studio-card").analyze()).violations).toEqual([]);
});

test("a failed manual update says why and that the old content stays", async ({ page }) => {
  const { state } = await manualBackend(page, { updatedAt: "2026-11-20T00:00:00Z", hasContent: true });
  state.fail = "未返回有效节点";
  await page.goto("/subs");
  const target = card(page, NAME);
  const before = await target.locator(".studio-card-update").textContent();
  await target.getByRole("button", { name: "手动更新", exact: true }).click();
  await expect(page.getByText("更新失败：未返回有效节点，已保留上次内容")).toBeVisible();
  await expect(target.locator(".studio-card-update")).toHaveText(before!.trim());
});

test("automatic subscriptions look and behave as before", async ({ page }) => {
  const { requests } = await installBackend(page);
  await page.goto("/subs");
  await expect(card(page, NAME).getByRole("button", { name: "更新订阅" })).toBeVisible();
  await expect(page.locator(".studio-card-update")).toHaveCount(0);
  await page.goto("/edit/subs/JMS-demo");
  await expect(select(page, "更新方式")).toContainText("自动");
  await expect(select(page, "更新间隔")).toContainText("默认（1 小时）");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)).toBeTruthy();
  expect(patched(requests)).not.toHaveProperty("updateMode");
  expect(patched(requests)).not.toHaveProperty("updateInterval");
});

test("the interval is saved, and manual only hides it and the cache switch", async ({ page }) => {
  const { requests, db } = await installBackend(page);
  db.subs[0].url = "https://example.com/subscription#cacheKey=keep-me";
  await page.goto("/edit/subs/JMS-demo");
  await choose(page, "更新间隔", "6 小时");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)?.updateInterval).toBe("21600");
  expect(patched(requests).url).toBe("https://example.com/subscription#cacheKey=keep-me");

  requests.length = 0;
  await page.goto("/edit/subs/JMS-demo");
  await choose(page, "更新方式", "仅手动");
  await expect(select(page, "更新间隔")).toHaveCount(0);
  await editor(page).getByRole("tab", { name: "请求与输出", exact: true }).click();
  await expect(editor(page).getByText("不使用缓存")).toHaveCount(0);
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)?.updateMode).toBe("manual");
});

test("switching back to automatic clears the stored mode", async ({ page }) => {
  const { requests, db } = await installBackend(page);
  db.subs[0].updateMode = "manual";
  await page.route("**/api/subs/manual-status", (route) =>
    route.fulfill({ json: { status: "success", data: {} } }),
  );
  await page.goto("/edit/subs/JMS-demo");
  await choose(page, "更新方式", "自动");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)).toBeTruthy();
  expect(patched(requests).updateMode).toBeNull();
});
