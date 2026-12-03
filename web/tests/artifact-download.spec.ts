import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { installBackend } from './fixtures';

test('remote sync output is downloaded with its response filename and content', async ({ page }) => {
  const { db } = await installBackend(page);
  db.artifacts[0].url = 'https://example.invalid/phone.yaml';
  await page.route('**/api/artifact/phone/download', route => route.fulfill({
    status: 200,
    contentType: 'text/yaml',
    headers: { 'Content-Disposition': "attachment; filename*=UTF-8''phone.yaml" },
    body: 'mode: rule\nproxies: []',
  }));
  await page.goto('/sync');
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载远端同步产物', exact: true }).click();
  const download = await event;
  expect(download.suggestedFilename()).toBe('phone.yaml');
  expect(fs.readFileSync((await download.path())!, 'utf8')).toBe('mode: rule\nproxies: []');
});

test('a remote download failure reports the error and does not download a file', async ({ page }) => {
  const { db } = await installBackend(page);
  db.artifacts[0].url = 'https://example.invalid/phone.yaml';
  const downloads: string[] = [];
  const errors: string[] = [];
  page.on('download', file => downloads.push(file.suggestedFilename()));
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/api/artifact/phone/download', route => route.fulfill({
    status: 502,
    contentType: 'application/json',
    body: JSON.stringify({ status: 'failed', error: { code: 'FAILED_TO_DOWNLOAD_ARTIFACT', message: 'Remote file unavailable' } }),
  }));
  await page.goto('/sync');
  const button = page.getByRole('button', { name: '下载远端同步产物', exact: true });
  await button.click();
  await expect(page.locator('.Toastify__toast').filter({ hasText: '下载' })).toBeVisible();
  await expect(button).toBeEnabled();
  expect(downloads).toEqual([]);
  expect(errors).toEqual([]);
});
