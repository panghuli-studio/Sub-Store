import { test, expect } from "@playwright/test";
if (
  process.env.LIVE_BACKEND_URL &&
  new URL(process.env.LIVE_BACKEND_URL).hostname !== "127.0.0.1"
)
  throw Error("Live checks require an isolated localhost backend");
test.describe("isolated real backend", () => {
  test.skip(
    !process.env.LIVE_BACKEND_URL,
    "Set LIVE_BACKEND_URL to the isolated backend",
  );
  test.use({ baseURL: process.env.LIVE_BACKEND_URL });
  test("subscription URL and theme save via original endpoints", async ({
    page,
    request,
  }) => {
    await page.addInitScript(() => localStorage.setItem("locale", "zh"));
    await page.goto("/subs");
    const card = page
      .locator(".studio-card")
      .filter({
        has: page.getByRole("heading", { name: "JMS · 示例订阅", exact: true }),
      });
    await card.getByRole("button", { name: "JMS · 示例订阅", exact: true }).click();
    const popup = page.locator(".studio-route-dialog");
    await expect(popup.locator("textarea:visible")).toHaveCount(1);
    await popup
      .locator("textarea:visible")
      .fill("https://example.invalid/updated");
    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "PATCH" &&
        r.url().includes("/api/sub/JMS-demo"),
    );
    await popup.locator(".submit-btn").click();
    expect((await (await saved).json()).status).toBe("success");
    const sub = await (await request.get("/api/sub/JMS-demo")).json();
    expect(sub.data.url).toBe("https://example.invalid/updated");
    await page.goto('/settings');
    await page.locator('#appearance-theme').click();
    await page.getByRole('option',{name:'浅色',exact:true}).click();
    const patched = page.waitForResponse(r=>r.request().method()==='PATCH'&&r.url().endsWith('/api/settings'));
    await page.locator('.save-btn').click();
    expect((await (await patched).json()).status).toBe('success');
    const settings=await (await request.get('/api/settings')).json();
    expect(settings.data.theme.name).toBe('light');
  });
  test("retired management APIs are unavailable", async ({request}) => {
    for(const path of ['/api/artifacts','/api/sync/artifacts','/api/utils/backup','/api/storage','/api/logs']) {
      expect((await request.get(path)).status(),path).toBe(404);
    }
    expect((await request.post('/api/storage',{data:{content:'{}'}})).status()).toBe(404);
    expect((await request.delete('/api/logs')).status()).toBe(404);
    const settings=await (await request.get('/api/settings')).json();
    expect(settings.data).not.toHaveProperty('logsMaxCount');
  });
  test("quota saves on the real backend and the editor deletes a subscription", async ({
    page,
    request,
  }) => {
    const name = "ui-quota-check";
    await request.post("/api/subs", {
      data: { name, displayName: name, source: "local", content: "", process: [] },
    });
    await page.addInitScript(() => localStorage.setItem("locale", "zh"));
    await page.goto("/subs");
    const card = page
      .locator(".studio-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    const open = () => card.getByRole("button", { name, exact: true }).click();
    const popup = page.locator(".studio-route-dialog");
    await open();
    await popup.getByRole("tab", { name: "额度", exact: true }).click();
    await popup.getByRole("spinbutton", { name: "总流量（GB）" }).fill("10");
    await popup.getByRole("spinbutton", { name: "已用流量（GB）" }).fill("4");
    await popup.getByRole("spinbutton", { name: "每月几号重置" }).fill("11");
    await popup.getByLabel("到期日").fill("2030-01-15");
    await popup.locator(".submit-btn").click();
    await expect(popup).toBeHidden();
    const flow = await (await request.get(`/api/sub/flow/${name}`)).json();
    expect(flow.data).toMatchObject({
      total: 10 * 1024 ** 3,
      quota: { plan: "cycle", totalSource: "manual", usedSource: "manual", resetSource: "manual", expireSource: "manual", usedStale: false },
    });
    expect(flow.data.quota.usedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await expect(card.locator('.studio-card-detail')).toHaveCount(0);
    await open();
    await popup.getByRole('tab', { name: '额度', exact: true }).click();
    await expect(popup.getByRole('spinbutton', { name: '总流量（GB）', exact: true })).toHaveValue('10');
    await expect(popup.getByRole('spinbutton', { name: '已用流量（GB）', exact: true })).toHaveValue('4');
    await page.goto('/subs');
    await expect(popup).toBeHidden();

    await card.getByRole("button", { name: "删除订阅", exact: true }).click();
    await page.locator(".nut-dialog__footer-ok").filter({ hasText: "确认删除" }).click();
    await expect(card).toHaveCount(0);
    expect((await request.get(`/api/sub/flow/${name}`)).status()).toBe(404);
  });
  test("a local subscription's node QR code comes from the real backend", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("locale", "zh"));
    await page.goto("/subs");
    await page
      .locator(".studio-card")
      .filter({ has: page.getByRole("heading", { name: "ByWave · 示例订阅", exact: true }) })
      .getByRole("button", { name: "节点二维码" })
      .click();
    const popup = page.locator(".studio-qr");
    await expect(popup.getByRole("textbox", { name: "节点" })).toHaveValue(/^ss:\/\/.+@127\.0\.0\.1:1.*#Local$/);
    await expect(popup.locator(".studio-qr-image")).toBeVisible();
  });
  test("file categories keep all resources reachable", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("locale", "zh"));
    await page.goto("/files");
    await expect(page.locator(".studio-card")).toHaveCount(5);
    await expect(page.locator(".studio-file-tabs")).toHaveCount(0);
    await page.getByRole("searchbox").fill("nodes");
    await expect(page.locator(".studio-card")).toHaveCount(2);
    await page.getByRole("searchbox").fill("import-urls");
    await expect(page.locator(".studio-card")).toHaveCount(1);
  });
});

