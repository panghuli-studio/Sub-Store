import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';
for (const width of [375, 1280])
  test(`approved compact geometry ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await installBackend(page);
    for (const path of ['/subs', '/files']) {
      await page.goto(path);
      const cards = page.locator('.studio-card');
      await expect(cards.first()).toBeVisible();
      const first = (await cards.first().boundingBox())!;
      expect(first.x).toBe(width === 375 ? 16 : 248);
      expect(first.width).toBe(width === 375 ? 343 : 490);
      // A remote subscription's update pill, menu and arrow do not fit beside its name at 375, so the actions wrap below it.
      // On /subs at 375 the first card also carries its update-time line under the name.
      expect(first.height).toBeCloseTo(width === 375 ? (path === '/subs' ? 112 : 70) : 66, 0);
      await expect(cards.first()).toHaveCSS('border-radius', '14px');
      const symbol = await cards.first().locator('.studio-symbol').boundingBox();
      expect(symbol!.width).toBe(36);
      expect(symbol!.height).toBe(36);
      if (await cards.count() > 2) {
        const third = (await cards.nth(2).boundingBox())!;
        const previous = (await cards.nth(width === 375 ? 1 : 0).boundingBox())!;
        expect(third.y - previous.y - previous.height).toBeCloseTo(12, 0);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });

for (const width of [375, 1280])
  test(`untitled editor dialogs keep no empty heading row ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await installBackend(page);
    for (const path of ['/edit/subs/JMS-demo', '/edit/collections/all']) {
      await page.goto(path);
      const dialog = page.locator('.studio-route-dialog');
      await expect(dialog).toBeVisible();
      const box = (await dialog.boundingBox())!;
      const heading = (await dialog.locator('.studio-detail-heading').boundingBox())!;
      const close = (await dialog.locator('.studio-detail-heading .studio-icon-button').boundingBox())!;
      const name = (await dialog.locator('.studio-editor-name input').boundingBox())!;
      expect(heading.height).toBe(0);
      // The dialog's own padding is the only space above the first field.
      expect((await dialog.locator('.studio-editor-name').boundingBox())!.y - box.y).toBeLessThanOrEqual(26);
      expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(36);
      const overlaps = close.x < name.x + name.width && close.x + close.width > name.x && close.y < name.y + name.height && close.y + close.height > name.y;
      expect(overlaps).toBe(false);
      expect(close.x + close.width).toBeLessThanOrEqual(box.x + box.width);
    }
    await page.goto('/edit/files/import-urls');
    const titled = page.locator('.studio-route-dialog .studio-detail-heading');
    await expect(titled).toBeVisible();
    expect((await titled.boundingBox())!.height).toBeGreaterThan(0);
  });
