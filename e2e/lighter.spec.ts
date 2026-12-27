import { expect, test } from '@playwright/test';

test('Use AI with less energy: tips in order, and text that copies', async ({ page, context, browserName }) => {
  await page.goto('/lighter');
  await expect(page.locator('h1')).toHaveText('Use AI with less energy');
  await expect(page.locator('.lt-tips').first().locator('h3').first()).toHaveText('Skip AI videos you don’t need');
  await expect(page.locator('.lt-tips').nth(1).locator('h3').first()).toHaveText('Start a new session for each new task');
  if (browserName !== 'chromium') return;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('[data-copy="lt-code"]').click();
  await expect(page.locator('#lt-code ~ p [role=status]')).toHaveText('Copied. Paste it into your settings or file.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^## Use less compute\n- Read only the files you need\./);
});

test('with scripts off the tips and the text to paste are all there', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/lighter');
  await expect(page.locator('.lt-tips li')).toHaveCount(9);
  await expect(page.locator('#lt-chat')).toHaveValue(/^Answer briefly and directly\./);
});