test.describe("isolated permanent deletion", () => {
  test.skip(
    !process.env.LIVE_BACKEND_URL,
    "Requires an isolated localhost backend",
  );
  test.use({ baseURL: process.env.LIVE_BACKEND_URL });
  test("archive APIs and the advertised capability are absent", async ({ request }) => {
    const env = await (await request.get("/api/utils/env")).json();
    expect(env.data.feature?.archive).toBeUndefined();
    for (const [method, path] of [
      ["GET", "/api/archives"],
      ["GET", "/api/archives/legacy"],
      ["DELETE", "/api/archives/legacy"],
      ["POST", "/api/archives/legacy/restore"],
      ["POST", "/api/sort/archives"],
    ]) {
      const res = await request.fetch(path, { method });
      expect(res.status()).toBe(404);
    }
  });
  test("deleting a file is permanent and the archive mode is rejected", async ({
    page,
    request,
  }) => {
    const name = "ui-delete-check";
    await request.post("/api/files", {
      data: {
        name,
        displayName: name,
        source: "local",
        uiCategory: "config",
        content: "mode: rule",
        process: [],
      },
    });
    await page.addInitScript(() => localStorage.setItem("locale", "zh"));
    await page.goto("/files");
    const card = page
      .locator(".studio-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    const rejected = await request.delete(`/api/file/${name}?mode=archive`);
    expect(rejected.status()).toBe(400);
    expect((await rejected.json()).error.code).toBe("INVALID_DELETE_MODE");
    await expect(card).toHaveCount(1);
    await card.getByRole("button", { name: "删除", exact: true }).click();
    const deleted = page.waitForResponse(
      (r) =>
        r.request().method() === "DELETE" &&
        r.url().includes("/api/file/" + name),
    );
    await page.locator(".nut-dialog__footer-ok").filter({ hasText: "确认删除" }).click();
    expect((await (await deleted).json()).status).toBe("success");
    await expect(card).toHaveCount(0);
    const files = await (await request.get("/api/wholeFiles")).json();
    expect(files.data.some((file: any) => file.name === name)).toBe(false);
  });
});
