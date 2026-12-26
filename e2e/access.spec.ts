import { expect, test, type Page } from '@playwright/test';

// What axe can't see: what is said out loud and when, where the keyboard ends up, and what happens on a bad line.

/** Everything a live region says, in order. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    const live = '[role="status"], [aria-live="polite"], output:not([aria-live="off"])';
    new MutationObserver((ms) => {
      const regions = new Set(ms.map((m) => (m.target instanceof Element ? m.target : m.target.parentElement)?.closest(live)));
      for (const r of regions) if (r?.textContent?.trim() && !r.closest('[hidden]')) said.push(r.textContent.replace(/\s+/g, ' ').trim());
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
}
const heard = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said);
const hush = (page: Page) => page.evaluate(() => { (window as unknown as { said: string[] }).said.length = 0; });

test('typing a size or moving a slider is announced once, when it stops', async ({ page }) => {
  await listen(page);
  for (const [path, field, does, says] of [
    ['/planned', '#pl-n', '250', /^Homes: [\d,]+ .*homes.* for a year\. Next to every data centre: /],
    ['/convert', '#cv-n', '250', /^Homes: .* homes.* for a year\. /],
    ['/your-ai-year', '#u-questionsPerDay', 'arrows', /^Electricity: .* a year\. CO₂: .* Water: /],
    ['/earth', '#u-questionsPerDay', 'arrows', /^Your questions: /],
    ['/2030', '#s-eff', 'arrows', /2024’s/],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(field)).toBeEnabled();
    await page.locator(field).focus();
    await hush(page);
    if (does === 'arrows') for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    else { await page.locator(field).selectText(); await page.keyboard.type(does, { delay: 60 }); }
    await expect.poll(() => heard(page), { message: path }).toHaveLength(1);
    expect((await heard(page))[0], path).toMatch(says);
  }
});

test('a search says how many it found, once; a search that can’t load says that', async ({ page }) => {
  await listen(page);
  await page.goto('/');
  await page.locator('#q').focus();
  await page.keyboard.type('water', { delay: 60 });
  await expect(page.locator('#q-say')).toHaveText(/(answers|results) for “water”\.$/);
  expect((await heard(page)).filter((x) => x.includes('for “w'))).toHaveLength(1);

  await page.route('**/data/answers.json', (r) => r.abort());
  await page.goto('/?again');
  await page.locator('#q').fill('water');
  await expect(page.locator('#q-note')).toContainText('Couldn’t load Hum’s answers just now');
  await expect(page.locator('#q-note a')).toHaveAttribute('href', '/topics');
});

test('the keyboard keeps its place: the quiz’s next round, a quiz that can’t load, sending a question', async ({ page }) => {
  await page.goto('/quiz');
  await page.route('**/data/answers.json', (r) => r.abort());
  await page.locator('#quiz-start').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#quiz-note')).toContainText('Couldn’t load the questions');
  await expect(page.locator('#quiz-start')).toBeFocused();
  await page.unroute('**/data/answers.json');
  await page.keyboard.press('Enter');
  await expect(page.locator('#card-h')).toBeFocused();
  for (let i = 0; i < 10; i++) { await page.locator('.choices button').first().click(); await page.locator('#next-card').click(); }
  await page.locator('#quiz-again').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#card-h')).toBeFocused();
  // Reloading your own round doesn't pretend a friend sent it.
  await page.reload();
  await expect(page.locator('#quiz-note')).toContainText('The same 10 as before');

  await page.goto('/');
  await page.route('**/api/ask', (r) => r.abort());
  await page.locator('#q').fill('tiktok');
  await expect(page.locator('#ask-send')).toBeVisible();
  await page.locator('#ask-send').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#ask-done')).toContainText('Couldn’t send it');
  await expect(page.locator('#ask-send')).toBeFocused();
});

test('press and hold works without holding: a tap starts it, the next tap stops it', async ({ page }) => {
  await page.goto('/');
  const btn = page.locator('#hold');
  await btn.click();
  await expect(btn).toHaveText('Press again to stop');
  await expect.poll(() => page.locator('#hold-lights i').count()).toBeGreaterThan(0);
  await btn.click();
  await expect(btn).toHaveText('Hold it again');
  await expect(page.locator('#hold-said')).toContainText('In that time the world’s data centres used');
});

test('the front page’s counter can be stopped', async ({ page }) => {
  await page.goto('/');
  const n = () => page.locator('#ctr').textContent();
  await page.locator('#ctr-hold').click();
  const at = await n();
  await page.waitForTimeout(400);
  expect(await n()).toBe(at);
  await page.locator('#ctr-hold').click();
  await expect.poll(n).not.toBe(at);
});

test('Three guesses explains itself: the slider before it’s moved, and the result with your guess', async ({ page }) => {
  await page.goto('/guess');
  await expect(page.locator('#g-size')).toHaveAttribute('aria-valuetext', 'not set yet, waiting at 25% of a phone charge');
  await page.locator('#g-size').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#g-size')).toHaveAttribute('aria-valuetext', '26% of a phone charge');
  await page.locator('#g-lock').press('Enter');
  await expect(page.locator('#g-title')).toBeFocused();
  await expect(page.locator('#g-title')).toHaveAccessibleDescription(/^You said 26% of a phone charge: 15 times too big\.$/);
});

test('every step of /read and /guess has one main heading', async ({ page }) => {
  const h1 = page.locator('h1:visible');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/read');
  await page.locator('#rd-ex').click();
  await expect(h1).toHaveCount(1);
  await page.goto('/guess');
  for (let i = 0; i < 3; i++) { await page.locator('#g-size').press('PageUp'); await page.locator('#g-lock').click(); await expect(h1).toHaveCount(1); await page.locator('#g-next').click(); }
  await expect(page.locator('#g-done')).toBeVisible();
  await expect(h1).toHaveCount(1);
});

test('typing boxes show the focus outline', async ({ page }) => {
  for (const [path, box] of [['/', '#q'], ['/read', '#rd-t']] as const) {
    await page.goto(path);
    await page.locator(box).focus();
    expect(await page.locator(box).evaluate((e) => getComputedStyle(e).outlineStyle), path).toBe('solid');
  }
});

test('a phone on its side: the circle is big enough to drag, its label is readable and the button is in reach', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/guess');
  expect((await page.locator('#g-stage').boundingBox())!.width).toBeGreaterThan(240);
  expect(await page.locator('#g-labels text').first().evaluate((t) => t.getBoundingClientRect().height)).toBeGreaterThan(11);
  const b = (await page.locator('#g-lock').boundingBox())!;
  expect(b.y + b.height).toBeLessThanOrEqual(390);
});

test('high contrast: the bars that are the data keep their colour, and the chosen size can be told apart', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'forced colours are emulated in Chromium');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/earth');
  expect(await page.locator('.row.dc .fill').first().evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 166, 48)');
  await page.goto('/planned');
  const border = (s: string) => page.locator(s).first().evaluate((e) => getComputedStyle(e).borderTopWidth);
  expect(await border('.preset[aria-pressed="true"]')).not.toBe(await border('.preset[aria-pressed="false"]'));
});

test('if a page’s script never comes, the page says so; if it does, it never says it', async ({ page }) => {
  await page.goto('/guess');
  await expect(page.locator('html')).toHaveClass(/awake/);
  await expect(page.locator('.late')).toBeHidden();
  await page.route(/\.js$/, (r) => r.abort());
  await page.goto('/quiz');
  await expect(page.locator('.late')).toBeHidden();
  await expect(page.locator('.late')).toBeVisible({ timeout: 13_000 });
  await expect(page.locator('.late a')).toBeInViewport();
});
