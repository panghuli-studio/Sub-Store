import { test, expect } from '@playwright/test';

test('ARIA references survive cross-world inspection', async ({ page }) => {
  await page.setContent('<section aria-labelledby="title"><h2 id="title">Settings</h2><label for="username">Username</label><input id="username"></section>');
  const labels = await page.evaluate(() => {
    const section = document.querySelector('section')!;
    return Reflect.get(section, 'ariaLabelledByElements').map((element: Element) => element.id);
  });
  expect(labels).toEqual(['title']);
  await expect(page.getByRole('region', { name: 'Settings' })).toHaveCount(1);
  await expect(page.getByLabel('Username')).toHaveCount(1);
});
