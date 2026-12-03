import { test, expect } from "@playwright/test";
import { installBackend } from "./fixtures";
import { preparePageForReview } from "./pageReady";

for (const path of [
  "/edit/subs/JMS-demo",
  "/settings/more",
  "/settings/api",
  "/logs",
])
  for (const width of [375, 1280])
    for (const theme of ["dark", "light"])
      test(`details ${path} ${width} ${theme}`, async ({ page }, info) => {
        const errors: string[] = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await installBackend(page, theme);
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const inlineSettings = path.startsWith('/settings/');
        const dialog = page.locator(inlineSettings ? '.studio-settings-inline' : '.studio-route-dialog');
        await expect(dialog).toBeVisible();
        if (inlineSettings) await expect(page.locator('.studio-route-dialog')).toHaveCount(0);
        await preparePageForReview(page, theme);
        await page.screenshot({
          path: info.outputPath(path.replaceAll("/", "-") + ".png"),
          fullPage: false,
        });
        const box = await dialog.boundingBox();
        if (inlineSettings) expect(box!.width).toBeLessThanOrEqual(width === 375 ? 343 : 992);
        else expect(box!.width).toBe(width === 375 ? 343 : 520);
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(errors).toEqual([]);
      });
