import { test, expect } from "@playwright/test";
import QRCode from "qrcode";
import AxeBuilder from "@axe-core/playwright";
import { installBackend } from "./fixtures";

const VALID = "https://example.com/subscription?token=example-only#cacheKey=example";
const qr = async (value = VALID) => ({ name: "subscription.png", mimeType: "image/png", buffer: await QRCode.toBuffer(value, { width: 480, margin: 4 }) });
const entry = (page: any) => page.getByRole("button", { name: "通过二维码填写订阅地址", exact: true });
const url = (page: any) => page.locator("textarea:visible");
async function noCamera(page: any, denied = false) {
  await page.addInitScript((denied: boolean) => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      enumerateDevices: async () => denied ? [{ kind: "videoinput" }] : [],
      getUserMedia: async () => { throw new DOMException("Unavailable", "NotAllowedError"); },
    } });
  }, denied);
}
async function upload(page: any, value = VALID) {
  const chooser = page.waitForEvent("filechooser");
  await entry(page).click();
  await (await chooser).setFiles(await qr(value));
}

test("a computer without a camera picks an image and saves a new subscription", async ({ page }) => {
  const { db } = await installBackend(page);
  await noCamera(page);
  await page.goto("/edit/subs/UNTITLED");
  await page.locator(".studio-editor-name input").fill("qr-new");
  await upload(page);
  await expect(url(page)).toHaveValue(VALID);
  await expect(page.getByRole("dialog", { name: "扫一扫", exact: true })).toHaveCount(0);
  expect(db.subs.some((sub: any) => sub.name === "qr-new")).toBe(false);
  await page.getByRole("tab", { name: "额度", exact: true }).click();
  await page.getByRole("combobox", { name: "计费方式", exact: true }).click();
  await page.getByRole("option", { name: "不限量", exact: true }).click();
  await page.getByRole("combobox", { name: "有效期", exact: true }).click();
  await page.getByRole("option", { name: "长期有效", exact: true }).click();
  await page.locator(".submit-btn").click();
  await expect.poll(() => db.subs.find((sub: any) => sub.name === "qr-new")?.url).toBe(VALID);
});

test("image import replaces an existing URL only after save and keeps its other fields", async ({ page }) => {
  const { db } = await installBackend(page);
  await noCamera(page);
  const before = JSON.parse(JSON.stringify(db.subs[0]));
  await page.goto("/edit/subs/JMS-demo");
  await upload(page);
  await expect(url(page)).toHaveValue(VALID);
  expect(db.subs[0]).toEqual(before);
  await page.locator(".submit-btn").click();
  await expect.poll(() => db.subs[0].url).toBe(VALID);
  expect(db.subs[0]).toMatchObject({ name: before.name, displayName: before.displayName, source: before.source, process: before.process });
});

test("camera rejection directly opens image selection", async ({ page }) => {
  await installBackend(page);
  await noCamera(page, true);
  await page.goto("/edit/subs/JMS-demo");
  await upload(page);
  await expect(url(page)).toHaveValue(VALID);
  await expect(page.getByRole("dialog", { name: "扫一扫", exact: true })).toHaveCount(0);
});

test("invalid QR content preserves the existing URL and can be retried", async ({ page }) => {
  await installBackend(page);
  await noCamera(page);
  await page.goto("/edit/subs/JMS-demo");
  const previous = await url(page).inputValue();
  await upload(page, "vless://example-only");
  await expect(page.getByText("二维码中不是有效的 HTTP/HTTPS 订阅链接", { exact: true })).toBeVisible();
  await expect(url(page)).toHaveValue(previous);
  await upload(page);
  await expect(url(page)).toHaveValue(VALID);
});

test("local and collection editors have no subscription QR import", async ({ page }) => {
  await installBackend(page);
  for (const path of ["/edit/subs/ByWave-demo", "/edit/collections/all"]) {
    await page.goto(path);
    await expect(page.locator(".studio-route-dialog")).toBeVisible();
    await expect(entry(page)).toHaveCount(0);
  }
});

