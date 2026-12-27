import { expect, test } from '@playwright/test';

test('the page for assistants: the address, the ways in, and the files it promises', async ({ page, request }) => {
  await page.goto('/for-ai');
  await expect(page.locator('#ai-url')).toHaveValue('https://humearth.org/mcp');
  await expect(page.locator('.ai-way')).toHaveCount(4);
  for (const f of ['/llms.txt', '/data/machine.json', '/data/q/one-question.json']) {
    const r = await request.get(f), t = await r.text();
    expect(r.ok(), f).toBe(true);
    expect(t.startsWith('<!doctype'), `${f} is the front page`).toBe(false);
  }
  await page.goto('/q/one-question');
  await expect(page.locator('link[type="application/json"]')).toHaveAttribute('href', '/data/q/one-question.json');
});
