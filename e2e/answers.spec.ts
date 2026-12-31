import { expect, test } from '@playwright/test';

// Hum v4: the front door's card deck, search, answer pages (prebuilt, readable with scripts off), Today, topics.

test('front door: one question, then the planet, a counter that climbs, and the globe once the map arrives', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Check it.'); await expect(page.locator('.fd-fact')).toContainText('about as much electricity as France');
  await expect(page.locator('#globe canvas')).toBeVisible();
  const first = Number((await page.locator('#ctr').textContent())!.replace(/,/g, ''));
  await page.waitForTimeout(600);
  expect(Number((await page.locator('#ctr').textContent())!.replace(/,/g, ''))).toBeGreaterThan(first);
  await expect(page.locator('#counter .how')).toContainText('Hum’s sum');
});

for (const [w, h] of [[390, 664], [375, 667], [1280, 720]] as const) {
  test(`front door at ${w}x${h}: what Hum is, and the first thing to do, without scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    for (const what of ['#q', '#picks li:nth-child(1)', '#picks li:nth-child(2)']) { const b = (await page.locator(what).boundingBox())!; expect(b.y + b.height, what).toBeLessThanOrEqual(h); }
  });
}

test('front door: four reasons to come, at most four links each, and every one opens a page that exists', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('.door')).toHaveCount(4);
  const doors = await page.locator('.door').evaluateAll((ds) => ds.map((d) => [...d.querySelectorAll('a')].map((a) => a.getAttribute('href')!)));
  for (const links of doors) { expect(links.length).toBeGreaterThan(0); expect(links.length).toBeLessThanOrEqual(4); }
  const all = doors.flat(); expect(new Set(all).size).toBe(all.length);
  for (const path of all) expect((await request.get(path)).status(), path).toBe(200);
  await page.locator('.door a[href="/letter"]').click();
  await expect(page.locator('h1')).toHaveText('Write to the people who decide');
});

test('front door: five sizes, from one question to all the world’s data centres', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#zoom-steps li')).toHaveCount(5);
  await expect(page.locator('#zoom-steps .what').first()).toHaveText('One typical AI question');
  await expect(page.locator('#zoom-steps .what').last()).toContainText('All the world’s data centres');
});

test.describe('a visitor in Great Britain', () => {
  test.use({ locale: 'en-GB' });
  test('the ladder compares with a typical home in Great Britain, from Ofgem, instead of a US home', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#zoom-steps li[data-key="homeyear"] .what')).toHaveText('A typical home in Great Britain for a year');
    await expect(page.locator('#zoom-steps li[data-key="homeyear"] .line')).toContainText('Ofgem');
    await expect(page.locator('#zoom-steps li[data-key="all"] .line')).toContainText('typical homes in Great Britain for a year');
  });
  test('an answer that compares with US homes adds the same comparison for Great Britain', async ({ page }) => {
    await page.goto('/q/big-data-centre');
    await expect(page.locator('#local')).toBeVisible();
    await expect(page.locator('#local')).toContainText('typical homes in Great Britain');
    await expect(page.locator('#local')).toContainText('Ofgem');
  });
});

test('a visitor with no country figure sees no extra comparison line', async ({ page }) => {
  await page.goto('/q/big-data-centre');
  await expect(page.locator('#local')).toBeHidden(); // the default test browser is en-US
});

test('Living near a data centre gathers the neighbours’ questions, and the front door links to it', async ({ page }) => {
  await page.goto('/');
  await page.locator('.near-link a').click();
  await expect(page.locator('h1')).toHaveText('Living near a data centre');
  await expect(page.locator('.rows a[href="/q/data-centre-noise"]')).toBeVisible();
  await expect(page.locator('.rows a[href="/q/bill-dollars"]')).toBeVisible();
  await expect(page.locator('.rows a[href="/q/uk-bills"]')).toBeVisible();
  await expect(page.locator('.rows a[href="/q/loudoun"]')).toBeVisible();
});

test('search finds a town’s own answer', async ({ page }) => {
  await page.goto('/');
  await page.fill('#q', 'Loudoun County');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/loudoun');
  await page.fill('#q', 'Georgia Power bill');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/georgia-bills');
});

test('search finds the new answers for parents and for what to do', async ({ page }) => {
  await page.goto('/');
  await page.fill('#q', 'my kids use chatgpt for homework');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/homework');
  await page.fill('#q', 'what can I do');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/what-can-i-do');
});

test('front door: tapping a claim stamps Hum’s verdict and links to the sources', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.fd-claim[data-slug="bottle-of-water"]');
  await card.locator('.tap').click();
  await expect(card.locator('.stamp-big')).toHaveText('PARTLY');
  await expect(card.locator('.more')).toHaveAttribute('href', '/q/bottle-of-water');
  await expect(page.locator('#score')).toContainText('1 of 6 checked');
});

test('search finds a reviewed answer and links to it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#picks a')).toHaveCount(3); // a list before anyone types, on the first screen
  await page.fill('#q', 'netflix streaming');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/netflix');
  await expect(page.locator('#q-note')).toContainText('for “netflix streaming”');
  await page.fill('#q', 'hello');
  await expect(page.locator('#q-note')).toContainText('nothing on “hello” yet');
  await expect(page.locator('#picks a')).toHaveCount(3); // never a dead end
});

test('search sends a place to The Earth, "who makes Hum" to the About page, and says what Hum covers when it has nothing', async ({ page }) => {
  await page.goto('/');
  await page.fill('#q', 'India');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/india');
  await page.fill('#q', 'South Korea');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/earth');
  await page.fill('#q', 'who is behind Hum');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/about');
  await page.fill('#q', 'bottle of water');
  await expect(page.locator('#picks a').first()).toContainText('PARTLY');
  await page.fill('#q', 'tiktok');
  await expect(page.locator('#q-note')).toContainText('Hum checks claims about the electricity, water and CO₂');
  await page.goto('/about');
  await expect(page.locator('h1')).toHaveText('Who makes Hum');
  await expect(page.locator('.lede')).toContainText('No AI company');
});

test('search engines get a sitemap, robots.txt and a fact-check record on a claim page', async ({ page, request }) => {
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain('Sitemap: https://humearth.org/sitemap.xml');
  expect(await (await request.get('/sitemap.xml')).text()).toContain('<loc>https://humearth.org/q/bottle-of-water</loc>');
  await page.goto('/q/bottle-of-water');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld['@type']).toBe('ClaimReview');
  expect(ld.reviewRating.alternateName).toBe('Partly true');
});

test('an answer page has its verdict, the total, sources with check dates, and next questions', async ({ page }) => {
  await page.goto('/q/flight');
  await expect(page.locator('h1')).toHaveText('Is using AI worse for the climate than taking a flight?');
  await expect(page.locator('.verdict-row .stamp')).toContainText('PARTLY');
  await expect(page.locator('.answer > .world')).toContainText('485 TWh');
  await page.locator('summary', { hasText: 'Sources' }).click();
  await expect(page.locator('.sources .checked').first()).toContainText(/Quote checked on the page, \d+ \w+ 20\d\d/);
  await expect(page.locator('.sums li')).not.toHaveCount(0);
  await expect(page.locator('.next a')).toHaveCount(3);
  await expect(page).toHaveTitle(/taking a flight\? · Hum/);
});

test('company figures are drawn hollow and never ranked against independent ones', async ({ page }) => {
  await page.goto('/q/one-question');
  await expect(page.locator('.fig-t')).toContainText('not comparable');
  await expect(page.locator('.fig .m-co')).toHaveCount(3);
  await expect(page.locator('.fig li', { hasText: 'OpenAI' }).first()).toContainText('(company figure)');
});

test('the Share button copies the answer where there is no share sheet', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/q/netflix');
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.locator('.answer .share button').click();
  await expect(page.locator('.answer .share-done')).toContainText(/Copied|Selected/);
});

test('/today shows a numbered question, and a share line after guessing', async ({ page }) => {
  await page.goto('/today');
  await expect(page.locator('#today-num')).toHaveText(/Hum #\d+/);
  await page.locator('#card .choices button').first().click();
  await expect(page.locator('#today-share')).toContainText('Challenge a friend');
});

test('topics list every reviewed answer, by category', async ({ page, request }) => {
  const total = (await (await request.get('/data/answers.json')).json()).answers.length;
  await page.goto('/topics');
  await expect(page.locator('.rows a')).toHaveCount(total);
  await page.goto('/topics/your-bills-and-the-grid');
  await expect(page.locator('.topic .muted').first()).toContainText('mostly from the US');
});

test.describe('with scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('answer pages and the front door read in full', async ({ page }) => {
    await page.goto('/q/bottle-of-water');
    await expect(page.locator('.full')).toContainText('University of California, Riverside');
    await expect(page.locator('.verdict-row .stamp')).toContainText('PARTLY');
    await expect(page.locator('.short')).toContainText('In plain words');
    await expect(page.locator('.short')).toContainText('one bottle of water covers about 40 to 75 questions');
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#zoom-steps li')).toHaveCount(5);
    await expect(page.locator('.fd-claim[data-slug="bottle-of-water"] .stamp-big')).toHaveText('PARTLY'); // verdicts show
    await expect(page.locator('#picks a').first()).toHaveAttribute('href', /^\/q\//);
    await page.goto('/today');
    await expect(page.locator('#card-h')).toBeVisible();
  });
});

// Regression: the daily CI rebuild failed for a week because a test assumed the deck's order, which changes with the
// date. Walk a whole cycle of days with a fixed clock: Today shows the day's number and a playable card.
test('every day of the card cycle: Today has the day’s number and a card to play', async ({ page }) => {
  const launch = Date.UTC(2026, 9, 18, 12);
  for (let day = 0; day < 26; day++) {
    await page.clock.setFixedTime(new Date(launch + day * 864e5));
    await page.goto('/today');
    await expect(page.locator('#today-num')).toHaveText(`Hum #${day + 1}`);
    await expect(page.locator('#card .choices button').first()).toBeVisible();
  }
});

