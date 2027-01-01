import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Hum in Spanish: offered to a browser set to Spanish, readable, and with a link picture of its own.
test.describe('a browser set to Spanish', () => {
  test.use({ locale: 'es-MX' });
  test('is told, in Spanish, and nobody is sent anywhere', async ({ page }) => {
    await page.goto('/'); await expect(page).toHaveURL(/\/$/); await page.getByRole('link', { name: 'Hum también está en español' }).click();
    await expect(page.locator('h1')).toContainText('electricidad o el agua de la IA'); await page.getByRole('link', { name: /Querétaro/ }).click();
    await expect(page.locator('.short')).toContainText('una red eléctrica vieja'); await page.getByText(/^Fuentes \(/).click(); await expect(page.locator('.sources .checked').first()).toContainText('Cita comprobada');
  });
});
test('an English browser sees no Spanish on the front page, and can find it on the answer', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('.fd-lang')).toHaveCount(0);
  await page.goto('/q/chile'); await page.getByRole('link', { name: 'Léelo en español' }).click(); await expect(page).toHaveURL(/\/es\/q\/chile$/);
});
for (const path of ['/es', '/es/cerca', '/es/q/bottle-of-water', '/es/q/spain']) test(`${path}: accessible, no wider than a small phone, and its picture exists`, async ({ page, request }) => {
  await page.setViewportSize({ width: 320, height: 640 }); await page.goto(path);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const bad = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'); expect(bad.map((v) => v.id)).toEqual([]);
  const img = await page.locator('meta[property="og:image"]').getAttribute('content'); expect((await request.get(new URL(img!).pathname)).status()).toBe(200);
});

test('the Share button answers in Spanish', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium'); await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.goto('/es/q/chile'); await page.getByRole('button', { name: 'Compartir' }).click(); await expect(page.locator('.share-done')).toHaveText('Copiado. Pégalo donde quieras.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('https://humearth.org/es/q/chile');
});

test('a search in Spanish finds the Spanish answer', async ({ page }) => {
  await page.goto('/'); await page.locator('#q').fill('botella de agua'); const first = page.locator('a[href="/es/q/bottle-of-water"]').first(); await expect(first).toBeVisible(); await expect(first).toHaveAttribute('lang', 'es');
});
for (const path of ['/es/cerca', '/q/ireland', '/claims']) test(`${path} prints dark on white`, async ({ page }) => {
  await page.emulateMedia({ media: 'print' }); await page.goto(path);
  expect(await page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector('h1')!).color, getComputedStyle(document.querySelector('main p')!).color])).toEqual(['rgb(255, 255, 255)', 'rgb(0, 0, 0)', 'rgb(0, 0, 0)']);
});
