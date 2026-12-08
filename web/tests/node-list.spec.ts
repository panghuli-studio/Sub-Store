import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

const REMOTE = "JMS · 示例订阅";
const COLLECTION = "全部来源 · 示例组合";
const nodes = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ name: `节点 ${i + 1}`, type: i % 2 ? "vless" : "ss", server: "a.example.invalid", port: 8388 + i }));
const NOW = Date.now();

const card = (page: Page, name: string) =>
  page.locator(".studio-card").filter({ has: page.getByRole("heading", { name, exact: true }) });

async function backend(page: Page, options: { count?: number; history?: Record<string, { at: number; ms: number | null }[]>; latency?: (name: string) => number | null } = {}) {
  const installed = await installBackend(page, "dark");
  const list = nodes(options.count ?? 4);
  const speedPosts: { type: string; name: string; names: string[] }[] = [];
  await page.route("**/api/preview/*", (route) => {
    const processed = route.request().url().endsWith("/file") ? "proxies:\n  - name: x" : list;
    return route.fulfill({ json: { status: "success", data: { original: [], processed } } });
  });
  await page.route("**/api/proxy/parse", (route) =>
    route.fulfill({ json: { status: "success", data: { par_res: list } } }),
  );
  await page.route("**/api/speed**", async (route) => {
    const request = route.request();
    if (request.method() === "GET") {
      return route.fulfill({ json: { status: "success", data: options.history ?? {} } });
    }
    const body = request.postDataJSON();
    speedPosts.push({ type: body.type, name: body.name, names: body.nodes.map((n: any) => n.name) });
    const data = body.nodes.map((n: any) => {
      const ms = options.latency ? options.latency(n.name) : 100;
      return { name: n.name, ms, history: [{ at: Date.now(), ms }] };
    });
    return route.fulfill({ json: { status: "success", data } });
  });
  return { ...installed, speedPosts };
}

const names = (page: Page) => page.locator(".studio-node-name").allTextContents();

