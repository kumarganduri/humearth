import { expect, test } from '@playwright/test';

// /open-data (the downloads), /corrections (the list) and a search carried in a link (/#q=...).

test('Use Hum’s data: every file it offers is there, and the spreadsheets have their rows', async ({ page, request }) => {
  await page.goto('/open-data');
  await expect(page.locator('h1')).toHaveText('Use Hum’s data');
  const hrefs = await page.locator('main .rows a').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
  expect(hrefs).toHaveLength(7);
  for (const h of hrefs) expect((await request.get(h)).status(), h).toBe(200);
  const answers = await (await request.get('/data/answers.csv')).text();
  expect(answers.split('\r\n')[0]).toBe('url,question,verdict,short_answer,in_plain_words,topic,added,sources_last_checked');
  expect(answers).toContain('https://humearth.org/q/bottle-of-water,Does ChatGPT use a bottle of water for every email it writes?,False,');
  const sources = await (await request.get('/data/sources.csv')).text();
  expect(sources.split('\r\n')[0]).toBe('publisher,url,quote,last_checked,used_in');
  expect(sources.split('\r\n').length).toBeGreaterThan(600);
  await expect(page.locator('main .rows a[href="/data/answers.csv"]')).toHaveAttribute('download', '');
});

test('Corrections: what counts, the list, and how to report a mistake', async ({ page }) => {
  await page.goto('/corrections');
  await expect(page.locator('h1')).toHaveText('Corrections');
  expect(await page.locator('.corrections li').count()).toBeGreaterThan(0);
  await expect(page.locator('.corrections li .when').first()).toContainText(/\d+ \w{3} \d{4}/);
  await expect(page.locator('main a[href="/how-we-know.html#changes"]')).toBeAttached();
  await page.locator('.corrections li a').first().click();
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/about');
  await expect(page.locator('main a[href="/corrections"]')).toBeAttached();
  await expect(page.locator('main a[href="/open-data"]')).toBeAttached();
  await expect(page.locator('footer a[href="/corrections"]')).toBeAttached();
  await expect(page.locator('footer a[href="/open-data"]')).toBeAttached();
});

test('a search can be sent as a link: it opens with the results, and the address follows what is typed', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => calls.push(r.url()));
  await page.goto('/#q=Loudoun%20County');
  await expect(page.locator('#q')).toHaveValue('Loudoun County');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/loudoun');
  // The words after the # never leave the browser.
  expect(calls.filter((u) => /loudoun/i.test(u))).toEqual([]);
  await page.locator('#q').fill('bottle of water');
  await expect(page).toHaveURL(/\/#q=bottle%20of%20water$/);
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/bottle-of-water');
  await page.locator('#q').fill('');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#q-note')).toContainText('Some people start with these');
});

test('a link to another part of the front page is left alone, and a broken search link does nothing', async ({ page }) => {
  await page.goto('/#zoom');
  await expect(page.locator('#q')).toHaveValue('');
  await page.locator('#q').fill('water');
  await expect(page).toHaveURL(/#q=water$/);
  await page.goto('/about'); // leave the page, so the next address is a fresh load and not a jump within it
  await page.goto('/#q=%E0%A4%A');
  await expect(page.locator('#q')).toHaveValue('');
  await expect(page.locator('#q-note')).toContainText('Some people start with these');
});
