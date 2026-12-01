import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import QRCode from "qrcode";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

const REMOTE = "JMS · 示例订阅";
const LOCAL = "ByWave · 示例订阅";
const COLLECTION = "全部来源 · 示例组合";
const SOURCE = "https://example.com/subscription?token=demo-token";
const NODES = [
  { name: "示例节点 A", type: "ss", server: "a.example.invalid", port: 8388 },
  { name: "示例节点 B", type: "ssh", server: "b.example.invalid", port: 22 },
];
const URI_A = "ss://ZGVtbw@a.example.invalid:8388#A";

const card = (page: Page, name: string) =>
  page.locator(".studio-card").filter({ has: page.getByRole("heading", { name, exact: true }) });
const dialog = (page: Page) => page.locator(".studio-qr");
const footer = (page: Page) => page.locator(".studio-route-dialog .bottom-btn-wrapper");

async function backend(page: Page, theme = "dark") {
  const installed = await installBackend(page, theme);
  installed.db.subs[0].url = `${SOURCE}#noFlow&cacheKey=internal`;
  const calls: { path: string; body: any }[] = [];
  await page.route("**/api/preview/sub", (route) => {
    calls.push({ path: "preview", body: route.request().postDataJSON() });
    return route.fulfill({ json: { status: "success", data: { original: NODES, processed: NODES } } });
  });
  await page.route("**/api/proxy/parse", (route) => {
    const body = route.request().postDataJSON();
    calls.push({ path: "parse", body });
    const [node] = JSON.parse(body.data).proxies;
    return route.fulfill({
      json: { status: "success", data: { par_res: node.type === "ss" ? URI_A : "" } },
    });
  });
  return { ...installed, calls };
}

// Same options as the dialog, so the image proves what the code holds.
const expectCode = async (page: Page, text: string) => {
  const expected = await QRCode.toDataURL(text, { width: 528, margin: 4, errorCorrectionLevel: "M" });
  const image = dialog(page).locator(".studio-qr-image");
  await expect(image).toBeVisible();
  const pixels = (src: string) =>
    page.evaluate(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const context = canvas.getContext("2d")!;
      context.drawImage(img, 0, 0);
      return Array.from(context.getImageData(0, 0, img.width, img.height).data)
        .filter((_, i) => i % 4 === 0)
        .map((value) => (value > 127 ? 1 : 0))
        .join("");
    }, src);
  expect(await pixels((await image.getAttribute("src"))!)).toBe(await pixels(expected));
};

