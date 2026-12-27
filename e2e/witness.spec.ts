import { expect, test } from '@playwright/test';

test('the record: the words are in it, a changed letter is not, and putting it back is', async ({ page }) => {
  await page.goto('/witness');
  const box = page.locator('#wi-words'), out = page.locator('#wi-out'), theirs = await box.inputValue();
  expect(theirs.length).toBeGreaterThan(20);
  await page.getByRole('button', { name: 'Check these words' }).click();
  await expect(out).toContainText('In the record.');
  await expect(out).toContainText(/Your browser followed \d+ steps/);
  await box.fill(theirs.replace(/[a-z](?=[^a-z]*$)/, 'x'));
  await expect(out).toContainText('Not in the record.');
  await expect(out.locator('.off').first()).toBeVisible();
  await page.getByRole('button', { name: 'Put the words back' }).click();
  await expect(out).toContainText('In the record.');
  expect(await box.inputValue()).toBe(theirs);
  // Spaces and curly quotes are not cheating.
  await box.fill(`  ${theirs.replace(/ /g, '  ')}`);
  await expect(out).toContainText('In the record.');
});

test('another source can be found and checked, and nothing typed leaves the page', async ({ page }) => {
  await page.goto('/witness');
  const asked: string[] = [];
  page.on('request', (r) => asked.push(new URL(r.url()).pathname + new URL(r.url()).search));
  await page.locator('#wi-find').fill('ireland electricity');
  const first = page.locator('#wi-hits button').first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page.locator('#wi-hits')).toBeHidden();
  await page.getByRole('button', { name: 'Check these words' }).click();
  await expect(page.locator('#wi-out')).toContainText('In the record.');
  await page.locator('#wi-find').fill('zxqv');
  await expect(page.locator('#wi-hits')).toContainText('No source with those words.');
  expect(asked.filter((p) => p !== '/data/witness.json')).toEqual([]);
  expect(page.url()).toMatch(/\/witness$/);
});

test('a record that was rewritten is caught by the visitor’s own browser', async ({ page }) => {
  await page.route('**/data/witness.json', async (route) => {
    const r = await route.fetch(), f = await r.json();
    const i = Number(await page.locator('#wi-words').getAttribute('data-line'));
    f.lines[i].last = '2020-01-01'; // "it has been there for years"
    await route.fulfill({ response: r, json: f });
  });
  await page.goto('/witness');
  await page.getByRole('button', { name: 'Check these words' }).click();
  await expect(page.locator('#wi-out')).toContainText('The record itself doesn’t add up.');
});
