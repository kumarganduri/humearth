import { expect, test, type Page } from '@playwright/test';
import { PLACES } from '../src/answers/places';

// /place: find a country, a state or a county, and everything Hum has on it on one page. Nothing typed leaves the page.

const box = (page: Page) => page.getByLabel('Find your place');
const rows = (page: Page) => page.locator('#pf-list li:visible');

test('The filter narrows the list, leads to a page, and sends nothing', async ({ page }) => {
  await page.goto('/place');
  await expect(rows(page)).toHaveCount(PLACES.length);
  const sent: string[] = [];
  page.on('request', (r) => sent.push(r.url()));
  await box(page).fill('maryland');
  await expect(rows(page)).toHaveCount(1);
  await expect(page.locator('#pf-list h2:visible')).toHaveText(['Inside the United States']);
  await expect(page.locator('#pf-note')).toBeHidden();
  await expect(page.locator('#pf-say')).toHaveText('One place: Maryland, New Jersey and nearby states.');
  expect(sent).toEqual([]);
  expect(page.url()).toMatch(/\/place$/);
  await rows(page).locator('a').click();
  await expect(page.locator('h1')).toHaveText('Data centres in Maryland, New Jersey and nearby states');
});

test('A country Hum has no answer for: it says so, sets it next to the world’s data centres, and offers to ask', async ({ page }) => {
  await page.goto('/place');
  await box(page).fill('Italy');
  await expect(rows(page)).toHaveCount(0);
  const note = page.locator('#pf-note');
  await expect(note).toContainText('Hum has no answer about Italy yet.');
  await expect(note).toContainText(/about 1\.6 times as much as Italy uses for everything: 485 TWh, next to 312 TWh \(2025\)/);
  await expect(note.getByRole('link', { name: 'ask on GitHub' })).toHaveAttribute('href', /github\.com\/.+\/issues\/new$/);
  await note.getByRole('link', { name: 'Ask Hum to add Italy' }).click();
  await expect(page.locator('#ask')).toBeVisible();
  await expect(page.locator('#ask-text')).toContainText('data centres in Italy');
});

test('A place inside a bigger one, a country with one state covered, and a word that is nowhere', async ({ page }) => {
  await page.goto('/place');
  const note = page.locator('#pf-note');
  await box(page).fill('Kenya');
  await expect(note).toContainText('Hum has no answer about Kenya alone yet. The closest is below.');
  await expect(rows(page)).toHaveText([/^Nigeria and the rest of Africa/]);
  await box(page).fill('Mexico');
  await expect(note).toContainText('Hum has no answer about all of Mexico yet, only the place below.');
  await expect(rows(page)).toHaveText([/^Querétaro, Mexico/]);
  await box(page).fill('<b>Norway</b>');
  await expect(note).toContainText('Hum has nothing on “<b>Norway</b>” yet.');
  await expect(note.locator('b')).toHaveCount(0);
  await box(page).fill('');
  await expect(note).toBeHidden();
  await expect(rows(page)).toHaveCount(PLACES.length);
});

test('The visitor’s own country comes first, and the list doesn’t move when it does', async ({ browser }) => {
  for (const [locale, name] of [['en-IE', 'Ireland'], ['en-IN', 'India'], ['de-DE', 'Germany']] as const) {
    const ctx = await browser.newContext({ locale });
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      Object.assign(window, { moved: 0 });
      new PerformanceObserver((l) => { for (const e of l.getEntries()) (window as unknown as { moved: number }).moved += (e as unknown as { value: number }).value; }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/place');
    await expect(page.locator('#pf-own a')).toContainText(name);
    expect(await page.evaluate(() => (window as unknown as { moved: number }).moved)).toBeLessThan(0.05);
    await ctx.close();
  }
  const ctx = await browser.newContext({ locale: 'it-IT' });
  const page = await ctx.newPage();
  await page.goto('/place');
  await expect(page.locator('#pf-own')).toContainText('Type a place, or choose one below.');
  await ctx.close();
});

test('A place’s page has its share, its sources, what is missing, and leads to a letter about that place', async ({ page }) => {
  await page.goto('/place/ireland');
  await expect(page.locator('h1')).toHaveText('Data centres in Ireland');
  await expect(page.locator('.pc-fig li').first()).toContainText('23%');
  await expect(page.locator('main a[href^="https://"]').first()).toBeVisible();
  await expect(page.locator('main')).toContainText('Hum has nothing on these in Ireland: water');
  await page.getByRole('link', { name: /Write to the people who decide/ }).click();
  await expect(page).toHaveURL(/\/letter#place=Ireland$/);
  await expect(page.getByLabel('Place, such as')).toHaveValue('Ireland');
  await expect(page.locator('#lt-text')).toHaveValue(/planned in Ireland\.[\s\S]*\/q\/ireland\n[\s\S]*\/q\/ireland-bills/);
  await expect(page.locator('.lt-topics:visible input:checked')).toHaveCount(2);
});

test('A letter link that isn’t a place is ignored, and one opened over an edited letter asks first', async ({ page }) => {
  await page.goto('/letter#place=%3Cb%3Ex%3C%2Fb%3E');
  await expect(page.locator('#lt-text')).toBeEnabled();
  await expect(page.getByLabel('Place, such as')).toHaveValue('');
  await page.locator('#lt-text').fill('My own words.');
  await page.evaluate(() => { location.hash = '#place=India'; });
  await expect(page.getByLabel('Place, such as')).toHaveValue('India');
  await expect(page.locator('#lt-text')).toHaveValue('My own words.');
  await expect(page.locator('#lt-ask')).toBeVisible();
});

test('Tell Hum what’s missing opens the question box with the place in it', async ({ page }) => {
  await page.goto('/place/india');
  await page.getByRole('link', { name: /Tell Hum what’s missing/ }).click();
  await expect(page.locator('#q')).toHaveValue(/Something is missing on India/);
  await expect(page.locator('#ask')).toBeVisible();
});

test('An answer and the neighbours’ page lead to the place', async ({ page }) => {
  for (const [from, to] of [['/q/texas', '/place/texas'], ['/near-a-data-centre', '/place/singapore']]) {
    await page.goto(from!);
    await page.locator(`main a[href="${to}"]`).click();
    await expect(page.locator('h1')).toContainText('Data centres in');
  }
});

test('With scripts off both read whole, with no dead controls', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/place');
  await expect(rows(page)).toHaveCount(PLACES.length);
  await expect(page.locator('main :is(input, button):visible')).toHaveCount(0);
  await page.goto('/place/texas');
  await expect(page.locator('.pc-fig')).toBeVisible();
  await expect(page.locator('main')).toContainText('Senate Bill 6');
  await ctx.close();
});

test('They fit a 320px phone, with big text too, and the filter works from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const path of ['/place', '/place/uae', '/place/pjm', '/place/loudoun-county']) {
    await page.goto(path);
    for (const size of ['100%', '200%']) {
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${size}`).toBeLessThanOrEqual(0);
    }
  }
  await page.goto('/place');
  await box(page).focus();
  await page.keyboard.type('germ');
  await page.keyboard.press('Tab');
  await expect(rows(page).locator('a')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('h1')).toHaveText('Data centres in Germany');
});
