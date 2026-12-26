import { expect, test } from '@playwright/test';

// /planned: one sheet for a site of a given size, to read, quote or print.

test('The sheet follows the number, and the number travels only after the #', async ({ page }) => {
  await page.goto('/planned');
  await expect(page.locator('#pl-n')).toBeEnabled();
  await expect(page.locator('#pl-title')).toHaveText('A 300 MW data centre');
  await expect(page.locator('#pl-card')).toContainText('homes');
  const sent: string[] = [];
  page.on('request', (r) => sent.push(r.url()));
  await page.getByLabel('How big is it?', { exact: true }).and(page.locator('input')).fill('800');
  await expect(page.locator('#pl-title')).toHaveText('An 800 MW data centre');
  await expect(page.locator('#pl-story')).toContainText('An 800 MW data centre');
  await expect(page).toHaveURL(/#n=800&u=MW$/);
  await page.locator('.preset', { hasText: '1 GW' }).click();
  await expect(page.locator('.preset', { hasText: '1 GW' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#pl-card')).toContainText('8.76 TWh');
  await expect(page.locator('#pl-share')).toHaveAttribute('data-share-url', 'https://humearth.org/planned#n=1&u=GW');
  await expect(page).toHaveURL(/#n=1&u=GW$/);
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});

test('A number that can’t be right gets a sentence, not a sum, and nothing to copy', async ({ page }) => {
  await page.goto('/planned');
  const num = page.locator('#pl-n');
  await expect(num).toBeEnabled();
  for (const [typed, say] of [['', 'Type a number above zero'], ['abc', 'Type a number above zero'], ['0', 'Type a number above zero'], ['0.0001', 'less than one home'], ['999999', 'every data centre in the world']] as const) {
    await num.fill(typed);
    await expect(page.locator('#pl-card')).toContainText(say);
    await expect(page.locator('#pl-take')).toBeHidden();
    await expect(num).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('main')).not.toContainText(/NaN|undefined|Infinity/);
  }
  await num.fill('2 GW'); // pasted whole
  await expect(page.locator('#pl-title')).toHaveText('A 2 GW data centre');
  await expect(page.locator('#pl-u')).toHaveValue('GW');
  await page.locator('#pl-u').selectOption('MW');
  await expect(page.locator('#pl-title')).toHaveText('A 2 MW data centre');
});

test('A shared link opens with its size, in homes where the visitor lives, and the text copies', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-GB' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  await page.goto('/planned#n=100&u=MW');
  await expect(page.locator('#pl-n')).toHaveValue('100');
  await expect(page.locator('#pl-card')).toContainText('typical homes in Great Britain for a year');
  await page.locator('#pl-copy').click();
  await expect(page.locator('#pl-done')).toHaveText('Copied, with the link.');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^A 100 MW data centre running at full power .* typical homes in Great Britain use in a year, .* It is a rough upper size, not a forecast.* Sums and sources, by Hum: https:\/\/humearth\.org\/planned#n=100&u=MW$/);
  await ctx.close();
});

test('With scripts off it reads in full for one size', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/planned');
  await expect(page.locator('#pl-title')).toHaveText('A 300 MW data centre');
  await expect(page.locator('#pl-card')).toContainText('US homes for a year');
  await expect(page.locator('.pl-ask li')).toHaveCount(8);
  await expect(page.locator('#pl-story')).toContainText('A 300 MW data centre');
  await expect(page.locator('#pl-n')).toBeHidden();
  await expect(page.locator('#pl-print')).toBeHidden();
  await ctx.close();
});

test('It fits a 320px phone, and on paper it is two pages of black text with no buttons', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/planned');
  await expect(page.locator('#pl-n')).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.planned button:visible, .nav:visible, .foot:visible, .planned input:visible')).toHaveCount(0);
  await expect(page.locator('.pl-ask li').first()).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('#pl-url')).toBeVisible();
  for (const format of ['A4', 'Letter']) {
    const pdf = (await page.pdf({ format })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)!.length, format).toBeLessThanOrEqual(2);
  }
});

test('Living near a data centre leads to it', async ({ page }) => {
  await page.goto('/near-a-data-centre');
  await page.locator('main a[href="/planned"]').click();
  await expect(page.locator('h1')).toHaveText('A data centre is planned near you');
});

test('The size stays in the address after a jump down the page, so a reload or a link keeps it', async ({ page }) => {
  await page.goto('/planned');
  await expect(page.locator('#pl-n')).toBeEnabled();
  await page.locator('#pl-n').fill('500');
  await expect(page).toHaveURL(/#n=500&u=MW$/);
  await page.locator('.jump a[href="#ask"]').click();
  await expect(page.locator('#ask')).toBeInViewport();
  await expect(page).toHaveURL(/#n=500&u=MW$/);
  await page.reload();
  await expect(page.locator('#pl-title')).toHaveText('A 500 MW data centre');
});
