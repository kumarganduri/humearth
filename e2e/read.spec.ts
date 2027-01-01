import { expect, test } from '@playwright/test';

// /read: paste a story, get Hum's notes beside it, and nothing leaves the browser.

test('Read it with Hum: the example, a note, back again, and another story', async ({ page }) => {
  await page.goto('/read');
  await page.locator('#rd-go').click();
  await expect(page.locator('#rd-msg')).toHaveText('Paste a sentence or more.');
  await page.locator('#rd-ex').click();
  await expect(page.locator('#rd-sum')).toBeFocused();
  await expect(page.locator('#rd-sum')).toContainText('10 notes');
  await page.locator('a.rd-n', { hasText: '5' }).first().click();
  await expect(page.locator('#n5')).toHaveClass(/rd-now/);
  await expect(page.locator('#n5')).toContainText('PARTLY');
  await page.locator('#n5 .rd-back').click();
  await expect(page.locator('#r5')).toBeFocused();
  await page.locator('#rd-again').click();
  await expect(page.locator('#rd-t')).toBeFocused();
  await page.locator('#rd-t').fill('The new data centre in Virginia will draw 300 MW. <b>Bold</b> claims say it means blackouts.');
  await page.locator('#rd-go').click();
  await expect(page.locator('.rd-p')).toContainText('<b>Bold</b>');
  await expect(page.locator('.rd-notes')).toContainText('PARTLY');
  await expect(page.locator('.rows a[href="/q/virginia"]')).toBeVisible();
});

test('the pasted story never leaves the page', async ({ page }) => {
  await page.goto('/read');
  await page.waitForLoadState('networkidle');
  const sent: string[] = [], all: string[] = [];
  page.on('request', (r) => {
    all.push(`${r.url()} ${r.postData() ?? ''} ${JSON.stringify(r.headers())}`);
    // Safari fetches a font the first time a letter needs it. The site's own font files, and nothing else, may load.
    if (r.method() !== 'GET' || new URL(r.url()).origin !== new URL(page.url()).origin || !/^\/fonts\/[a-z0-9-]+\.woff2$/.test(new URL(r.url()).pathname)) sent.push(r.url());
  });
  await page.locator('#rd-t').fill('Secret draft: the data centre will push up electricity bills by 40 MW per hour.');
  await page.locator('#rd-go').click();
  await expect(page.locator('#rd-sum')).toBeVisible();
  await page.waitForTimeout(400);
  expect(sent).toEqual([]);
  for (const r of all) expect(decodeURIComponent(r)).not.toMatch(/secret|draft|electricity bills/i);
  expect(page.url()).toMatch(/\/read$/);
  expect(await page.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter((k) => /read|text|story/i.test(k)))).toEqual([]);
});

test('back from an answer: the notes are still there, and so is where the story came from', async ({ page }) => {
  const story = 'A 400 MW data centre could be built here. One resident said ChatGPT drinks a bottle of water for every email it writes.';
  await page.goto(`/read#t=${encodeURIComponent(story)}`);
  await expect(page.locator('#rd-out')).toContainText('Didn’t press it?');
  const notes = await page.locator('.rd-note').count();
  await page.locator('.rd-note a[href="/q/bottle-of-water#reply"]').click();
  await expect(page.locator('#reply')).toBeVisible();
  await page.goBack();
  await expect(page.locator('.rd-note')).toHaveCount(notes);
  await expect(page.locator('#rd-out')).toContainText('Didn’t press it?');
  expect(await page.evaluate(() => JSON.stringify(history.state) + location.href)).not.toContain('resident');
  await page.locator('#rd-again').click();
  await page.reload();
  await expect(page.locator('#rd-out')).toBeHidden();
});

test('when the reading part can’t be loaded, the page says so and keeps the text', async ({ page, context, request }) => {
  const first = await (await request.get('/read')).text();
  await page.route(/\/assets\/read-[^/]+\.js$/, (r) => (first.includes(new URL(r.request().url()).pathname) ? r.continue() : r.abort()));
  await page.goto('/read');
  const text = 'One ChatGPT question uses a whole bottle of water, critics say.';
  await page.locator('#rd-t').fill(text); await page.locator('#rd-go').click();
  await expect(page.locator('#rd-msg')).toContainText('open this page in a new tab');
  await expect(page.locator('#rd-t')).toHaveValue(text); await expect(page.locator('#rd-out')).toBeHidden();
  const tab = await context.newPage(); await tab.goto('/read');
  await tab.locator('#rd-t').fill(text); await tab.locator('#rd-go').click();
  await expect(tab.locator('#rd-out')).toBeVisible();
});
