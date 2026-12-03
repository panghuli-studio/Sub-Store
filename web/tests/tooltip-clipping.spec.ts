import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';
import { preparePageForReview } from './pageReady';

for (const width of [375, 1280]) {
  test(`card tooltips stay fully painted outside clipping containers at ${width}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await installBackend(page);
    for (const path of ['/files', '/subs']) {
      await page.goto(path);
      await preparePageForReview(page, 'dark');
      const card = page.locator('.studio-card').first();
      const button = card.getByRole('button', { name: width === 375 ? (path === '/files' ? '编辑' : '预览处理结果') : (path === '/files' ? '导出配置' : '预览处理结果'), exact: true });
      if (width === 375 && path === '/subs') continue;
      await button.hover();
      const tip = page.locator('.v-popper__popper--shown .v-popper__inner').filter({ hasText: await button.getAttribute('aria-label') || '' }).first();
      await expect(tip).toBeVisible();
      const clippedBy = await tip.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const clipped: string[] = [];
        for (let parent = el.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          const bounds = parent.getBoundingClientRect();
          const x = /(hidden|clip|auto|scroll)/.test(style.overflowX);
          const y = /(hidden|clip|auto|scroll)/.test(style.overflowY);
          if ((x && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) ||
              (y && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)))
            clipped.push(parent.className || parent.tagName);
        }
        return clipped;
      });
      await page.screenshot({ path: info.outputPath(`${path.slice(1)}-${width}-tooltip.png`) });
      expect(clippedBy).toEqual([]);
      await page.mouse.move(0, 0);
      await button.focus();
      await expect(tip).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

test('a dialog tooltip stays above its overlay', async ({ page }) => {
  await installBackend(page);
  await page.goto('/subs');
  await preparePageForReview(page, 'dark');
  await page.locator('.studio-card').filter({ has: page.getByRole('heading', { name: 'JMS · 示例订阅', exact: true }) }).getByRole('button', { name: '订阅二维码', exact: true }).click();
  await page.locator('.studio-qr').getByRole('button', { name: '关闭弹层', exact: true }).hover();
  const tip = page.locator('.v-popper__popper--shown .v-popper__inner').filter({ hasText: '关闭弹层' });
  await expect(tip).toBeVisible();
  expect(await tip.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
  })).toBe(true);
});
