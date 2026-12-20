import { expect, test } from '@playwright/test';

// /sources: the weekly check's results (or, before the first one, every page Hum quotes).

test('the source check lists every page Hum quotes, and says when it last ran', async ({ page }) => {
  await page.goto('/sources');
  await expect(page.locator('h1')).toHaveText('Every source, checked every week');
  await expect(page.locator('.lede')).toContainText(/This is what it found on \d+ \w+ \d{4}\.|The first weekly result will appear here/);
  await page.locator('.fresh-pages summary').click();
  expect(await page.locator('.fresh-pages li').count()).toBeGreaterThan(200);
  await expect(page.locator('.fresh-pages li a[href="/q/my-year"]').first()).toBeAttached();
});

test('How we know, About and the footer point to it', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('main a[href="/sources"]')).toBeAttached();
  await expect(page.locator('footer a[href="/sources"]')).toBeAttached();
  await page.goto('/how-we-know.html');
  await expect(page.locator('main a[href="/sources"]').first()).toBeAttached();
});
