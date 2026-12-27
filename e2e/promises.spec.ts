import { expect, test } from '@playwright/test';

test('the docket: what is next, what happened, and the words behind it', async ({ page }) => {
  await page.goto('/promises');
  const cards = page.locator('.pr');
  expect(await cards.count()).toBeGreaterThan(20);
  await expect(page.locator('[data-due]').first()).toHaveText(/^\((in |today|tomorrow|the day)/);
  // Every card shows a quote, with where it was read.
  for (const c of (await cards.all()).slice(0, 5)) {
    await c.locator('summary').click();
    await expect(c.locator('blockquote a').first()).toBeVisible();
  }
  await expect(page.locator('main')).not.toContainText(/%\s*(of promises )?(were )?kept/i);
});

test('the calendar is a real one', async ({ page, request }) => {
  const r = await request.get('/promises.ics'), t = await r.text();
  expect(t.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  expect(t.split('BEGIN:VEVENT').length).toBeGreaterThan(10);
  await page.goto('/promises');
  const first = /URL:(https:\/\/humearth\.org)(\/promises#[a-z0-9-]+)/.exec(t.replaceAll('\r\n ', ''))!;
  await expect(page.locator(first[2]!.replace('/promises', ''))).toBeVisible();
});
