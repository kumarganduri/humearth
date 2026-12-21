import { expect, test } from '@playwright/test';

// /claims, /in-brief and /sums, the sums spreadsheet, and the home-screen manifest with its icons.

test('Claims, checked: grouped by verdict, each opening its answer', async ({ page }) => {
  await page.goto('/claims');
  await expect(page.locator('h1')).toHaveText('Claims, checked');
  await expect(page.locator('main h2').first()).toContainText('False');
  await page.locator('.jump a[href="#partly"]').click();
  await expect(page).toHaveURL(/#partly$/);
  const first = page.locator('main .rows a').first();
  const href = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.locator('.claimline')).toBeVisible();
});

test('the front door links to every checked claim', async ({ page }) => {
  await page.goto('/');
  await page.locator('.fd-claims a[href="/claims"]').click();
  await expect(page.locator('h1')).toHaveText('Claims, checked');
});

test('Every answer, in plain words: one line an answer, by topic', async ({ page }) => {
  await page.goto('/in-brief');
  await expect(page.locator('h1')).toHaveText('Every answer, in plain words');
  expect(await page.locator('.brief dt a').count()).toBeGreaterThan(50);
  await page.locator('.brief dt a[href="/q/one-question"]').click();
  await expect(page.locator('h1')).toHaveText('How much electricity does one ChatGPT question use?');
});

test('Check Hum’s sums: the arithmetic is on the page and in a spreadsheet', async ({ page, request }) => {
  await page.goto('/sums');
  await expect(page.locator('h1')).toHaveText('Check Hum’s sums');
  await expect(page.locator('.sums .check', { hasText: '6706/3600 ≈ 1.86' }).first()).toBeVisible();
  const sums = await (await request.get('/data/sums.csv')).text();
  expect(sums.split('\r\n')[0]).toBe('id,sum,arithmetic,result,assumptions,used_in');
  expect(sums.split('\r\n').length).toBeGreaterThan(150);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('Hum can be added to a home screen: the manifest and its icons are served', async ({ page, request }) => {
  await page.goto('/q/one-question');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
  const res = await request.get('/manifest.webmanifest');
  expect(res.status()).toBe(200);
  const m = (await res.json()) as { short_name: string; icons: { src: string; type: string }[] };
  expect(m.short_name).toBe('Hum');
  for (const i of m.icons) {
    const r = await request.get(i.src);
    expect(r.status(), i.src).toBe(200);
    expect(r.headers()['content-type'], i.src).toContain(i.type);
  }
  expect((await request.get('/og/apple-touch-icon.png')).status()).toBe(200);
});

test('search engines are told about the data and the glossary', async ({ page }) => {
  await page.goto('/open-data');
  expect(await page.locator('script[type="application/ld+json"]').textContent()).toContain('"@type":"Dataset"');
  await page.goto('/glossary');
  expect(await page.locator('script[type="application/ld+json"]').textContent()).toContain('"@type":"DefinedTermSet"');
});
