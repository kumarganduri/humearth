import { expect, test, type BrowserContext, type Page } from '@playwright/test';

// /anywhere: the Hum button, pressed on made-up news pages. The code is taken from the page's own button, as a visitor
// who drags it would get it, and the pages are served by the test: no real news site is touched.

const STRICT = "default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types 'none'";
const NEWS = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Fake news</title>
<nav>Home News Sport Subscribe</nav>
<article><p>A short card about gardening.</p></article>
<article><h1>Quagga town split over data centre</h1>
<p id="one">Data centres are already <b>pushing up</b> electricity bills, one resident said.</p>
<aside>Read this too: ten best kettles</aside><p hidden>Hidden words</p>
<p id="two">The site will draw 300 MW. ChatGPT drinks a bottle of water for every email it writes, another warned.</p>
<form><input value="reader@example.com"><p>Sign up here</p></form>
<p>${'The council will vote next week, and residents want more time to read the plan. '.repeat(4)}</p></article>
<footer>Contact the newsroom</footer></html>`;

/** The button's code, as the page gives it. */
async function button(page: Page): Promise<string> {
  await page.goto('/anywhere');
  const origin = new URL(page.url()).origin;
  await expect(page.locator('#any-source')).toContainText(`READ = '${origin}/read'`); // this machine's /read, not the real site's
  return (await page.locator('#any-drag').getAttribute('href'))!;
}
async function news(page: Page, o: { csp?: string; html?: string } = {}) {
  await page.route('http://news.test/**', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', headers: o.csp ? { 'content-security-policy': o.csp } : {}, body: o.html ?? NEWS }));
  await page.goto('http://news.test/story');
}
/** Goes to the bookmark's address, as a browser does. Playwright's WebKit ignores every javascript: address, so there the same code is run directly. */
async function press(page: Page, address: string): Promise<Page> {
  const opened = page.context().waitForEvent('page');
  if (page.context().browser()!.browserType().name() === 'webkit') await page.evaluate(decodeURIComponent(address.slice('javascript:'.length)));
  else page.goto(address).catch(() => {}); // it never "arrives": the code opens another tab
  return opened;
}
function watch(context: BrowserContext): string[] {
  const all: string[] = [];
  context.on('request', (r) => all.push(`${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}`));
  return all;
}

for (const [name, csp] of [['an ordinary site', undefined], ['a site with a strict Content-Security-Policy', STRICT]] as const) {
  test(`the button on ${name}: the story opens with notes, nothing is sent, and the address is clean`, async ({ page }) => {
    const address = await button(page);
    await news(page, { csp });
    const sent = watch(page.context());
    const hum = await press(page, address);
    await expect(hum.locator('#rd-sum')).toBeFocused();
    await expect(hum.locator('#rd-sum')).toContainText('notes:');
    await expect(hum.locator('#rd-out')).toContainText('Sent here by your Hum button. It hasn’t left your browser.');
    await expect(hum.locator('.rd-p').first()).toHaveText('Quagga town split over data centre');
    await expect(hum.locator('.rd-text')).toContainText('pushing up electricity bills');
    for (const other of ['gardening', 'Subscribe', 'kettles', 'Hidden words', 'Sign up', 'reader@example.com', 'newsroom']) await expect(hum.locator('.rd-text')).not.toContainText(other);
    expect(hum.url()).toMatch(/\/read$/);
    expect(await hum.evaluate(() => [history.length, document.referrer, Object.keys(localStorage).length + Object.keys(sessionStorage).length])).toEqual([1, '', 0]);
    await hum.waitForLoadState('networkidle');
    expect(sent.length).toBeGreaterThan(0);
    for (const r of sent) {
      expect(decodeURIComponent(r)).not.toMatch(/quagga|electricity bills|#t=/i);
      expect(r).not.toContain('news.test'); // nor which site it was
    }
    expect(page.url()).toBe('http://news.test/story'); // the story stays open where it was
  });
}

test('the button reads only what is selected', async ({ page }) => {
  const address = await button(page);
  await news(page, { csp: STRICT });
  await page.evaluate(() => getSelection()!.selectAllChildren(document.getElementById('two')!));
  const hum = await press(page, address);
  await expect(hum.locator('.rd-p')).toHaveCount(1);
  await expect(hum.locator('.rd-p')).toContainText('The site will draw 300 MW');
});

test('a very long story arrives cut, and the page says so', async ({ page }) => {
  const address = await button(page);
  await news(page, { html: `<!doctype html><meta charset="utf-8"><article>${'<p>Data centres use “more” electricity every year, they said.</p>'.repeat(1500)}</article>` });
  const hum = await press(page, address);
  await expect(hum.locator('#rd-out')).toContainText('Hum read the first 40,000 characters.');
  await expect(hum.locator('.rd-p').last()).toHaveText('Data centres use “more” electricity every year, they said.');
});

test('a page with no story says so and opens nothing', async ({ page }) => {
  const address = await button(page);
  await news(page, { html: '<!doctype html><nav>Home</nav><p>Hi.</p>' });
  const said = new Promise<string>((ok) => page.once('dialog', (d) => { ok(d.message()); void d.accept(); }));
  if (page.context().browser()!.browserType().name() === 'webkit') await page.evaluate(decodeURIComponent(address.slice('javascript:'.length)));
  else page.goto(address).catch(() => {});
  expect(await said).toContain('Hum found no story on this page');
  expect(page.context().pages()).toHaveLength(1);
});

test('/read#t= treats the text as text, survives broken codes, and leaves no trace in the address', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => { errors.push(d.message()); void d.dismiss(); });
  await page.goto(`/read#t=${encodeURIComponent('<img src=x onerror=alert(1)> <script>alert(2)</script> The data centre will draw 300 MW. </p><a href="javascript:alert(3)">x</a>')}%E2%80%zz%`);
  await expect(page.locator('.rd-p')).toContainText('<img src=x onerror=alert(1)> <script>alert(2)</script>');
  await expect(page.locator('.rd-p :is(img, script, a[href^="javascript"])')).toHaveCount(0);
  await expect(page.locator('.rd-notes')).toContainText('homes');
  expect(page.url()).toMatch(/\/read$/);
  // Another story sent to the same tab replaces this one; "Read another" starts clean.
  await page.evaluate(() => { location.hash = '#t=' + encodeURIComponent('AI uses all the water in the world, he said.'); });
  await expect(page.locator('.rd-p')).toHaveText('AI uses all the water in the world, he said.');
  expect(page.url()).toMatch(/\/read$/);
  await page.locator('#rd-again').click();
  await expect(page.locator('#rd-t')).toHaveValue('');
  // Too short to be a story: the box, with what came.
  await page.goto('/');
  await page.goto('/read#t=short');
  await expect(page.locator('#rd-msg')).toHaveText('Paste a sentence or more.');
  await expect(page.locator('#rd-t')).toHaveValue('short');
  expect(page.url()).toMatch(/\/read$/);
  expect(errors).toEqual([]);
});

