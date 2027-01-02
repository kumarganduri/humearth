import { expect, test } from '@playwright/test';

// /sources: the weekly check's results (or, before the first one, every page Hum quotes).

test('the source check lists every page Hum quotes, and says when it last ran', async ({ page }) => {
  await page.goto('/sources');
  await expect(page.locator('h1')).toHaveText('The weekly source check');
  await expect(page.locator('.lede')).toContainText(/This is what it found on \d+ \w+ \d{4}\.|The first weekly result will appear here/);
  await page.locator('.fresh-pages summary').click();
  expect(await page.locator('.fresh-pages li').count()).toBeGreaterThan(200);
  await expect(page.locator('.fresh-pages li a[href="/q/my-year"]').first()).toBeAttached();
});

test('How we know and About point to it', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('main a[href="/sources"]').first()).toBeAttached();
  await page.goto('/how-we-know.html');
  await expect(page.locator('main a[href="/sources"]').first()).toBeAttached();
});

test('the source list can be searched by publisher, site or the answer that uses it', async ({ page }) => {
  await page.goto('/sources');
  const rows = page.locator('#sr-list > li'), all = await rows.count(); expect(all).toBeGreaterThan(300);
  await page.fill('#sr-q', 'eurostat');
  await expect(rows.first()).toBeAttached(); const n = await page.locator('#sr-list > li:visible').count(); expect(n).toBeGreaterThan(0); expect(n).toBeLessThan(40);
  await expect(page.locator('#sr-n')).toHaveText(`${n} of ${all} pages.`);
  await page.fill('#sr-q', 'qqqqq'); await expect(page.locator('#sr-n')).toHaveText('Hum quotes no page like that.');
  await page.fill('#sr-q', ''); await expect(page.locator('#sr-list > li:visible')).toHaveCount(all);
});
