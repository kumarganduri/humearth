import { expect, test } from '@playwright/test';

test('water: a headline’s number beside real data centres, by link, by search and in a story', async ({ page }) => {
  await page.goto('/convert#n=5&u=Mgal%2Fd');
  await expect(page.locator('#cv-u')).toHaveValue('Mgal/d'); await expect(page.locator('#cv-card')).toContainText('Google’s site in Council Bluffs, Iowa'); await expect(page.locator('#cv-note')).toContainText('Taken in, or used up?');
  await page.locator('#cv-n').fill('50'); await expect(page.locator('#cv-card')).toContainText('times the water of Google’s thirstiest site'); await expect(page).toHaveURL(/#n=50&u=Mgal%2Fd$/);
  await page.locator('#cv-u').selectOption('MW'); await expect(page.locator('#cv-note')).toContainText('Usually a ceiling'); await expect(page.locator('#cv-card')).toContainText('Homes');
  await page.goto('/'); await page.locator('#q').fill('5 million gallons a day'); await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/convert#n=5&u=Mgal%2Fd');
  await page.goto('/read'); await page.locator('#rd-t').fill('The data centre would use 5 million gallons of water a day, the council heard.'); await page.locator('#rd-go').click(); await expect(page.locator('.k-size')).toContainText('Council Bluffs');
});

test('CO₂: in cars, by link and in a story', async ({ page }) => {
  await page.goto('/convert#n=1&u=Mt'); await expect(page.locator('#cv-card')).toContainText('220,000 US cars, driven for a year'); await expect(page.locator('#cv-note')).toContainText('CO₂ or CO₂e?');
  await page.locator('#cv-u').selectOption('Mgal/d'); await expect(page.locator('#cv-note')).toContainText('Taken in, or used up?');
  await page.goto('/read'); await page.locator('#rd-t').fill('The AI data centre’s gas plant would emit 2.5 million tonnes of CO2 a year.'); await page.locator('#rd-go').click(); await expect(page.locator('.k-size')).toContainText('540,000 US cars');
});

test('the number box takes what a story says, unit and all', async ({ page }) => {
  await page.goto('/convert'); const n = page.locator('#cv-n'), u = page.locator('#cv-u'), card = page.locator('#cv-card');
  await n.fill('300 MW'); await expect(u).toHaveValue('MW'); await expect(card).toContainText('300 MW'); await n.fill('5 million gallons a day'); await expect(u).toHaveValue('Mgal/d'); await expect(card).toContainText('5 million gallons a day');
  await u.selectOption('Mgal/y'); await expect(n).toHaveValue('5 million'); await expect(card).toContainText('5 million gallons a year'); await n.fill('lots'); await expect(card).toContainText('Type a number above zero');
});
