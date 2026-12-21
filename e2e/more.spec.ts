import { expect, test } from '@playwright/test';

// /convert (a number in everyday things), /quiz (ten guesses and a score), /glossary, /press, the code that puts
// an answer on another site, and the front door's shortcuts.

test('Converter: a size becomes an amount with its assumption, and the number travels in the link', async ({ page }) => {
  await page.goto('/convert');
  await expect(page.locator('#cv-n')).toBeEnabled();
  await expect(page.locator('#cv-card')).toContainText('A 1 GW site drawing full power every hour of a year would use 8.76 TWh');
  await expect(page.locator('#cv-note')).toBeVisible();
  await page.locator('#cv-n').fill('485');
  await page.locator('#cv-u').selectOption('TWh');
  await expect(page.locator('#cv-card')).toContainText('485 TWh of electricity is about:');
  await expect(page.locator('#cv-card')).toContainText('The same as what all the world’s data centres use in a year');
  await expect(page.locator('#cv-note')).toBeHidden();
  await expect(page).toHaveURL(/#n=485&u=TWh$/);
  await page.locator('#cv-n').fill('abc');
  await expect(page.locator('#cv-card')).toContainText('Type a number above zero');
  await expect(page.locator('#cv-share')).toBeHidden();
  await page.locator('.preset', { hasText: '100 MW' }).click();
  await expect(page.locator('.preset', { hasText: '100 MW' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#cv-card')).toContainText('A 100 MW site');
  await expect(page.locator('#cv-share')).toHaveAttribute('data-share-url', 'https://humearth.org/convert#n=100&u=MW');
});

test('Converter: a shared link opens with its number, and the page reads with scripts off', async ({ page, browser }) => {
  await page.goto('/convert#n=2.5&u=kWh');
  await expect(page.locator('#cv-n')).toHaveValue('2.5');
  await expect(page.locator('#cv-u')).toHaveValue('kWh');
  await expect(page.locator('#cv-card')).toContainText('2.5 kWh of electricity is about:');
  await expect(page.locator('#cv-card')).toContainText('phone charges');
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const plain = await ctx.newPage();
  await plain.goto('/convert');
  await expect(plain.locator('#cv-card')).toContainText('8.76 TWh');
  await expect(plain.locator('#cv-card')).toContainText('US homes for a year');
  await expect(plain.locator('main')).toContainText('8,760 hours in a year');
  await ctx.close();
});

test('Quiz: ten guesses, a score, and a link that deals a friend the same ten', async ({ page }) => {
  await page.goto('/quiz#set=42');
  await expect(page.locator('#quiz-note')).toContainText('A friend sent you these 10');
  await page.locator('#quiz-start').click();
  const asked: string[] = [];
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#card .progress')).toHaveAttribute('aria-label', `Card ${i + 1} of 10`);
    asked.push((await page.locator('#card-h').textContent())!);
    await page.locator('#card .choices button').first().click();
    await expect(page.locator('#rv-h')).toBeFocused();
    await expect(page.locator('#next-card')).toHaveText(i < 9 ? 'Next question' : 'See your score');
    await page.locator('#next-card').click();
  }
  expect(new Set(asked).size).toBe(10);
  await expect(page.locator('#quiz-score')).toBeFocused();
  await expect(page.locator('#quiz-score')).toHaveText(/^You got \d+ of 10\.$/);
  await expect(page.locator('#quiz-end .rows li')).toHaveCount(10);
  await expect(page.locator('#quiz-end .share')).toHaveAttribute('data-share-url', 'https://humearth.org/quiz#set=42');
  // The same link deals the same first question; "different questions" deals another round.
  await page.goto('/topics');
  await page.goto('/quiz#set=42');
  await page.locator('#quiz-start').click();
  await expect(page.locator('#card-h')).toHaveText(asked[0]!);
  await page.goto('/topics');
  await page.goto('/quiz');
  await page.locator('#quiz-start').click();
  await expect(page.locator('#card-h')).toBeVisible();
  await expect(page).toHaveURL(/\/quiz#set=\d+$/);
});

test('Glossary and For journalists: every term has its line, and every link on both pages works', async ({ page, request }) => {
  await page.goto('/glossary#pue');
  await expect(page.locator('h1')).toHaveText('Words and units, in plain words');
  await expect(page.locator('#pue dt')).toHaveText('PUE (power usage effectiveness)');
  await expect(page.locator('#pue')).toBeInViewport();
  expect(await page.locator('.gloss > div').count()).toBeGreaterThan(20);
  await page.goto('/press');
  await expect(page.locator('h1')).toHaveText('For journalists');
  expect(await page.locator('.facts li').count()).toBeGreaterThan(5);
  for (const path of ['/glossary', '/press']) {
    await page.goto(path);
    const hrefs = [...new Set(await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!.split('#')[0]!)))];
    for (const h of hrefs) expect((await request.get(h)).status(), `${path} -> ${h}`).toBe(200);
  }
});

test('An answer offers code for other sites: a picture that exists and a link back', async ({ page, request }) => {
  await page.goto('/q/bottle-of-water');
  await page.locator('summary', { hasText: 'Put this on your site' }).click();
  const code = (await page.locator('#embed-code').textContent())!;
  expect(code).toContain('<a href="https://humearth.org/q/bottle-of-water"><img src="https://humearth.org/og/q/bottle-of-water.png"');
  expect(code).not.toMatch(/<script|style=/);
  const img = await request.get('/og/q/bottle-of-water.png');
  expect(img.status()).toBe(200);
  expect(img.headers()['content-type']).toContain('image/png');
  await expect(page.locator('button[data-copy="embed-code"]')).toBeVisible();
});

test('Front door: "/" jumps to the search box, a random answer opens one, and the browser can find Hum’s search', async ({ page, request, isMobile }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="search"]')).toHaveAttribute('href', '/opensearch.xml');
  const xml = await (await request.get('/opensearch.xml')).text();
  expect(xml).toContain('template="https://humearth.org/#q={searchTerms}"');
  if (!isMobile) {
    await page.locator('body').press('/');
    await expect(page.locator('#q')).toBeFocused();
    await expect(page.locator('#q')).toHaveValue('');
  }
  await page.locator('#lucky').click();
  await expect(page).toHaveURL(/\/q\/[a-z0-9-]+$/);
  await expect(page.locator('h1')).toBeVisible();
});
