import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';

test('collections wait for their subscription lookup data', async ({ page }) => {
  await installBackend(page);
  let release: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/subs', async route => {
    await pending;
    await route.fallback();
  });
  const collections = page.waitForResponse(response => response.url().endsWith('/api/collections'));
  await page.goto('/subs');
  await collections;
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  try {
    await expect(page.locator('main')).not.toContainText('🚫');
    await expect(page.getByRole('heading', { name: '全部来源 · 示例组合', exact: true })).toHaveCount(0);
  } finally {
    release!();
  }
  const collection = page.locator('.studio-card').filter({ has: page.getByRole('heading', { name: '全部来源 · 示例组合', exact: true }) });
  await expect(collection).toBeVisible();
  await expect(collection.locator('.studio-card-detail')).toHaveCount(0);
  await expect(collection).not.toContainText('🚫');
});

test('missing sources remain in collection configuration after compact cards load', async ({ page }) => {
  const { db } = await installBackend(page);
  db.collections[0].subscriptions.push('missing-source');
  await page.goto('/subs');
  const collection = page.locator('.studio-card').filter({ has: page.getByRole('heading', { name: '全部来源 · 示例组合', exact: true }) });
  await expect(collection).toBeVisible();
  expect(db.collections[0].subscriptions).toContain('missing-source');
  await expect(collection.locator('.studio-card-detail')).toHaveCount(0);
});