for (const width of [1280, 375]) {
  test(`expanding a subscription shows the node list and sorts it by latency (${width})`, async ({ page }) => {
    await backend(page, {
      history: {
        "节点 1": [{ at: NOW - 5 * 60000, ms: 300 }],
        "节点 2": [{ at: NOW - 5 * 60000, ms: null }],
        "节点 3": [{ at: NOW - 3 * 3600000, ms: 40 }],
      },
    });
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/subs");
    const item = card(page, REMOTE);
    const toggle = item.getByRole("button", { name: "展开节点列表" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(item.locator(".studio-node-panel")).toHaveCount(0);
    await toggle.click();
    const panel = item.locator(".studio-node-panel");
    await expect(panel).toBeVisible();
    const collapse = item.getByRole("button", { name: "收起节点列表" });
    await expect(collapse).toHaveAttribute("aria-expanded", "true");
    await expect(collapse).toHaveAttribute("aria-controls", (await panel.getAttribute("id"))!);
    await expect(item.locator(".studio-node-tile")).toHaveCount(4);
    expect(await names(page)).toEqual(["节点 3", "节点 1", "节点 2", "节点 4"]);
    await expect(item.locator(".studio-node-tile").first()).toContainText("3 小时前");
    await expect(item.locator(".studio-node-tile").nth(2)).toContainText("超时");
    await expect(item.locator(".studio-node-tile").nth(3)).toContainText("—");
    await expect(item.locator(".studio-node-count")).toContainText("共 4 个节点");
    expect(await item.locator(".studio-node-tile").first().getAttribute("data-level")).toBe("ok");
    expect(await item.locator(".studio-node-tile").nth(1).getAttribute("data-level")).toBe("warn");
    expect(await item.locator(".studio-node-tile").nth(2).getAttribute("data-level")).toBe("bad");

    const measure = await page.evaluate(() => {
      const el = document.querySelector(".studio-card.is-open")!;
      const grid = el.closest(".list-draggable")!.getBoundingClientRect();
      const buttons = [...el.querySelectorAll(".studio-node-panel button, .studio-card-toggle")].map((b) => b.getBoundingClientRect());
      return {
        full: Math.abs(el.getBoundingClientRect().width - grid.width) < 1,
        overflow: document.documentElement.scrollWidth > innerWidth,
        smallest: Math.min(...buttons.map((b) => Math.min(b.width, b.height))),
      };
    });
    expect(measure.full).toBe(true);
    expect(measure.overflow).toBe(false);
    expect(measure.smallest).toBeGreaterThanOrEqual(40);
    const violations = (await new AxeBuilder({ page }).include(".studio-card.is-open").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations;
    expect(violations).toEqual([]);

    await collapse.focus();
    await collapse.press("Enter");
    await expect(item.locator(".studio-node-panel")).toHaveCount(0);
    await expect(toggle).toBeFocused();
  });
}

test("a single test updates one tile without reordering, test all reorders", async ({ page }) => {
  const latency: Record<string, number | null> = { "节点 1": 300, "节点 2": 50, "节点 3": null, "节点 4": 120 };
  const { speedPosts } = await backend(page, { latency: (name) => latency[name] });
  await page.goto("/subs");
  const item = card(page, REMOTE);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await expect(item.locator(".studio-node-tile")).toHaveCount(4);
  expect(await names(page)).toEqual(["节点 1", "节点 2", "节点 3", "节点 4"]);

  const single = item.getByRole("button", { name: "测速 · 节点 3" });
  await single.focus();
  latency["节点 3"] = 10;
  await single.press("Enter");
  const tile = item.locator(".studio-node-tile").nth(2);
  await expect(tile.locator(".studio-node-ms")).toHaveText("10");
  expect(await names(page)).toEqual(["节点 1", "节点 2", "节点 3", "节点 4"]);
  expect(speedPosts).toEqual([{ type: "sub", name: "JMS-demo", names: ["节点 3"] }]);
  await expect(item.getByRole("button", { name: "测速 · 节点 3" })).toBeFocused();

  await item.getByRole("button", { name: "测试全部节点" }).click();
  await expect(item.getByRole("status")).toHaveText("已测完 4 个节点");
  expect(await names(page)).toEqual(["节点 3", "节点 2", "节点 4", "节点 1"]);
  expect(speedPosts.slice(1)).toEqual([{ type: "sub", name: "JMS-demo", names: ["节点 1", "节点 2", "节点 3", "节点 4"] }]);
});

test("test all sends at most 10 nodes per request", async ({ page }) => {
  const { speedPosts } = await backend(page, { count: 25 });
  await page.goto("/subs");
  const item = card(page, REMOTE);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await expect(item.locator(".studio-node-tile")).toHaveCount(25);
  await item.getByRole("button", { name: "测试全部节点" }).click();
  await expect(item.getByRole("status")).toHaveText("已测完 25 个节点");
  expect(speedPosts.map((post) => post.names.length)).toEqual([10, 10, 5]);
});

test("an empty source shows the empty state and keeps test all unavailable", async ({ page }) => {
  await backend(page, { count: 0 });
  await page.goto("/subs");
  const item = card(page, REMOTE);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await expect(item.locator(".studio-node-empty")).toHaveText("暂无节点");
  await expect(item.getByRole("button", { name: "测试全部节点" })).toBeDisabled();
});

test("a failed test reports the error and clears the busy state", async ({ page }) => {
  await backend(page);
  await page.route("**/api/speed", (route) =>
    route.request().method() === "POST"
      ? route.fulfill({ status: 500, json: { status: "failed", error: { message: "boom", details: "Reason: mihomo missing" } } })
      : route.fallback(),
  );
  await page.goto("/subs");
  const item = card(page, REMOTE);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await item.getByRole("button", { name: "测速 · 节点 1" }).click();
  await expect(page.getByText(/测速失败/)).toBeVisible();
  await expect(item.getByRole("button", { name: "测速 · 节点 1" })).toBeEnabled();
});

test("collections have an arrow and use the collection preview", async ({ page }) => {
  const { speedPosts } = await backend(page);
  await page.goto("/subs");
  const item = card(page, COLLECTION);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await expect(item.locator(".studio-node-tile")).toHaveCount(4);
  await item.getByRole("button", { name: "测速 · 节点 1" }).click();
  await expect.poll(() => speedPosts.length).toBe(1);
  expect(speedPosts[0]).toMatchObject({ type: "collection", name: "all" });
});

test("configuration files have no arrow, other files do", async ({ page }) => {
  const { speedPosts } = await backend(page);
  await page.goto("/files");
  await expect(card(page, "Stash configuration").getByRole("button", { name: "展开节点列表" })).toHaveCount(0);
  const item = card(page, "Stash nodes");
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await expect(item.locator(".studio-node-tile")).toHaveCount(4);
  await item.getByRole("button", { name: "测速 · 节点 2" }).click();
  await expect.poll(() => speedPosts.length).toBe(1);
  expect(speedPosts[0]).toMatchObject({ type: "file", name: "Stash nodes", names: ["节点 2"] });
});

test("clicking inside the node list does not open the editor", async ({ page }) => {
  await backend(page);
  await page.goto("/subs");
  const item = card(page, REMOTE);
  await item.getByRole("button", { name: "展开节点列表" }).click();
  await item.locator(".studio-node-tile").first().click();
  await item.locator(".studio-node-panel").click({ position: { x: 2, y: 2 } });
  await expect(page).toHaveURL(/\/subs$/);
});

for (const target of [".studio-node-name", ".studio-card-actions"]) {
  test(`pressing and moving inside ${target} does not drag the card`, async ({ page }) => {
    await backend(page);
    await page.goto("/subs");
    const item = card(page, REMOTE);
    await item.getByRole("button", { name: "展开节点列表" }).click();
    await expect(item.locator(".studio-node-tile")).toHaveCount(4);
    const box = await item.locator(target).first().boundingBox();
    await page.mouse.move(box!.x + 6, box!.y + 6);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.mouse.move(box!.x + 60, box!.y + 40, { steps: 5 });
    await page.waitForTimeout(100);
    await expect(page.locator(".sortable-fallback")).toHaveCount(0);
    await expect(page.locator(".chosensub")).toHaveCount(0);
    await page.mouse.up();
  });
}

for (const width of [1280, 375]) {
  for (const resource of [
    { path: "/subs", name: REMOTE, type: "sub", source: "JMS-demo" },
    { path: "/subs", name: COLLECTION, type: "collection", source: "all" },
    { path: "/files", name: "Stash nodes", type: "file", source: "Stash nodes" },
  ]) {
    test(`collapsed ${resource.type} opens its nodes when testing from the header (${width})`, async ({ page }) => {
      const { speedPosts } = await backend(page, { count: 25 });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(resource.path);
      const item = card(page, resource.name);
      const testAll = item.locator(".studio-card-actions").getByRole("button", { name: "测试全部节点" });
      await expect(testAll).toBeVisible();
      await expect(item.locator(".studio-node-panel")).toHaveCount(0);
      await testAll.click();
      await expect.poll(() => speedPosts.length).toBe(3);
      expect(speedPosts.map(post => post.names.length)).toEqual([10, 10, 5]);
      expect(speedPosts.every(post => post.type === resource.type && post.name === resource.source)).toBe(true);
      await expect(item.getByRole("button", { name: "收起节点列表" })).toHaveAttribute("aria-expanded", "true");
      await expect(item.locator(".studio-node-panel")).toBeVisible();
      await expect(item.locator(".studio-node-ms").first()).toHaveText("100");
      await expect(item.getByRole("button", { name: "测试全部节点" })).toHaveCount(1);
      await expect(item.locator(".studio-node-panel").getByRole("button", { name: "测试全部节点" })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      const box = await testAll.boundingBox();
      expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(40);
      await preparePageForReview(page, "dark");
      await page.screenshot({ path: `/tmp/sub-store-speed-${resource.type}-${width}.png` });
    });
  }
}

test("batch test stays disabled while its response is pending", async ({ page }) => {
  await backend(page);
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route("**/api/speed", async route => {
    if (route.request().method() !== "POST") return route.fallback();
    await pending;
    return route.fallback();
  });
  await page.goto("/subs");
  const item = card(page, REMOTE);
  const testAll = item.getByRole("button", { name: "测试全部节点" });
  await testAll.click();
  await expect(testAll).toBeDisabled();
  await expect(item.getByRole("button", { name: "收起节点列表" })).toHaveAttribute("aria-expanded", "true");
  await expect(item.locator(".studio-node-panel")).toBeVisible();
  await expect(item.locator(".studio-node-tile.is-testing")).toHaveCount(4);
  finish();
  await expect(testAll).toBeEnabled();
});
