import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";
import { preparePageForReview } from './pageReady';

test("search and management preserve the approved default card layout", async ({
  page,
}) => {
  await installBackend(page);
  await page.goto("/subs");
  const cards = page.locator(".studio-card");
  await expect(cards).toHaveCount(3);
  await expect(
    cards.first().locator(".studio-card-actions button"),
  ).toHaveCount(7);
  await expect(cards.first().getByRole("checkbox")).toHaveCount(0);
  await page.getByRole("searchbox").fill("ByWave");
  await expect(cards).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await expect(cards).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "筛选与批量管理", exact: true }),
  ).toHaveCount(0);
});

test("subscription editor retains URL, request fields and saving", async ({
  page,
}) => {
  const { db, requests } = await installBackend(page);
  await page.goto("/subs");
  db.subs[0].quota = { plan: "unlimited", expiry: "forever" };
  await page
    .locator(".studio-card")
    .first()
    .getByRole("button", { name: "JMS · 示例订阅", exact: true })
    .click();
  const popup = page.locator(".studio-route-dialog");
  await expect(popup).toBeVisible();
  await popup
    .locator("textarea:visible")
    .fill("https://example.invalid/updated");
  await expect(popup.getByRole("tab")).toHaveCount(0);
  await expect(popup.getByRole("button", {name:/额度与重置/})).toHaveAttribute("aria-expanded","false");
  await popup.locator(".submit-btn").click();
  await expect
    .poll(
      () =>
        requests.find(
          (r) => r.method === "PATCH" && r.path === "/api/sub/JMS-demo",
        )?.payload.url,
    )
    .toBe("https://example.invalid/updated");
});

test("saving a subscription keeps its existing processing chain unchanged", async ({
  page,
}) => {
  const { db, requests } = await installBackend(page);
  const process = [
    { type: "Script Operator", id: "script-1", args: { mode: "link", content: "https://example.invalid/a.js" }, customName: "custom", disabled: false, extra: "kept" },
    { type: "Quick Setting Operator", args: { useless: "DISABLE", udp: "DEFAULT" } },
    { type: "Sort Operator", id: "sort-1", args: "asc", disabled: true },
  ];
  db.subs[0].process = structuredClone(process);
  await page.goto("/edit/subs/JMS-demo");
  const popup = page.locator(".studio-route-dialog");
  await popup.locator("textarea:visible").fill("https://example.invalid/updated");
  await popup.locator(".submit-btn").click();
  await expect
    .poll(() => requests.find((r) => r.method === "PATCH" && r.path === "/api/sub/JMS-demo")?.payload.process)
    .toEqual(process);
});

test("collections edit without a tab bar and keep their processing chain", async ({
  page,
}) => {
  const { db, requests } = await installBackend(page);
  const process = [{ type: "Sort Operator", id: "sort-1", args: "desc", disabled: false }];
  db.collections[0].process = structuredClone(process);
  await page.goto("/edit/collections/all");
  const popup = page.locator(".studio-route-dialog");
  await expect(popup.getByRole("tab")).toHaveCount(0);
  await popup.locator(".submit-btn").click();
  await expect
    .poll(() => requests.find((r) => r.method === "PATCH" && r.path === "/api/collection/all")?.payload.process)
    .toEqual(process);
});

test("file actions stay visible and duplicate uses the original API", async ({
  page,
}) => {
  const { requests } = await installBackend(page);
  await page.goto("/files");
  const card = page.locator(".studio-card").first();
  await expect(card.locator(".studio-card-actions button")).toHaveCount(6);
  await expect(card.locator(".studio-card-extra")).toHaveCount(0);
  await card.getByRole("button", { name: "创建副本", exact: true }).click();
  await expect
    .poll(
      () =>
        requests.filter((r) => r.method === "POST" && r.path === "/api/files")
          .length,
    )
    .toBe(1);
  await expect(page.locator(".studio-card")).toHaveCount(6);
  const download = page.waitForEvent("download");
  await card.getByRole("button", { name: "导出配置", exact: true }).click();
  await download;
});


test('mobile add subscription keeps the URL field reachable',async({page})=>{
 await installBackend(page);await page.setViewportSize({width:375,height:900});await page.goto('/subs');await page.locator('.studio-card').first().waitFor();
 await page.getByRole('button',{name:'新建条目',exact:true}).click();await page.locator('.add-sub-popup').getByRole('link',{name:'单条订阅',exact:true}).click();
 await expect(page.locator('.studio-route-dialog textarea:visible')).toHaveCount(1);
});
