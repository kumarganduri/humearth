import { expect, test } from '@playwright/test';

// /guess: drag or slide, lock a guess in, see the real size; three times, then how far off you were.

const set = (page: import('@playwright/test').Page, v: number) => page.locator('#g-size').evaluate((s, n) => { (s as HTMLInputElement).value = String(n); s.dispatchEvent(new Event('input')); }, v);
const r = (page: import('@playwright/test').Page, id: string) => page.locator(id).evaluate((c) => Number(c.getAttribute('r')));

test('Three guesses: the real circle is hidden until you lock yours in, then the score', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined })); // no share sheet: the picture downloads
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('a.go[href="/guess"]').click();
  await expect(page.locator('#g-ask')).toHaveText('How much electricity does one ChatGPT question use?');
  await expect(page.locator('#g-lock')).toBeDisabled(); // nothing to lock in yet
  await set(page, 380);
  await expect(page.locator('#g-now')).toHaveText(/phone charges$/);
  expect(await r(page, '#g-truth')).toBe(0);
  await page.locator('#g-lock').click();
  await expect(page.locator('#g-title')).toBeFocused();
  await expect(page.locator('#g-title')).toHaveText('About 2% of a phone charge.');
  await expect(page.locator('.g-said')).toContainText('times too big');
  expect(await r(page, '#g-truth')).toBeLessThan(await r(page, '#g-mine'));
  await page.locator('#g-next').click();
  await expect(page.locator('#g-ask')).toBeFocused();
  await set(page, 260);
  await page.locator('#g-lock').click();
  await expect(page.locator('#g-title')).toHaveText('About as much as France.');
  expect(await r(page, '#g-truth')).toBeGreaterThan(await r(page, '#g-mine'));
  await page.locator('#g-next').click();
  await set(page, 200);
  await page.locator('#g-lock').click();
  await page.locator('#g-next').click();
  await expect(page.locator('#g-done')).toHaveText('You blamed yourself too much, and the whole too little.');
  await expect(page.locator('.g-score li')).toHaveCount(3);
  await expect(page.locator('#g-end .dot-line')).toContainText('a circle 38 km (24 miles) across');
  await expect(page.locator('#g-end .share')).toHaveAttribute('data-share-url', /^https:\/\/humearth\.org\/guess#vs=\d+\.\d+\.\d+$/);
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#g-save').click()]);
  expect(file.suggestedFilename()).toBe('hum-three-guesses.png');
  await page.locator('#g-again').click();
  await expect(page.locator('#g-at')).toHaveText('1 of 3');
  await expect(page.locator('#g-lock')).toBeDisabled();
});

test('a friend’s link: their guesses wait at the end, next to yours', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/guess#vs=390.260.200');
  await expect(page.locator('#g-friend')).toBeVisible();
  for (const v of [200, 300, 400]) { await set(page, v); await page.locator('#g-lock').click(); await page.locator('#g-next').click(); }
  await expect(page.locator('.g-score .f')).toHaveCount(3);
  await expect(page.locator('.g-score .f').first()).toContainText('Your friend: ');
});

test('the light can be dragged, and the keyboard moves it too', async ({ page }) => {
  await page.goto('/guess');
  const b = (await page.locator('#g-stage').boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2, before = await r(page, '#g-mine');
  await page.mouse.move(x + 15, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 5 }); await page.mouse.up();
  await expect(page.locator('#g-lock')).toBeEnabled();
  expect(await r(page, '#g-mine')).toBeGreaterThan(before);
  const said = await page.locator('#g-size').getAttribute('aria-valuetext');
  await page.locator('#g-size').focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('ArrowLeft');
  expect(await page.locator('#g-size').getAttribute('aria-valuetext')).not.toBe(said);
});

for (const [w, h] of [[320, 568], [375, 667], [390, 844], [1280, 720]] as const) {
  test(`at ${w}x${h} the question, the light and the button fit one screen`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/guess');
    const b = (await page.locator('#g-lock').boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(h);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const px = await page.locator('#g-labels text').first().evaluate((t) => t.getBoundingClientRect().height);
    expect(px).toBeGreaterThan(11);
  });
}

test('on a phone, the score picture goes to the share sheet, so it can go straight into a chat', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q === '(pointer: coarse)' ? ({ matches: true } as MediaQueryList) : real(q));
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async (d: ShareData) => { seen.push(`${d.files![0]!.name} ${d.files![0]!.type}`); } });
  });
  await page.goto('/guess');
  for (const step of [300, 300, 200]) {
    await set(page, step);
    await page.locator('#g-lock').click();
    await page.locator('#g-next').click();
  }
  await page.locator('#g-save').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(['hum-three-guesses.png image/png']);
  await ctx.close();
});

test('a second finger on the stage doesn’t throw the light', async ({ page }) => {
  await page.goto('/guess');
  const stage = page.locator('#g-stage');
  const at = (type: string, pointerId: number, x: number) => stage.evaluate((s, [t, id, dx]) => {
    s.setPointerCapture = () => {}; // made-up fingers can't be captured
    const b = s.getBoundingClientRect();
    s.dispatchEvent(new PointerEvent(t as string, { pointerId: id as number, clientX: b.left + b.width / 2 + (dx as number) * b.width, clientY: b.top + b.width / 2, bubbles: true }));
  }, [type, pointerId, x] as const);
  await at('pointerdown', 11, 0.1);
  await at('pointermove', 11, 0.15);
  const mine = await page.locator('#g-now').textContent();
  await at('pointerdown', 12, 0.45);
  await at('pointermove', 11, 0.15);
  await expect(page.locator('#g-now')).toHaveText(mine!);
  await at('pointerup', 12, 0.45);
  await at('pointermove', 11, 0.2);
  await expect(page.locator('#g-now')).not.toHaveText(mine!);
});

test('a friend’s link opened over a game that is already open counts too', async ({ page }) => {
  await page.goto('/guess');
  await expect(page.locator('#g-size')).toBeVisible();
  await page.goto('/guess#vs=390.260.200');
  await expect(page.locator('#g-friend')).toBeVisible();
});