test('a search that finds nothing offers to send the question, and sends only the text shown', async ({ page }) => {
  const bodies: string[] = [];
  await page.route('**/api/ask', async (route) => { bodies.push(route.request().postData() ?? ''); await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto('/');
  await page.fill('#q', 'tiktok jo@example.com');
  await expect(page.locator('#ask')).toBeVisible();
  await expect(page.locator('#ask-text')).toHaveText('“tiktok”');
  expect(bodies).toEqual([]); // nothing goes until the button is pressed
  await page.locator('#ask-send').click();
  await expect(page.locator('#ask-done')).toContainText('Sent.');
  expect(bodies.map((b) => JSON.parse(b))).toEqual([{ text: 'tiktok' }]);
  await expect(page.locator('#ask-send')).toBeDisabled();
  await page.fill('#q', 'water');
  await expect(page.locator('#ask')).toBeHidden();
});

test('when sending fails, it says so and offers GitHub instead', async ({ page }) => {
  await page.route('**/api/ask', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }));
  await page.goto('/');
  await page.fill('#q', 'quantum fridge');
  await page.locator('#ask-send').click();
  await expect(page.locator('#ask-done')).toContainText('Couldn’t send it just now');
  await expect(page.locator('#ask-done a')).toHaveAttribute('href', /github\.com\/kumarganduri\/humearth\/issues\/new/);
  await expect(page.locator('#ask-send')).toBeEnabled();
});

