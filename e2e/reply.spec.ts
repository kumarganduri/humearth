import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// "Reply to someone who said this", on every claim's page: a tone, a message to edit, Copy and Share.

const box = (page: Page) => page.getByLabel('Your message.');
// The page glides down to #reply. On a slow machine a click could land while it was still moving (CI, 1 January 2027).
const open = async (page: Page, slug = 'flight') => { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto(`/q/${slug}#reply`); await expect(box(page)).toHaveValue(/^I /); };

test('A link opens the page at the reply, and the message follows the tone', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { name: 'Reply to someone who said this' })).toBeInViewport();
  await expect(box(page)).toBeInViewport();
  await expect(box(page)).toHaveValue(/ordinary chatting\. One passenger’s share[\s\S]* https:\/\/humearth\.org\/q\/flight$/);
  const sent: string[] = [];
  page.on('request', (r) => sent.push(r.url()));
  await page.getByLabel('With the numbers').check();
  await expect(box(page)).toHaveValue(/246 kg of CO₂e/);
  // The whole message shows: no scrollbar inside the box.
  expect(await box(page).evaluate((t) => t.scrollHeight - t.clientHeight)).toBeLessThanOrEqual(0);
  await page.getByLabel('Just asking').check();
  await expect(box(page)).toHaveValue(/^Do you mean everyday chatting, or heavy use\?/);
  await expect(page.locator('#rp-say')).toHaveText('The message has changed.');
  expect(sent.filter((u) => !/\/fonts\//.test(u))).toEqual([]);
  expect(page.url()).toMatch(/\/q\/flight#reply$/);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)).toBe(0);
});

test('An edited message is never overwritten without asking', async ({ page }) => {
  await open(page);
  await box(page).fill('My own words.');
  await page.getByLabel('With the numbers').check();
  await expect(box(page)).toHaveValue('My own words.');
  await page.getByRole('button', { name: 'Keep my message' }).click();
  await expect(page.locator('#rp-ask')).toBeHidden();
  await expect(box(page)).toBeFocused();
  await expect(page.getByLabel('Short and friendly')).toBeChecked(); // the tone goes back with the words
  await page.getByLabel('With the numbers').check();
  await page.getByRole('button', { name: 'Replace it' }).click();
  await expect(box(page)).toHaveValue(/246 kg/);
  await page.getByLabel('Just asking').check(); // and now it follows again
  await expect(box(page)).toHaveValue(/^Do you mean/);
});

test('Copy gives the message as it stands; without a clipboard it is selected instead', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { copied: string; refuse?: boolean };
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { if (w.refuse) return Promise.reject(new Error('no')); w.copied = t; return Promise.resolve(); } } });
    Object.defineProperty(navigator, 'share', { value: undefined });
  });
  await open(page);
  await expect(page.locator('#rp-share')).toBeHidden(); // no share sheet, no button
  await box(page).fill('Hi! Have a look: https://humearth.org/q/flight');
  await page.locator('#rp-copy').click();
  await expect(page.locator('#rp-done')).toHaveText('Copied. Paste it in your chat.');
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toBe('Hi! Have a look: https://humearth.org/q/flight');
  await page.evaluate(() => { (window as unknown as { refuse: boolean }).refuse = true; });
  await page.locator('#rp-copy').click();
  await expect(page.locator('#rp-done')).toContainText('Selected.');
  expect(await box(page).evaluate((t: HTMLTextAreaElement) => t.selectionEnd - t.selectionStart)).toBe(46);
});

test('Share opens the share sheet with the message, its link inside it once', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: (d: ShareData) => { (window as unknown as { shared: ShareData }).shared = d; return Promise.resolve(); } }));
  await open(page);
  await page.locator('#rp-share').click();
  await expect(page.locator('#rp-done')).toHaveText('Shared.');
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
  expect(Object.keys(shared)).toEqual(['text']);
  expect(shared.text!.split('https://')).toHaveLength(2);
});

test('It works from the keyboard', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari’s Tab skips buttons unless its setting is on');
  await open(page);
  await page.getByLabel('Short and friendly').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByLabel('With the numbers')).toBeChecked();
  await expect(box(page)).toHaveValue(/246 kg/);
  await page.keyboard.press('Tab');
  await expect(box(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#rp-copy')).toBeFocused();
});

test('The claims list, a stamped card and a note on a story all lead to the reply', async ({ page }) => {
  await page.goto('/claims');
  await page.getByRole('link', { name: /^Reply to someone who said “One ChatGPT question uses more/ }).click();
  await expect(page).toHaveURL(/\/q\/netflix#reply$/);
  await expect(box(page)).toBeInViewport();

  await page.goto('/');
  const card = page.locator('.fd-claim[data-slug="bottle-of-water"]');
  await expect(card.getByRole('link', { name: /^Reply/ })).toBeHidden(); // after the verdict, not before
  await card.locator('.tap').click();
  await card.getByRole('link', { name: /^Reply/ }).click();
  await expect(page).toHaveURL(/\/q\/bottle-of-water#reply$/);

  await page.goto('/read');
  await page.locator('#rd-ex').click();
  await page.locator('.rd-note').getByRole('link', { name: /^Reply to someone who said this, note/ }).first().click();
  await expect(page).toHaveURL(/\/q\/[a-z-]+#reply$/);
  await expect(box(page)).toBeInViewport();
});

test('No serious accessibility problems, big enough to tap, nothing wider than a small phone, and not on paper', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, 'google-search');
  await box(page).fill('Mine.');
  await page.getByLabel('Just asking').check();
  await expect(page.locator('#rp-ask')).toBeVisible();
  const small = await page.$$eval('.reply :is(button, label:not([for]), textarea)', (els) => els.map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && (b.height < 44 || b.right > innerWidth)).length);
  expect(small).toBe(0);
  const bad = (await new AxeBuilder({ page }).include('.reply').analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => v.id)).toEqual([]);
  for (const path of ['/q/google-search', '/claims', '/']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.goto('/claims');
  const links = await page.$$eval('.row-reply', (els) => els.map((e) => e.getBoundingClientRect().height));
  expect(links.length).toBeGreaterThan(20);
  expect(Math.min(...links)).toBeGreaterThanOrEqual(44);
  await page.goto('/q/google-search');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.reply')).toBeHidden();
});

test.describe('with scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('the short message is there to read, and the box is not', async ({ page }) => {
    await page.goto('/q/flight#reply');
    await expect(page.locator('.rp-plain')).toContainText('I looked this up. You’re right about a year of heavy AI coding');
    await expect(page.locator('#rp-text')).toBeHidden();
  });
});
