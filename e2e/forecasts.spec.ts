import { expect, test } from '@playwright/test';

test('old forecasts: each has its line, its mark and its words', async ({ page }) => {
  await page.goto('/forecasts#ireland-eirgrid-2017');
  const cards = page.locator('.fc');
  expect(await cards.count()).toBeGreaterThan(12);
  const ie = page.locator('#ireland-eirgrid-2017');
  await expect(ie.locator('.fc-mark')).toContainText('Too low');
  await expect(ie.locator('details')).toHaveAttribute('open', '');
  await expect(ie.locator('blockquote').first()).toBeVisible();
  await expect(ie.locator('svg')).toHaveAttribute('aria-label', /^Said: 15%\. Came: 23%\.$/);
  await expect(page.locator('main')).toContainText('Please don’t count them up');
});
