import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

test('a successful environment response after three seconds still loads subscriptions', async ({ page }) => {
  await installBackend(page);
  await page.route('**/api/utils/env', async route => {
    await new Promise(resolve => setTimeout(resolve, 3500));
    await route.fallback();
  });
  const environment = page.waitForResponse(response => response.url().endsWith('/api/utils/env'));
  await page.goto('/subs');
  expect((await environment).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'JMS · 示例订阅', exact: true })).toBeVisible();
  await expect(page.getByText('后端连接配置', { exact: true })).not.toBeVisible();
  await expect(page.locator('main.studio-page')).toHaveAttribute('aria-busy', 'false');
});

for (const failure of ['server error', 'invalid environment', 'network error']) {
  test(`${failure} ends initialization without loading subscriptions`, async ({ page }) => {
    const { requests } = await installBackend(page);
    await page.route('**/api/utils/env', async route => {
      if (failure === 'network error') return route.abort('failed');
      await route.fulfill({
        status: failure === 'server error' ? 502 : 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: failure === 'server error' ? 'failed' : 'success', data: {} }),
      });
    });
    await page.goto('/subs');
    await expect(page.locator('main.studio-page')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByText('后端连接配置', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: '数据加载失败', exact: true })).toBeVisible();
    expect(requests.some(request => request.path === '/api/subs')).toBe(false);
  });
}

test('the API request timeout still ends initialization', async ({ page }) => {
  const { requests } = await installBackend(page);
  let environmentRequests = 0;
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (request.method === 'OPTIONS') return void response.writeHead(204).end();
    if (request.url === '/api/utils/env') environmentRequests++;
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await page.addInitScript(url => {
    localStorage.setItem('apiRequestTimeout', '200');
    localStorage.setItem('hostAPI', JSON.stringify({ current: 'timeout-test', apis: [{ name: 'timeout-test', url }] }));
  }, origin);
  // Native requests keep WebKit's XHR timeout running while the server waits.
  await page.route(`${origin}/**`, route => route.continue());
  try {
    await page.goto('/subs');
    await expect(page.locator('main.studio-page')).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByText('后端连接配置', { exact: true })).toBeVisible();
    expect(environmentRequests).toBe(1);
    expect(requests.some(request => request.path === '/api/subs')).toBe(false);
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