test('front door: press and hold counts in homes until you let go; the keyboard and screen readers can too', async ({ page }) => {
  await page.goto('/');
  const btn = page.locator('#hold');
  await btn.scrollIntoViewIfNeeded();
  await btn.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => page.locator('#hold-lights i').count()).toBeGreaterThan(1);
  await page.keyboard.up('Space');
  await expect(page.locator('#hold-said')).toContainText(/seconds?\. In that time the world’s data centres used as much electricity as [\d.]+ US homes use in a year\./);
  await expect(page.locator('#hold-share')).toHaveAttribute('data-share-text', /not only AI/);
  // A screen reader's press: one click starts it, the next stops it.
  await btn.evaluate((b) => (b as HTMLButtonElement).click());
  await expect(btn).toHaveText('Press again to stop');
  await page.waitForTimeout(400);
  await btn.evaluate((b) => (b as HTMLButtonElement).click());
  await expect(btn).toHaveText('Hold it again');
});

test('front door on a laptop: the first results are in sight, and a question Hum doesn’t cover is told so', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.fill('#q', 'homework');
  await expect(page.locator('#picks a').first()).toBeInViewport({ ratio: 1 });
  await page.fill('#q', 'is chatgpt safe for kids');
  await expect(page.locator('#q-note')).toContainText('Hum checks only AI’s electricity, water and CO₂, not other effects on people.');
  await page.fill('#q', 'water');
  await expect(page.locator('#q-note')).not.toContainText('other effects');
});

