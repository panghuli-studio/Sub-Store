import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";

const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

for (const width of [375, 1280])
  test(`a remote card shows when it was last updated ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const backend = await installBackend(page);
    const at = minutesAgo(12);
    backend.db.updateStatus = { "JMS-demo": { updatedAt: at } };
    await page.goto("/subs");

    const remote = page.locator(".studio-card", { hasText: "JMS · 示例订阅" });
    const line = remote.locator(".studio-card-subtitle");
    await expect(line).toHaveText("12分钟前更新");
    await expect(line).toHaveAttribute("title", /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

    const title = (await remote.locator(".studio-card-title").boundingBox())!;
    const sub = (await line.boundingBox())!;
    expect(sub.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    const actions = (await remote.locator(".studio-card-actions").boundingBox())!;
    const overlaps = sub.x < actions.x + actions.width && sub.x + sub.width > actions.x && sub.y < actions.y + actions.height && sub.y + sub.height > actions.y;
    expect(overlaps).toBe(false);
    if (width === 1280) expect((await remote.boundingBox())!.height).toBe(66);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

test("a remote card that was never fetched says so, and other cards show no time", async ({ page }) => {
  await installBackend(page);
  await page.goto("/subs");

  await expect(page.locator(".studio-card", { hasText: "JMS · 示例订阅" }).locator(".studio-card-subtitle")).toHaveText("尚未更新");
  await expect(page.locator(".studio-card", { hasText: "ByWave · 示例订阅" }).locator(".studio-card-subtitle")).toHaveCount(0);
  await expect(page.locator(".studio-card", { hasText: "全部来源 · 示例组合" }).locator(".studio-card-subtitle")).toHaveCount(0);
  await expect(page.locator("#app").getByText("尚未更新")).toHaveCount(1);
});

test("refreshing a card moves its update time to just now", async ({ page }) => {
  const backend = await installBackend(page);
  backend.db.updateStatus = { "JMS-demo": { updatedAt: minutesAgo(90) } };
  await page.goto("/subs");
  const line = page.locator(".studio-card", { hasText: "JMS · 示例订阅" }).locator(".studio-card-subtitle");
  await expect(line).toHaveText("1小时前更新");

  await page.route("**/download/**", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "proxies: []" }));
  await page.route("**/api/subs/update-status", (route) =>
    route.fulfill({ json: { status: "success", data: { "JMS-demo": { updatedAt: new Date().toISOString() } } } }),
  );
  await page.locator(".studio-card", { hasText: "JMS · 示例订阅" }).getByRole("button", { name: "立即更新", exact: true }).click();

  await expect(line).toHaveText("刚刚更新");
});
