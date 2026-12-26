import { expect, test } from '@playwright/test';

// /your-ai-year: prebuilt with an average user's year; the sliders redraw it; a shared link opens the same year.

test('Your year of AI: an average user’s year first, then it follows the sliders', async ({ page }) => {
  await page.goto('/your-ai-year');
  await expect(page.locator('h1')).toHaveText('Your year of AI');
  await expect(page.locator('.y-line')).toHaveCount(3);
  const before = await page.locator('.y-line').first().locator('.mid').textContent();
  await expect(page.locator('#u-questionsPerDay')).toBeEnabled();
  await page.locator('#u-videosPerWeek').fill('5');
  await expect(page.locator('#v-videosPerWeek')).toHaveText('5');
  await expect(page.locator('#y-say')).toContainText('Your videos are most of it.');
  expect(await page.locator('.y-line').first().locator('.mid').textContent()).not.toBe(before);
  await expect(page.locator('.preset[aria-pressed="true"]')).toHaveCount(0);
  await page.locator('.preset').nth(1).click();
  await expect(page.locator('#v-questionsPerDay')).toHaveText('50');
  await expect(page.locator('.y-who')).toContainText('50 questions a day');
  await expect(page.locator('#y-share')).toHaveAttribute('data-share-url', 'https://humearth.org/your-ai-year#q=50&p=0&v=0');
  // Every figure is a range with an everyday comparison.
  for (const line of await page.locator('.y-line').all()) {
    await expect(line.locator('.rng')).toContainText('from');
    await expect(line.locator('.cmp')).not.toBeEmpty();
  }
});

test('a shared link opens the same year, and nothing is requested while the sliders move', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => { if (!/\.(js|css|woff2|svg|png|json|webmanifest)$/.test(new URL(r.url()).pathname) && new URL(r.url()).pathname !== '/your-ai-year') calls.push(r.url()); });
  await page.goto('/your-ai-year#q=12&p=3&v=1');
  await expect(page.locator('#v-questionsPerDay')).toHaveText('12');
  await expect(page.locator('.y-who')).toContainText('12 questions a day, 3 pictures and 1 short video a week');
  await page.locator('#u-picturesPerWeek').fill('20');
  await expect(page.locator('#v-picturesPerWeek')).toHaveText('20');
  expect(calls.filter((u) => !u.includes('cloudflareinsights'))).toEqual([]);
});

test.describe('a visitor in Great Britain', () => {
  test.use({ locale: 'en-GB' });
  test('the year is compared with a typical home in Great Britain', async ({ page }) => {
    await page.goto('/your-ai-year');
    await expect(page.locator('.y-line').first().locator('.cmp')).toContainText('a typical home in Great Britain');
    await expect(page.locator('#y-home-src')).toContainText('Ofgem');
  });
});

test.describe('with scripts off', () => {
  test.use({ javaScriptEnabled: false });
  test('the page reads in full with an average user’s year', async ({ page }) => {
    await page.goto('/your-ai-year');
    await expect(page.locator('.y-line')).toHaveCount(3);
    await expect(page.locator('.y-who')).toContainText('questions a day');
    await expect(page.locator('noscript').first()).toBeAttached();
  });
});

test('coming back to the page: the result matches the sliders the browser put back', async ({ page }) => {
  await page.goto('/your-ai-year');
  await expect(page.locator('#u-questionsPerDay')).toBeEnabled();
  await page.locator('#u-questionsPerDay').fill('90');
  await expect(page.locator('.y-who')).toContainText('90 questions a day');
  await page.goto('/about');
  await page.goBack();
  await expect(page.locator('#u-questionsPerDay')).toBeEnabled();
  await page.waitForTimeout(300);
  const n = await page.locator('#u-questionsPerDay').inputValue(); // the browser decides whether it keeps them
  await expect(page.locator('#v-questionsPerDay')).toHaveText(n);
  await expect(page.locator('.y-who')).toContainText(`${n} questions a day`);
});

test('the front door and answers about you link to it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#take a[href="/your-ai-year"]')).toBeAttached();
  await page.fill('#q', 'footprint calculator');
  await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/your-ai-year');
});

test('what would change it most: switch changes on, and the year next to one burger', async ({ page }) => {
  await page.goto('/your-ai-year#q=20&p=4&v=2');
  const first = page.locator('.chg').first();
  await expect(first).toContainText('Skip your 2 short AI videos a week');
  await expect(page.locator('#y-after')).toHaveText('Switch one on to see what it changes.');
  await first.focus();
  await page.keyboard.press('Space');
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await expect(first).toBeFocused(); // the keyboard keeps its place
  await expect(page.locator('#y-after')).toHaveText(/^Your year would be [\d.]+ kWh instead of [\d.]+ kWh: \d+% less\.$/);
  await expect(page.locator('.chg-scale')).toContainText('The beef in one burger makes about 6.8 kg of CO₂e');
  // It stays on while the sliders move, and goes when there is nothing left to skip.
  await page.locator('#u-questionsPerDay').fill('5');
  await expect(page.locator('.chg[data-change="videos"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#u-videosPerWeek').fill('0');
  await expect(page.locator('.chg[data-change="videos"]')).toHaveCount(0);
});
