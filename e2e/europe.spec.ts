import { expect, test } from '@playwright/test';

test('the map, the list and a link all open a country’s card, and nothing is sent', async ({ page }) => {
  await page.goto('/europe');
  await expect(page.locator('#eu-card')).toBeHidden();
  const sent: string[] = []; page.on('request', (r) => sent.push(r.url()));
  await page.locator('.st-t[data-eu="IE"]').click();
  await expect(page.locator('#eu-name')).toHaveText('Ireland'); await expect(page.locator('#eu-name')).toBeFocused(); await expect(page.locator('#eu-card')).toContainText('21%'); await expect(page).toHaveURL(/#ireland$/);
  await page.focus('#eu-pick'); await page.selectOption('#eu-pick', 'IT');
  await expect(page.locator('#eu-card')).toContainText('it is confidential'); await expect(page.locator('#eu-pick')).toBeFocused(); await expect(page.locator('#eu-say')).toContainText('it is confidential');
  await expect(page.locator('.st-t[aria-current]')).toHaveCount(1);
  expect(sent.filter((u) => !u.includes('/fonts/'))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
test('links open on their country, from an address, a search and the place list', async ({ page }) => {
  for (const hash of ['north-macedonia', 'MK', 'q=north%20macedonia']) { await page.goto('about:blank'); await page.goto(`/europe#${hash}`); await expect(page.locator('#eu-name')).toHaveText('North Macedonia'); await expect(page.locator('#eu-name')).toBeInViewport(); }
  await page.goto('/'); await page.fill('#q', 'portugal data centres'); await page.locator('#picks a[href^="/europe"]').click(); await expect(page.locator('#eu-name')).toHaveText('Portugal');
  await page.goto('/place'); await page.fill('#pf', 'Austria'); await page.locator('#pf-note a[href="/europe#austria"]').click(); await expect(page.locator('#eu-name')).toHaveText('Austria');
});
test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the squares lead to the table', async ({ page }) => { await page.goto('/europe'); await expect(page.locator('#row-ireland')).toContainText('21%'); await expect(page.locator('#row-italy')).toContainText('confidential'); await expect(page.locator('.st-t[data-eu="IT"]')).toHaveAttribute('href', '#row-italy'); await expect(page.locator('#eu-pick')).toBeHidden(); });
});
