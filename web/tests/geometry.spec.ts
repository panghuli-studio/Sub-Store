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
      expect(first.height).toBe(width === 375 ? (path === '/subs' ? 110 : 70) : 66);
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
