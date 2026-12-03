import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';

test('all file categories share one list and search', async ({ page }) => {
  await installBackend(page);
  await page.goto('/files');
  await expect(page.locator('.studio-file-tabs')).toHaveCount(0);
  await expect(page.locator('.studio-card')).toHaveCount(5);
  await page.getByRole('searchbox').fill('nodes');
  await expect(page.locator('.studio-card')).toHaveCount(2);
  await page.getByRole('searchbox').fill('import-urls');
  await expect(page.locator('.studio-card')).toHaveCount(1);
});

test('file type filtering stays in management and can be cleared', async ({ page }) => {
  await installBackend(page);
  await page.goto('/files');
  await page.getByRole('button', { name: '筛选与批量管理', exact: true }).click();
  await page.getByRole('combobox', { name: '文件', exact: true }).click();
  await page.getByRole('option', { name: '节点文件', exact: true }).click();
  await page.locator('.studio-management .nut-popup__close-icon').click();
  await expect(page.locator('.studio-card')).toHaveCount(2);
  await page.getByRole('button', { name: '清除筛选：节点文件', exact: true }).click();
  await expect(page.locator('.studio-card')).toHaveCount(5);
});

test('sorting crosses category boundaries in the unified list', async ({ page }) => {
  const { requests } = await installBackend(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/files');
  const cards = page.locator('.studio-card');
  await expect(cards).toHaveCount(5);
  const start = await cards.first().boundingBox();
  const target = await cards.nth(3).boundingBox();
  await page.mouse.move(start!.x + 8, start!.y + start!.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height - 4, { steps: 15 });
  await expect(cards.first().getByRole('heading')).not.toHaveText('Stash configuration');
  await page.mouse.up();
  await expect.poll(() => requests.find(r => r.path === '/api/sort/files')?.payload).not.toBeUndefined();
  const order = requests.find(r => r.path === '/api/sort/files')!.payload;
  expect(order).toHaveLength(5);
  expect(order.indexOf('Stash configuration')).toBeGreaterThan(order.indexOf('Stash nodes'));
});

test('a delayed failed cross-category sort restores the previous order', async ({ page }) => {
  await installBackend(page);
  let requested = false;
  await page.route('**/api/sort/files', async route => {
    requested = true;
    await new Promise(resolve => setTimeout(resolve, 250));
    await route.fulfill({ status: 503, json: { status: 'failed', error: { message: 'Sort unavailable' } } });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/files');
  const cards = page.locator('.studio-card');
  await expect(cards).toHaveCount(5);
  const start = (await cards.first().boundingBox())!;
  const target = (await cards.nth(3).boundingBox())!;
  await page.mouse.move(start.x + 8, start.y + start.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(target.x + target.width / 2, target.y + target.height - 4, { steps: 15 });
  await expect(cards.first().getByRole('heading')).not.toHaveText('Stash configuration');
  await page.mouse.up();
  await expect.poll(() => requested).toBe(true);
  await expect(cards.first().getByRole('heading')).toHaveText('Stash configuration');
});
