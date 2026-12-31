import { expect, test } from '@playwright/test';

// /missing: who has the figure, and the request ready to send. Hum sends nothing.

test('a link to one missing number opens its request, and the request copies', async ({ page, context, browserName }) => {
  await page.goto('/missing');
  await expect(page.locator('h1')).toHaveText('The missing numbers');
  const card = page.locator('.mi.s-open').first(), id = await card.getAttribute('id');
  const outside: string[] = [];
  page.on('request', (r) => { if (!r.url().startsWith('http://127.0.0.1')) outside.push(r.url()); });
  await page.goto(`/#x`);
  await page.goto(`/missing#${id}`);
  await expect(card.locator('textarea').first()).toBeVisible();
  await expect(card.locator('textarea').first()).toHaveValue(/\[Your name\]/);
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await card.locator('textarea').first().fill('My own words');
    await card.getByRole('button', { name: 'Copy the request' }).click();
    await expect(card.locator('[role=status]')).toContainText('Copied.');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('My own words');
  }
  expect(outside).toEqual([]);
  expect(page.url()).not.toContain('own');
});

test('with scripts off, the cards and the requests are all there', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/missing');
  await page.locator('.mi-ask summary').first().click();
  await expect(page.locator('.mi-ask textarea').first()).toBeVisible();
  await expect(page.locator('.mi.s-released').first()).toContainText('Released');
});

test('the front door leads to it', async ({ page }) => {
  await page.goto('/');
  await page.locator('.door a[href="/missing"]').click();
  await expect(page.locator('h1')).toContainText('missing numbers');
});
