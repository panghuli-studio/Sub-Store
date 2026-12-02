import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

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

const pill = (page: Page, name = NAME) => card(page, name).locator(".studio-auto-pill");
const interval = (page: Page) => pill(page).getByRole("combobox", { name: "更新间隔", exact: true });
const toggle = (page: Page) => pill(page).getByRole("switch", { name: "自动更新", exact: true });
const cardPatch = (requests: any[]) =>
  requests.filter((r) => r.method === "PATCH" && r.path === "/api/sub/JMS-demo");

test("automatic subscriptions look and behave as before", async ({ page }) => {
  const { requests } = await installBackend(page);
  await page.goto("/subs");
  await expect(card(page, NAME).getByRole("button", { name: "更新订阅" })).toBeVisible();
  await expect(page.locator(".studio-card-update")).toHaveCount(0);
  await expect(toggle(page)).toHaveAttribute("aria-checked", "true");
  await expect(interval(page)).toContainText("1 小时");
  await page.goto("/edit/subs/JMS-demo");
  await expect(select(page, "更新方式")).toHaveCount(0);
  await expect(select(page, "更新间隔")).toHaveCount(0);
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)).toBeTruthy();
  expect(patched(requests)).not.toHaveProperty("updateMode");
  expect(patched(requests)).not.toHaveProperty("updateInterval");
});

test("the card saves a new interval and nothing else", async ({ page }) => {
  const { requests, db } = await installBackend(page);
  await page.goto("/subs");
  await interval(page).click();
  await expect(page.getByRole("option")).toHaveText(["30 分钟", "1 小时", "6 小时", "24 小时"]);
  await page.getByRole("option", { name: "6 小时", exact: true }).click();
  await expect.poll(() => cardPatch(requests).length).toBe(1);
  expect(cardPatch(requests)[0].payload).toEqual({ updateInterval: 21600 });
  await expect(interval(page)).toContainText("6 小时");
  expect(db.subs[0].updateInterval).toBe(21600);

  await interval(page).click();
  await page.getByRole("option", { name: "1 小时", exact: true }).click();
  await expect.poll(() => cardPatch(requests).length).toBe(2);
  expect(cardPatch(requests)[1].payload).toEqual({ updateInterval: null });
});

test("the card switch turns automatic updates off and on, and hides the interval", async ({ page }) => {
  const { requests, db } = await installBackend(page);
  await page.route("**/api/subs/manual-status", (route) =>
    route.fulfill({ json: { status: "success", data: {} } }),
  );
  await page.goto("/subs");
  await toggle(page).click();
  await expect.poll(() => cardPatch(requests).length).toBe(1);
  expect(cardPatch(requests)[0].payload).toEqual({ updateMode: "manual" });
  await expect(toggle(page)).toHaveAttribute("aria-checked", "false");
  await expect(interval(page)).toHaveCount(0);
  await expect(card(page, NAME)).toContainText("仅手动");
  expect(db.subs[0].updateMode).toBe("manual");

  await toggle(page).click();
  await expect.poll(() => cardPatch(requests).length).toBe(2);
  expect(cardPatch(requests)[1].payload).toEqual({ updateMode: null });
  await expect(toggle(page)).toHaveAttribute("aria-checked", "true");
  await expect(interval(page)).toBeVisible();
});

test("a failed save puts the card back and says so", async ({ page }) => {
  const { db } = await installBackend(page);
  await page.route("**/api/sub/JMS-demo", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ json: { status: "failed", error: { code: "X", message: "磁盘已满" } } })
      : route.fallback(),
  );
  await page.goto("/subs");
  await toggle(page).click();
  await expect(page.getByText("保存自动更新设置失败：磁盘已满")).toBeVisible();
  await expect(toggle(page)).toHaveAttribute("aria-checked", "true");
  await interval(page).click();
  await page.getByRole("option", { name: "24 小时", exact: true }).click();
  await expect(interval(page)).toContainText("1 小时");
  expect(db.subs[0].updateMode).toBeUndefined();
});

test("only remote subscriptions get the switch", async ({ page }) => {
  await installBackend(page);
  await page.goto("/subs");
  await expect(page.locator(".studio-auto-pill")).toHaveCount(1);
  await expect(pill(page, "ByWave · 示例订阅")).toHaveCount(0);
  await expect(pill(page, "全部来源 · 示例组合")).toHaveCount(0);
});

for (const theme of ["dark", "light"])
  test(`the pill passes axe (${theme})`, async ({ page }) => {
    await installBackend(page, theme);
    await page.goto("/subs");
    await preparePageForReview(page, theme);
    await expect(pill(page)).toBeVisible();
    expect((await new AxeBuilder({ page }).include(".studio-auto-pill").analyze()).violations).toEqual([]);
    await toggle(page).click();
    expect((await new AxeBuilder({ page }).include(".studio-auto-pill").analyze()).violations).toEqual([]);
  });

test("saving in the editor keeps the update mode and interval set from the card", async ({ page }) => {
  const { requests, db } = await installBackend(page);
  db.subs[0].updateMode = "manual";
  db.subs[0].updateInterval = 21600;
  await page.route("**/api/subs/manual-status", (route) =>
    route.fulfill({ json: { status: "success", data: {} } }),
  );
  await page.goto("/edit/subs/JMS-demo");
  await editor(page).locator(".submit-btn").click();
  await expect.poll(() => patched(requests)).toBeTruthy();
  expect(patched(requests).updateMode).toBe("manual");
  expect(patched(requests).updateInterval).toBe(21600);
});

test("the editor opens the subscription site, origin only", async ({ page }) => {
  const { db } = await installBackend(page);
  db.subs[0].url = "https://example.com/path/sub?token=secret#noFlow\nhttps://other.example/x";
  await page.goto("/edit/subs/JMS-demo");
  const link = editor(page).getByRole("link", { name: /打开订阅网站/ });
  await expect(link).toHaveAttribute("href", "https://example.com");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  const url = editor(page).getByRole("textbox", { name: /支持多行/ });
  await url.fill("http://example.com/plain");
  await expect(link).toHaveCount(0);
  await url.fill("https://[bad");
  await expect(link).toHaveCount(0);
  await url.fill("http://example.com/plain\nhttps://example.com");
  await expect(link).toHaveCount(0);
  await url.fill("\nhttps://example.com:8443/x?y=1");
  await expect(link).toHaveAttribute("href", "https://example.com:8443");
});
