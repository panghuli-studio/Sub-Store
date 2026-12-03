import { test, expect } from '@playwright/test';
import { installBackend } from './fixtures';

test('long translated settings labels remain readable without overflowing the sidebar', async ({ page }) => {
  await installBackend(page);
  await page.addInitScript(() => localStorage.setItem('locale', 'en'));
  await page.goto('/settings');
  const link = page.locator('.studio-settings-subnav').getByRole('link', { name: 'Backup and restore', exact: true });
  await expect(link).toBeVisible();
  const label = link.locator('span').last();
  await expect(label).toHaveCSS('text-overflow', 'ellipsis');
  const bounds = await label.boundingBox();
  const sidebar = await page.locator('.studio-sidebar').boundingBox();
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(sidebar!.x + sidebar!.width);
  await link.hover();
  await expect(page.locator('.v-popper__popper--shown').getByText('Backup and restore', { exact: true })).toBeVisible();
});
