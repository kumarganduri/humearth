import { expect, test } from '@playwright/test';

// /read: paste a story, get Hum's notes beside it, and nothing leaves the browser.

test('Read it with Hum: the example, a note, back again, and another story', async ({ page }) => {
  await page.goto('/read');
  await page.locator('#rd-go').click();
  await expect(page.locator('#rd-msg')).toHaveText('Paste a sentence or more.');
  await page.locator('#rd-ex').click();
  await expect(page.locator('#rd-sum')).toBeFocused();
  await expect(page.locator('#rd-sum')).toContainText('10 notes');
  await page.locator('a.rd-n', { hasText: '5' }).first().click();
  await expect(page.locator('#n5')).toHaveClass(/rd-now/);
  await expect(page.locator('#n5')).toContainText('PARTLY');
  await page.locator('#n5 .rd-back').click();
  await expect(page.locator('#r5')).toBeFocused();
  await page.locator('#rd-again').click();
  await expect(page.locator('#rd-t')).toBeFocused();
  await page.locator('#rd-t').fill('The new data centre in Virginia will draw 300 MW. <b>Bold</b> claims say it means blackouts.');
  await page.locator('#rd-go').click();
  await expect(page.locator('.rd-p')).toContainText('<b>Bold</b>');
  await expect(page.locator('.rd-notes')).toContainText('PARTLY');
  await expect(page.locator('.rows a[href="/q/virginia"]')).toBeVisible();
});

test('the pasted story never leaves the page', async ({ page }) => {
  await page.goto('/read');
  await page.waitForLoadState('networkidle');
  const sent: string[] = [], all: string[] = [];
  page.on('request', (r) => {
    all.push(`${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}`);
    // Safari fetches a font the first time a letter needs it. The site's own font files, and nothing else, may load.
    if (r.method() !== 'GET' || new URL(r.url()).origin !== new URL(page.url()).origin || !/^\/fonts\/[a-z0-9-]+\.woff2$/.test(new URL(r.url()).pathname)) sent.push(r.url());
  });
  await page.locator('#rd-t').fill('Secret draft: the data centre will push up electricity bills by 40 MW per hour.');
  await page.locator('#rd-go').click();
  await expect(page.locator('#rd-sum')).toBeVisible();
  await page.waitForTimeout(400);
  expect(sent).toEqual([]);
  for (const r of all) expect(decodeURIComponent(r)).not.toMatch(/secret|draft|electricity bills/i);
  expect(page.url()).toMatch(/\/read$/);
  expect(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => /read|text|story/i.test(k)))).toEqual([]);
});
