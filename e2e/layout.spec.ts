import { expect, test } from '@playwright/test';

// Regressions found by /qa on 2026-10-03 (report: .gstack/qa-reports/qa-report-localhost-2026-10-03.md).

// Regression: ISSUE-002 — How We Know tables were wider than a phone, clipping the source quotes.
for (const width of [320, 390]) {
  test(`How We Know: every table fits the screen on a ${width}px phone`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/how-we-know.html');
    const tables = await page.$$eval('.table-wrap', (ws) => ws.map((w) => w.querySelector('table')!.scrollWidth - w.clientWidth));
    expect(tables.length).toBeGreaterThan(0);
    for (const extra of tables) expect(extra).toBeLessThanOrEqual(1);
  });
}

// Regression: ISSUE-003 — How We Know showed the wordmark as a plain underlined link.
test('How We Know: the wordmark looks like the app, not a plain link', async ({ page }) => {
  await page.goto('/how-we-know.html');
  const w = page.locator('.wordmark');
  await expect(w).toHaveCSS('text-decoration-line', 'none');
  await expect(w).toHaveCSS('font-family', /Instrument Serif/); // DESIGN.md v2 display face
});

// ui-ux-pro-max 'progressive-disclosure': every number's sources fold away on phones, stay open on desktop.
test('How We Know on a phone: sources start folded and open with one tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/how-we-know.html');
  const first = page.locator('details.src-fold').first();
  await expect(first).not.toHaveAttribute('open');
  await expect(first.locator('summary')).toHaveText(/^\d+ sources?/);
  await expect(first.locator('.sources')).toBeHidden();
  await first.locator('summary').click();
  await expect(first.locator('.sources')).toBeVisible();
  expect((await first.locator('summary').boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test('How We Know on desktop: every source is shown, no fold toggles', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/how-we-know.html');
  expect(await page.locator('details.src-fold:not([open])').count()).toBe(0);
  await expect(page.locator('details.src-fold summary').first()).toBeHidden();
  await expect(page.locator('.sources').first()).toBeVisible();
});

test('How We Know on a phone with scripts off: every source is shown (nothing becomes unreachable)', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('/how-we-know.html');
  expect(await page.locator('details.src-fold:not([open])').count()).toBe(0);
  await ctx.close();
});

test('How We Know on a phone: the two-line header scrolls away; on desktop it stays', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/how-we-know.html');
  await expect(page.locator('.nav-read')).toHaveCSS('position', 'static');
  await page.evaluate(() => scrollTo(0, 1500));
  await expect.poll(async () => (await page.locator('.nav-read').boundingBox())!.y).toBeLessThan(0); // the scroll is smooth: give it a moment
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(page.locator('.nav-read')).toHaveCSS('position', 'sticky');
});

// One hand set the whole site: curly apostrophes and CO₂ everywhere in Hum's own words. (Pages made of
// sources' own quotes are left out: those stay as published.)
for (const path of ['/', '/today', '/guess', '/read', '/anywhere', '/lighter', '/missing', '/for-ai', '/witness', '/promises', '/night', '/forecasts', '/states', '/europe', '/traced', '/code', '/where', '/earth', '/live', '/question', '/2030', '/daily', '/your-ai-year', '/convert', '/place', '/place/ireland', '/place/india', '/planned', '/letter', '/quiz', '/about']) {
  test(`${path} is typeset like the rest: no straight apostrophes, no plain CO2`, async ({ page }) => {
    await page.goto(path);
    const text = await page.evaluate(() => {
      document.querySelectorAll('blockquote, cite').forEach((q) => q.remove()); // a source's words stay as published
      return document.title + ' ' + document.body.innerText;
    });
    expect(text.match(/.{0,30}[A-Za-z]'[A-Za-z].{0,20}|.{0,30}\bCO2\b.{0,20}/g) ?? []).toEqual([]);
  });
}

// Until 2026-12-26 this chart was drawn 1080 wide and shrunk to fit: its labels were 4px on a phone, 7px on a desktop.
test('the forecast chart’s labels are readable at any width, and only one version shows', async ({ page }) => {
  await page.goto('/earth');
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const px = await page.locator('.fan:visible .tick').first().evaluate((t: SVGTextElement) => parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM()!.a);
    expect(px, `at ${width}`).toBeGreaterThan(9.4);
    await expect(page.locator('.fan:visible')).toHaveCount(1);
  }
});

test('every page ends with the same footer, so none is a dead end', async ({ page }) => {
  for (const path of ['/', '/today', '/earth', '/live', '/question', '/2030', '/daily', '/how-we-know.html', '/q/flight', '/topics', '/guess', '/read', '/anywhere', '/lighter', '/missing', '/for-ai', '/witness', '/promises', '/night', '/forecasts', '/states', '/europe', '/traced', '/place', '/place/ireland']) {
    await page.goto(path);
    await expect(page.locator('footer.foot nav a'), path).toHaveCount(7);
  }
});

// The built pages load base.css after answers.css, and the solid buttons (and more) count on it. The order comes from how
// the build groups files: a new page that imported answers.css without answers/pure.ts once turned it round, and every
// solid button's words went amber on amber.
for (const path of ['/read', '/anywhere', '/lighter', '/missing', '/for-ai', '/witness', '/promises', '/night', '/code', '/where', '/quiz']) {
  test(`${path}: the words on a solid button are dark, not the button’s own amber`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('main .btn.solid').first()).toHaveCSS('color', 'rgb(11, 13, 18)');
  });
}

for (const path of ['/q/one-question', '/q/bottle-of-water', '/es/q/one-question']) test(`${path}: a chart’s line starts and ends where its labels are, at any width`, async ({ page }) => {
  await page.goto(path); if (!(await page.locator('.fig svg').count())) return;
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const d = await page.evaluate(() => { const l = document.querySelector('.fig svg line')!.getBoundingClientRect(), [a, b] = [...document.querySelectorAll('.fig-axis span')].map((s) => s.getBoundingClientRect()); return [Math.abs(l.left - a!.left), Math.abs(l.right - b!.right)]; });
    for (const x of d) expect(x, `${width}px`).toBeLessThan(4);
  }
});

test('the quiz on a projector: after a guess, the answer and the next button are on the screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 }); await page.goto('/quiz#claims=25'); await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 4; i++) { await page.locator('.choices button').first().click(); await expect(page.locator('#next-card')).toBeInViewport({ ratio: 1 }); await page.locator('#next-card').click(); }
});