test("no QR code is shown until asked, and collections have no entry", async ({ page }) => {
  const { calls } = await backend(page);
  await page.goto("/subs");
  await expect(card(page, REMOTE).getByRole("button", { name: "订阅二维码" })).toBeVisible();
  await expect(card(page, LOCAL).getByRole("button", { name: "节点二维码" })).toBeVisible();
  await expect(card(page, COLLECTION).getByRole("button", { name: /二维码/ })).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  await page.goto("/edit/subs/JMS-demo");
  await expect(footer(page).getByRole("button", { name: "订阅二维码" })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await page.goto("/edit/collections/all");
  await expect(footer(page)).toBeVisible();
  await expect(footer(page).getByRole("button", { name: /二维码/ })).toHaveCount(0);
  expect(calls).toEqual([]);
});

test("a remote subscription encodes its link without the arguments after #", async ({ page }) => {
  const { calls } = await backend(page);
  await page.goto("/subs");
  await card(page, REMOTE).getByRole("button", { name: "订阅二维码" }).click();
  await expect(dialog(page).getByRole("textbox", { name: "订阅链接" })).toHaveValue(SOURCE);
  await expect(dialog(page)).toContainText("链接含访问令牌");
  await expectCode(page, SOURCE);
  expect(calls).toEqual([]);
  await expect(page).toHaveURL(/\/subs$/);

  await dialog(page).getByRole("button", { name: "关闭弹层" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("the editor encodes the link being edited, one code per line", async ({ page }) => {
  await backend(page);
  await page.goto("/edit/subs/JMS-demo");
  const link = page.locator(".studio-route-dialog").getByRole("textbox", { name: /支持多行/ });
  await expect(link).toHaveValue(/demo-token/);
  await link.fill("https://one.example.invalid/a#x\nhttps://two.example.invalid/b");
  await footer(page).getByRole("button", { name: "订阅二维码" }).click();
  const value = dialog(page).getByRole("textbox", { name: "订阅链接" });
  await expect(value).toHaveValue("https://one.example.invalid/a");
  await dialog(page).getByRole("button", { name: "下一个" }).click();
  await expect(value).toHaveValue("https://two.example.invalid/b");
  await expectCode(page, "https://two.example.invalid/b");
  await dialog(page).getByRole("button", { name: "关闭弹层" }).click();
  await expect(page).toHaveURL(/\/edit\/subs\/JMS-demo$/);
});

test("a local subscription shows one code per node", async ({ page }) => {
  const { calls } = await backend(page);
  await page.goto("/subs");
  await card(page, LOCAL).getByRole("button", { name: "节点二维码" }).click();
  await expect(dialog(page).getByRole("textbox", { name: "节点" })).toHaveValue(URI_A);
  await expect(dialog(page)).toContainText("二维码含节点密钥");
  await expectCode(page, URI_A);
  await dialog(page).getByRole("button", { name: "下一个" }).click();
  await expect(dialog(page)).toContainText("该节点协议没有分享链接");
  await expect(dialog(page).locator(".studio-qr-image")).toHaveCount(0);
  expect(calls.map((call) => call.path)).toEqual(["preview", "parse", "parse"]);

  await dialog(page).getByRole("button", { name: "关闭弹层" }).click();
  await page.goto("/edit/subs/ByWave-demo");
  await footer(page).getByRole("button", { name: "节点二维码" }).click();
  await expect(dialog(page).getByRole("textbox", { name: "节点" })).toHaveValue(URI_A);
});

test("a failed node read can be retried", async ({ page }) => {
  await backend(page);
  let fail = true;
  await page.route("**/api/preview/sub", (route) =>
    fail
      ? route.fulfill({ json: { status: "failed", error: { code: "X", message: "x" } } })
      : route.fallback(),
  );
  await page.goto("/subs");
  await card(page, LOCAL).getByRole("button", { name: "节点二维码" }).click();
  await expect(dialog(page)).toContainText("读取节点失败");
  fail = false;
  await dialog(page).getByRole("button", { name: "刷新" }).click();
  await expect(dialog(page).locator(".studio-qr-image")).toBeVisible();
});

for (const theme of ["dark", "light"])
  for (const width of [375, 1280])
    test(`QR dialog fits and is accessible, ${theme} ${width}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: width === 375 ? 740 : 900 });
      await backend(page, theme);
      await page.goto("/subs");
      await preparePageForReview(page, theme);
      await page.screenshot({ path: info.outputPath("cards.png") });
      await card(page, REMOTE).getByRole("button", { name: "订阅二维码" }).click();
      await expect(dialog(page).locator(".studio-qr-image")).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: info.outputPath("remote.png") });
      const box = (await dialog(page).boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await dialog(page).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect((await new AxeBuilder({ page }).include(".studio-qr").analyze()).violations).toEqual([]);

      await page.goto("/edit/subs/ByWave-demo");
      await expect(footer(page)).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: info.outputPath("editor.png") });
      const rows = await footer(page)
        .locator(".nut-button")
        .evaluateAll((buttons) => new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top))).size);
      if (width === 1280) expect(rows).toBe(1);
      await footer(page).getByRole("button", { name: "节点二维码" }).click();
      await expect(dialog(page).locator(".studio-qr-image")).toBeVisible();
      await page.waitForTimeout(400);
      await page.screenshot({ path: info.outputPath("nodes.png") });
      expect((await new AxeBuilder({ page }).include(".studio-qr").analyze()).violations).toEqual([]);
    });
