import { expect, test } from '@playwright/test';

// /new (every answer by the day it was added), /feed.xml (the same for feed readers) and /for-teachers (one lesson).

test('What’s new lists the answers newest first and offers the feed', async ({ page }) => {
  await page.goto('/new');
  await expect(page.locator('h1')).toHaveText('What’s new on Hum');
  const days = await page.locator('main h2').allTextContents();
  expect(days.length).toBeGreaterThan(1);
  const time = (d: string) => Date.parse(`${d} UTC`);
  for (let i = 1; i < days.length; i++) expect(time(days[i - 1]!)).toBeGreaterThan(time(days[i]!));
  expect(await page.locator('main .rows a').count()).toBeGreaterThanOrEqual(55);
  await page.locator('main .rows a').first().click();
  await expect(page).toHaveURL(/\/q\/[a-z0-9-]+$/);
});

test('the feed is served, parses as XML and links only to pages that exist', async ({ page, request }) => {
  const res = await request.get('/feed.xml');
  expect(res.status()).toBe(200);
  const xml = await res.text();
  await page.goto('/new');
  const feed = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    return {
      error: doc.querySelector('parsererror')?.textContent ?? null,
      root: doc.documentElement.nodeName,
      entries: [...doc.querySelectorAll('entry')].map((e) => ({ title: e.querySelector('title')!.textContent!, href: e.querySelector('link')!.getAttribute('href')!, summary: e.querySelector('summary')!.textContent! })),
    };
  }, xml);
  expect(feed.error).toBeNull();
  expect(feed.root).toBe('feed');
  expect(feed.entries.length).toBeGreaterThanOrEqual(50);
  for (const e of feed.entries) { expect(e.title.length).toBeGreaterThan(10); expect(e.summary.length).toBeGreaterThan(10); }
  for (const e of [feed.entries[0]!, feed.entries.at(-1)!]) expect((await request.get(new URL(e.href).pathname)).status()).toBe(200);
  // Browsers and feed readers find it from any page.
  await expect(page.locator('head link[type="application/atom+xml"]')).toHaveAttribute('href', '/feed.xml');
  await page.goto('/');
  await expect(page.locator('head link[type="application/atom+xml"]')).toHaveAttribute('href', '/feed.xml');
});

test('Hum in the classroom: claims to vote on, their pages, and the verdicts shut until the teacher opens them', async ({ page }) => {
  await page.goto('/for-teachers');
  await expect(page.locator('h1')).toHaveText('Hum in the classroom');
  await expect(page.locator('.teach-claims li')).toHaveCount(6);
  await expect(page.locator('.teach-pages a')).toHaveCount(6); await expect(page.locator('.teach-pages')).not.toContainText(/PARTLY|NOBODY KNOWS/); await expect(page.locator('.teach a[href^="/quiz#claims="]')).toBeVisible();
  await expect(page.locator('.teach-key ol')).toBeHidden();
  await page.locator('.teach-key summary').click();
  await expect(page.locator('.teach-key ol li')).toHaveCount(6);
  await expect(page.locator('.teach-key ol li').first()).toContainText('Partly true.');
  await page.locator('.teach a[href="/your-ai-year"]').click();
  await expect(page.locator('h1')).toHaveText('Your year of AI');
});

test('on paper the lesson drops the site’s chrome and keeps the verdicts shut', async ({ page }) => {
  await page.goto('/for-teachers');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header.nav')).toBeHidden();
  await expect(page.locator('footer.foot')).toBeHidden();
  await expect(page.locator('.teach-key')).toBeHidden();
  await expect(page.locator('.teach-claims')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.locator('.teach-key summary').click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.teach-key ol')).toBeVisible();
});

test('About and search lead to both pages', async ({ page }) => {
  await page.goto('/about');
  await expect(page.locator('main a[href="/new"]').first()).toBeAttached();
  await expect(page.locator('main a[href="/for-teachers"]').first()).toBeAttached();
  await page.goto('/');
  await page.locator('#q').fill('lesson for my class');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/for-teachers');
  await page.locator('#q').fill('what is new');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/new');
});

test('an answer page prints with its sources open, and folds them again afterwards', async ({ page }) => {
  await page.goto('/q/bottle-of-water');
  await expect(page.locator('.sources blockquote').first()).toBeHidden();
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sources blockquote').first()).toBeVisible();
  expect(await page.locator('.folds details:not([open])').count()).toBe(0);
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.sources blockquote').first()).toBeHidden();
});