async function camera(page: any) {
  await page.evaluate(() => {
    const getUserMedia = async () => {
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 480;
      const stream = canvas.captureStream(10);
      (window as any).__qrCanvas = canvas; (window as any).__qrTracks = stream.getTracks();
      const timer = setInterval(() => {
        canvas.getContext("2d")!.fillRect(0, 0, 1, 1);
        if (!stream.getTracks().some(track => track.readyState === "live")) clearInterval(timer);
      }, 80);
      return stream;
    };
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: {
      enumerateDevices: async () => [{ kind: "videoinput" }], getUserMedia,
    } });
  });
}
for (const width of [375, 1280]) {
  test(`camera entry opens a scanner with an album and releases the stream (${width})`, async ({ page }) => {
    await installBackend(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/edit/subs/JMS-demo");
    test.skip(await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream) !== "function", "Camera fixture needs canvas.captureStream");
    await camera(page);
    await entry(page).click();
    const scanner = page.getByRole("dialog", { name: "扫一扫", exact: true });
    await expect(scanner).toBeVisible();
    await expect(scanner.getByRole("button", { name: "从相册选择二维码", exact: true })).toBeEnabled();
    const bounds = await scanner.boundingBox();
    if (width === 375) expect(bounds).toMatchObject({ x: 0, y: 0, width: 375, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    expect((await new AxeBuilder({ page }).include(".studio-qr-scan-dialog").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
    await page.screenshot({ path: `/tmp/qr-production-scan-${width}.png` });
    const chooser = page.waitForEvent("filechooser");
    await scanner.getByRole("button", { name: "从相册选择二维码", exact: true }).click();
    await (await chooser).setFiles(await qr());
    await expect(scanner).toHaveCount(0);
    await expect(url(page)).toHaveValue(VALID);
    expect(await page.evaluate(() => (window as any).__qrTracks.every((track: MediaStreamTrack) => track.readyState === "ended"))).toBe(true);
    await expect(entry(page)).toBeFocused();
  });
}

test("camera frames decode without uploading and escape leaves the editor open", async ({ page }) => {
  await installBackend(page);
  await page.goto("/edit/subs/JMS-demo");
  test.skip(await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream) !== "function", "Camera fixture needs canvas.captureStream");
  await camera(page);
  await entry(page).click();
  const scanner = page.getByRole("dialog", { name: "扫一扫", exact: true });
  await expect(scanner).toBeVisible();
  const chooser = page.waitForEvent("filechooser");
  await scanner.getByRole("button", { name: "从相册选择二维码", exact: true }).click();
  await (await chooser).setFiles(await qr("vless://invalid-example"));
  await expect(scanner.getByText("二维码中不是有效的 HTTP/HTTPS 订阅链接", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as any).__qrTracks.some((track: MediaStreamTrack) => track.readyState === "live"))).toBe(true);
  await page.evaluate(async data => {
    const image = new Image(); image.src = data; await image.decode();
    (window as any).__qrCanvas.getContext("2d").drawImage(image, 0, 0);
  }, await QRCode.toDataURL(VALID, { width: 480, margin: 4 }));
  await expect(url(page)).toHaveValue(VALID);
  await expect(scanner).toHaveCount(0);
  await entry(page).click();
  await expect(scanner).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(scanner).toHaveCount(0);
  await expect(page.locator(".studio-route-dialog")).toBeVisible();
  expect(await page.evaluate(() => (window as any).__qrTracks.every((track: MediaStreamTrack) => track.readyState === "ended"))).toBe(true);
});

test("camera availability is checked again after the device changes", async ({ page }) => {
  await installBackend(page);
  await noCamera(page);
  await page.goto("/edit/subs/JMS-demo");
  test.skip(await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream) !== "function", "Camera fixture needs canvas.captureStream");
  const chooser = page.waitForEvent("filechooser");
  await entry(page).click();
  await (await chooser).setFiles([]);
  await camera(page);
  await entry(page).click();
  const scanner = page.getByRole("dialog", { name: "扫一扫", exact: true });
  await expect(scanner).toBeVisible();
  await scanner.getByRole("button", { name: "返回订阅编辑", exact: true }).click();
  await expect(scanner).toHaveCount(0);
});