test('Paste and read: one tap, a refusal that says what to do, and no button where it can’t work', async ({ page }) => {
  const clipboard = (read: string) => page.addInitScript(`Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { ${read} } })`);
  await clipboard("readText: async () => 'The new data centre will draw 300 MW, the council heard.'");
  await page.goto('/read');
  await page.locator('#rd-paste').click();
  await expect(page.locator('#rd-sum')).toBeFocused();
  await expect(page.locator('.rd-p')).toContainText('The new data centre will draw 300 MW');
  await expect(page.locator('#rd-out')).not.toContainText('Hum button');
  await clipboard("readText: async () => { throw new Error('no') }");
  await page.goto('/read');
  await page.locator('#rd-paste').click();
  await expect(page.locator('#rd-msg')).toHaveText('Your browser didn’t allow it. Paste into the box instead.');
  await expect(page.locator('#rd-t')).toBeFocused();
  await clipboard('');
  await page.goto('/read');
  await expect(page.locator('#rd-paste')).toBeHidden();
});

test('/anywhere: the visitor’s own browser first, a press explains itself, and the demo does what the button does', async ({ page, browserName, isMobile }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { (window as unknown as { copied: string }).copied = t; } } }));
  await page.goto('/anywhere');
  const mine = browserName === 'webkit' ? 'iphone' : browserName;
  if (mine !== 'chromium' || !isMobile) await expect(page.locator('#any-how details').first()).toHaveAttribute('id', `how-${mine === 'chromium' ? 'chrome' : mine}`);
  await expect(page.locator('#any-how details[open]')).toHaveCount(1);
  const drag = page.locator('#any-drag');
  await drag.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#any-said')).toContainText('not here');
  await page.locator('#any-copy').click();
  await expect(page.locator('#any-said')).toContainText('Copied.');
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe(await drag.getAttribute('href'));

  const open = async () => { const p = page.context().waitForEvent('page'); await page.locator('#any-demo').press('Enter'); return p; };
  const whole = await open();
  await expect(whole.locator('.rd-p')).toHaveCount(3);
  await expect(whole.locator('.rd-notes')).not.toHaveCount(0);
  expect(whole.url()).toMatch(/\/read$/);
  await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector('#any-news p:last-child')!));
  await expect((await open()).locator('.rd-p')).toHaveCount(1);
});

test('/anywhere: when copying is refused, the code is there, selected', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('no'); } } }));
  await page.goto('/anywhere');
  await page.locator('#any-copy').click();
  await expect(page.locator('#any-code')).toBeFocused();
  expect(await page.locator('#any-code').evaluate((t: HTMLTextAreaElement) => t.selectionEnd - t.selectionStart === t.value.length)).toBe(true);
  await expect(page.locator('#any-said')).toContainText('selected');
});

test('/anywhere and /read fit a 320 px phone, and /anywhere reads with scripts off', async ({ page, browser, baseURL }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/anywhere', '/read']) {
    await page.goto(path);
    await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  const plain = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage();
  await plain.goto('/anywhere');
  await expect(plain.locator('#any-drag')).toHaveAttribute('href', /^javascript:.*humearth\.org/);
  await expect(plain.locator('#any-copy')).toBeHidden();
  await plain.locator('#how-iphone summary').click();
  await expect(plain.locator('#how-iphone ol')).toBeVisible();
  await plain.context().close();
});
