import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { installBackend } from './fixtures';

for (const width of [375, 1280]) for (const theme of ['light', 'dark']) {
  test(`compact cards share one row (${width}, ${theme})`, async ({ page }) => {
    await installBackend(page, theme);
    await page.setViewportSize({ width, height: 812 });
    for (const route of ['/subs', '/files', '/sync']) {
      await page.goto(route);
      const cards = page.locator('.studio-card');
      await expect(cards.first()).toBeVisible();
      await expect(page.locator('.studio-card-type, .studio-card-detail, .studio-card-update, .studio-card-footer, .studio-card-extra')).toHaveCount(0);
      const geometry = await cards.evaluateAll(xs => xs.map(el => {
        const rect = el.getBoundingClientRect();
        const title = el.querySelector('h2')!.getBoundingClientRect();
        const actions = el.querySelector('.studio-card-actions')!.getBoundingClientRect();
        return { height: rect.height, aligned: Math.abs(title.y + title.height / 2 - actions.y - actions.height / 2) < 1 };
      }));
      for (const card of geometry) {
        expect(card.height).toBe(width === 375 ? 70 : 66);
        expect(card.aligned).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
      const violations = (await new AxeBuilder({ page }).include('.studio-card').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations;
      expect(violations).toEqual([]);
    }
  });
}

test('phone menu uses keyboard navigation, restores focus and deletes through confirmation', async ({ page }) => {
  await installBackend(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/subs');
  const card = page.locator('.studio-card').first();
  const trigger = card.getByRole('button', { name: '更多操作', exact: true });
  await trigger.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem').last()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('menuitem', { name: '删除订阅' }).click();
  await expect(page.locator('.nut-dialog')).toBeVisible();
  await expect(page.locator('.nut-dialog')).not.toContainText('归档');
});

test('sync switch persists the requested state and rolls back a failed save', async ({ page }) => {
  const { requests, db } = await installBackend(page);
  await page.goto('/sync');
  const toggle = page.getByRole('checkbox', { name: '定时', exact: true });
  await toggle.click();
  await expect.poll(() => requests.filter(r => r.method === 'PATCH' && r.path === '/api/artifact/phone').length).toBe(1);
  expect(db.artifacts[0].sync).toBe(true);
  await page.route('**/api/artifact/phone', route => route.request().method() === 'PATCH'
    ? route.fulfill({ json: { status: 'failed', error: { code: 'X', message: '拒绝保存' } } }) : route.fallback());
  await toggle.click();
  await expect.poll(() => requests.filter(r => r.method === 'PATCH' && r.path === '/api/artifact/phone').length).toBe(1);
  expect(db.artifacts[0].sync).toBe(true);
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
});


test('a custom update interval is shown in chronological order', async ({ page }) => {
  const { db } = await installBackend(page);
  db.subs[0].updateInterval = 7200;
  await page.goto('/subs');
  const interval = page.locator('.studio-auto-pill').getByRole('combobox');
  await expect(interval).toContainText('2h');
  await interval.click();
  await expect(page.getByRole('option')).toHaveText(['off', '30m', '1h', '2h', '6h', '24h']);
});

test('files share their six desktop actions with the phone menu', async ({ page }) => {
  await installBackend(page);
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto('/files');
  let card = page.locator('.studio-card').first();
  await expect(card.locator('.studio-card-actions button')).toHaveCount(6);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(card.getByRole('button', { name: '编辑', exact: true })).toBeVisible();
  await card.getByRole('button', { name: '更多操作', exact: true }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['复制链接', '预览处理结果', '创建副本', '导出配置', '删除']);
});
