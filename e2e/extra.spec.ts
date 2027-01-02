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

test('a claims round of the quiz: ten claims, and a link that deals the same ten', async ({ page }) => {
  await page.goto('/quiz');
  await page.locator('#quiz-claims').click();
  await expect(page).toHaveURL(/\/quiz#claims=\d+$/);
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#card .hint')).toHaveText('True, false, or somewhere in between?');
    await page.locator('#card .choices button').first().click();
    await page.locator('#next-card').click();
  }
  await expect(page.locator('#quiz-score')).toHaveText(/^You got \d+ of 10\.$/);
  await expect(page.locator('#quiz-end .share')).toHaveAttribute('data-share-url', /^https:\/\/humearth\.org\/quiz#claims=\d+$/);
  await expect(page.locator('#quiz-again')).toHaveText('10 different claims');
});

test('a friend’s claims link starts that round', async ({ page }) => {
  await page.goto('/quiz#claims=42');
  await expect(page.locator('#quiz-claims')).toBeHidden();
  await page.locator('#quiz-start').click();
  await expect(page.locator('#card .hint')).toHaveText('True, false, or somewhere in between?');
  await expect(page).toHaveURL(/\/quiz#claims=42$/);
});

test('an answer says when its quotes were checked, links its glossary words and its topic', async ({ page }) => {
  await page.goto('/q/one-question');
  await expect(page.locator('.dates')).toHaveText(/^Added \d+ \w+ 2026\. Its quotes were checked on their pages between /);
  await page.locator('a.all-topic[href^="/topics"]').click();
  await expect(page).toHaveURL(/\/topics\/about-you$/);
  await page.goto('/q/reasoning');
  const word = page.locator('.words a[href^="/glossary#"]').first();
  await word.click();
  await expect(page).toHaveURL(/\/glossary#[a-z-]+$/);
});

test('the not-found page offers the words in the address as a search', async ({ page }) => {
  await page.goto('/404.html');
  await expect(page.locator('h1')).toHaveText('That page isn’t here');
  await expect(page.locator('#try-search')).toBeHidden(); // its own address has no words to offer
  // Cloudflare Pages answers an unknown path with this page; the preview server doesn't, so serve it here.
  const html = await (await page.request.get('/404.html')).text();
  await page.route('**/q/bottle-water', (r) => r.fulfill({ status: 404, contentType: 'text/html', body: html }));
  await page.goto('/q/bottle-water');
  await expect(page.locator('#try-search a')).toHaveText('Search Hum for “bottle water”');
  await page.locator('#try-search a').click();
  await expect(page.locator('#q')).toHaveValue('bottle water');
  await expect(page.locator('#picks a[href="/q/bottle-of-water"]')).toBeVisible();
});

test('search: the obvious question finds its answer, and a typing slip is put right in the open', async ({ page }) => {
  await page.goto('/');
  await page.locator('#q').fill('how much energy does AI use');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/ai-total');
  await page.locator('#q').fill('electrcity bill');
  await expect(page.locator('#picks a').first()).toBeVisible();
  await page.locator('#q').fill('enviroment');
  await expect(page.locator('#q-note')).toHaveText(/^Nothing for “enviroment”\. \d+ answers? for “environment”\.$/);
  await expect(page.locator('#picks a[href="/q/should-i-stop"]')).toBeVisible();
  await page.locator('#q').fill('pizza recipe');
  await expect(page.locator('#q-note')).toContainText('there’s nothing on “pizza recipe” yet');
});

test('search: a number with a unit opens the converter with it filled in', async ({ page }) => {
  await page.goto('/');
  await page.locator('#q').fill('300mw');
  const first = page.locator('#picks a').first();
  await expect(first).toHaveAttribute('href', '/convert#n=300&u=MW');
  await expect(first).toContainText('300 MW: what that means in homes');
  await first.click();
  await expect(page.locator('#cv-n')).toHaveValue('300');
  await expect(page.locator('#cv-u')).toHaveValue('MW');
});

test.describe('with a British browser', () => {
  test.use({ locale: 'en-GB' });
  test('search puts Great Britain’s bills first, and the count matches what is shown', async ({ page }) => {
    await page.goto('/');
    await page.locator('#q').fill('electricity bill');
    await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/uk-bills');
    await expect(page.locator('#picks a')).toHaveCount(5);
    await expect(page.locator('#q-note')).toHaveText(/^Showing 5 of \d+ answers for “electricity bill”\.$/);
    const total = Number(/of (\d+)/.exec((await page.locator('#q-note').textContent())!)![1]);
    await page.locator('#q-all').click();
    await expect(page.locator('#picks a')).toHaveCount(total);
    await expect(page.locator('#picks a').nth(5)).toBeFocused();
    await expect(page.locator('#q-note')).toHaveText(`${total} answers for “electricity bill”.`);
  });
});
