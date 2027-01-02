import { expect, test } from '@playwright/test';

test('the map, the list and a link all open a state’s card, and nothing is sent', async ({ page }) => {
  await page.goto('/states');
  await expect(page.locator('.st-t')).toHaveCount(50);
  await expect(page.locator('#st-card')).toBeHidden();
  const sent: string[] = []; page.on('request', (r) => sent.push(r.url()));
  await page.locator('.st-t[data-st="IA"]').click();
  await expect(page.locator('#st-name')).toHaveText('Iowa'); await expect(page.locator('#st-name')).toBeFocused();
  await expect(page.locator('#st-card')).toContainText('about 14%'); await expect(page).toHaveURL(/#iowa$/);
  await page.focus('#st-pick'); await page.selectOption('#st-pick', 'IN');
  await expect(page.locator('#st-name')).toHaveText('Indiana'); await expect(page.locator('#st-card')).toContainText('under 1%'); await expect(page.locator('#st-pick')).toBeFocused();
  await expect(page.locator('#st-say')).toContainText('Indiana: data centres used under 1%');
  await expect(page.locator('.st-t[aria-current]')).toHaveCount(1);
  expect(sent.filter((u) => !u.includes('/fonts/'))).toEqual([]); // the card's figures may be the first to need a font
});
test('a shared link opens on its state, and a bad one just opens the page', async ({ page }) => {
  for (const hash of ['north-dakota', 'ND', 'q=north%20dakota']) {
    await page.goto('about:blank'); await page.goto(`/states#${hash}`);
    await expect(page.locator('#st-name')).toHaveText('North Dakota'); await expect(page.locator('#st-name')).toBeFocused(); await expect(page.locator('#st-name')).toBeInViewport();
  }
  await page.goto('/states#%E0%A4%A'); await expect(page.locator('h1')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test('a state somebody searches for on the front page opens on the map, and so does one in the place list', async ({ page }) => {
  await page.goto('/'); await page.fill('#q', 'data centers in nebraska');
  const hit = page.locator('#picks a[href^="/states"]'); await expect(hit).toBeVisible(); await hit.click();
  await expect(page.locator('#st-name')).toHaveText('Nebraska');
  await page.goto('/place'); await page.fill('#pf', 'Nevada');
  await page.locator('#pf-note a[href="/states#nevada"]').click(); await expect(page.locator('#st-name')).toHaveText('Nevada');
});
test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the squares lead to the table', async ({ page }) => { await page.goto('/states'); await expect(page.locator('#row-iowa')).toContainText('about 14%'); await expect(page.locator('.st-t[data-st="IA"]')).toHaveAttribute('href', '#row-iowa'); await expect(page.locator('#st-pick')).toBeHidden(); });
});
