import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';
import { preparePageForReview } from './pageReady';

for (const type of ['sub', 'collection']) {
  const name = type === 'sub' ? 'JMS · 示例订阅' : '全部来源 · 示例组合';
  const path = type === 'sub' ? '/download/JMS-demo' : '/download/collection/all';
  for (const status of [400, 503]) {
    test(`${type} refresh reports HTTP ${status} without a success notification`, async ({ page }) => {
      await installBackend(page);
      await page.route('**/download/**', route => route.fulfill({
        status,
        json: { status: 'failed', error: { code: 'SOURCE_FAILED', message: '来源暂时不可用' } },
      }));
      await page.goto('/subs');
      await preparePageForReview(page, 'dark');
      await page.evaluate(async () => {
        const { useAppNotifyStore } = await import('/src/store/appNotify.ts');
        (window as any).refreshNotifications = [];
        useAppNotifyStore().$onAction(({ name, args }) => {
          if (name === 'showNotify') (window as any).refreshNotifications.push(args[0].title);
        });
      });
      const card = page.locator('.studio-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
      const response = page.waitForResponse(r => new URL(r.url()).pathname === path);
      await card.getByRole('button', { name: '立即更新', exact: true }).click();
      expect((await response).status()).toBe(status);
      await expect(page.getByText('来源暂时不可用', { exact: true })).toBeVisible();
      await expect(card.locator('[aria-busy]')).toHaveAttribute('aria-busy', 'false');
      expect(await page.evaluate(() => (window as any).refreshNotifications)).not.toContain('数据刷新完成');
    });
  }
  test(`${type} refresh reports completion after a successful download`, async ({ page }) => {
    await installBackend(page);
    await page.route('**/download/**', route => route.fulfill({ status: 200, contentType: 'text/plain', body: 'proxies: []' }));
    await page.goto('/subs');
    await preparePageForReview(page, 'dark');
    const card = page.locator('.studio-card').filter({ has: page.getByRole('heading', { name, exact: true }) });
    const response = page.waitForResponse(r => new URL(r.url()).pathname === path);
    await card.getByRole('button', { name: '立即更新', exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(page.getByText('数据刷新完成', { exact: true })).toBeVisible();
    await expect(card.locator('[aria-busy]')).toHaveAttribute('aria-busy', 'false');
  });
}