test('a correction is one line on the answer, with its story a tap away', async ({ page }) => {
  await page.goto('/q/bottle-of-water');
  const c = page.locator('details.corrected').first();
  await expect(c.locator('summary')).toHaveText('Corrected 26 Dec 2026: what changed');
  await expect(c.locator('p')).toBeHidden();
  await c.locator('summary').click();
  await expect(c.locator('p')).toContainText('The verdict was “No”');
});

test('a question typed while another is being sent isn’t marked as sent', async ({ page }) => {
  const sent: string[] = [];
  let answer = () => {};
  const held = new Promise<void>((done) => { answer = done; });
  await page.route('**/api/ask', async (route) => { sent.push(route.request().postDataJSON().text); if (sent.length === 1) await held; await route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await page.goto('/');
  await page.locator('#q').fill('zebra dance');
  await expect(page.locator('#ask-text')).toHaveText('“zebra dance”');
  await page.locator('#ask-send').click();
  await expect.poll(() => sent.length).toBe(1);
  await page.locator('#q').fill('walrus opera');
  await expect(page.locator('#ask-text')).toHaveText('“walrus opera”');
  const back = page.waitForResponse('**/api/ask');
  answer();
  await back;
  await page.waitForTimeout(200);
  await expect(page.locator('#ask-done')).toHaveText('');
  await page.locator('#ask-send').click();
  await expect(page.locator('#ask-done')).toContainText('Sent.');
  expect(sent).toEqual(['zebra dance', 'walrus opera']);
});

test('a search cleared before a failed load doesn’t say “Looking…” for ever', async ({ page }) => {
  let fail = () => {};
  const held = new Promise<void>((done) => { fail = done; });
  await page.route('**/data/answers.json', async (route) => { await held; await route.abort(); });
  await page.goto('/');
  const first = await page.locator('#q-note').textContent();
  await page.locator('#q').fill('water');
  await expect(page.locator('#q-note')).toHaveText('Looking…');
  await page.locator('#q').fill('');
  fail();
  await expect(page.locator('#q-note')).toHaveText(first!);
});

test('press and hold: a second finger coming and going doesn’t end the first one’s hold', async ({ page }) => {
  await page.goto('/');
  const btn = page.locator('#hold');
  const at = (type: string, pointerId: number) => btn.evaluate((b, [t, id]) => {
    b.setPointerCapture = () => {}; // made-up fingers can't be captured
    b.dispatchEvent(new PointerEvent(t as string, { pointerId: id as number, pointerType: 'touch', bubbles: true, isPrimary: id === 11 }));
  }, [type, pointerId] as const);
  await at('pointerdown', 11);
  await page.waitForTimeout(400);
  await at('pointerdown', 12);
  await at('pointerup', 12);
  await expect(btn).toHaveText('Let go whenever you like');
  await at('pointerup', 11);
  await expect(btn).toHaveText('Hold it again');
});

test('front door on a phone: a swipe that starts on the hold button scrolls the page and counts nothing', async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== 'chromium');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const btn = page.locator('#hold');
  const cdp = await page.context().newCDPSession(page);
  /** A finger put down on something and moved up 300 px in 160 ms: how far the page went. */
  const swipe = async (on: import('@playwright/test').Locator) => {
    await on.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const b = (await on.boundingBox())!, x = Math.round(b.x + Math.min(b.width / 2, 60)), y = Math.round(b.y + b.height / 2);
    const from = await page.evaluate(() => scrollY);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 30 * k }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(700); // the page glides to a stop, and a slow machine reports it late
    return (await page.evaluate(() => scrollY)) - from;
  };
  // The control: the same swipe on plain text. Where that doesn't scroll either, this browser can't be asked.
  const onText = await swipe(page.locator('#counter .how'));
  test.skip(onText < 100, `a swipe on plain text moved the page ${onText} px here`);
  expect(await swipe(btn)).toBeGreaterThan(100);
  await expect(btn).toHaveText('Hold to light up homes');
  await expect(page.locator('#hold-lights i')).toHaveCount(0);
});
