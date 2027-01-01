import { expect, test, type Page } from '@playwright/test';

const PAGE = 'https://source.example/report', filler = (n: number) => Array.from({ length: n }, (_, i) => `<p>Paragraph ${i} about other things, in ${2000 + (i % 25)}.</p>`).join('');
const source = (p: Page) => p.context().route(`${PAGE}*`, (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><title>r</title><body style="font:20px serif">${filler(120)}<p id="here">Data centres used 23 per cent of the country’s electricity.</p>${filler(120)}` }));

test('paste an answer: the source opens at the very sentence', async ({ page }) => {
  await source(page); await page.goto('/where');
  await page.locator('#wh-in').fill(`They used 23% of the power [CSO](${PAGE}).`); await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  await expect(page.locator('.wh-claim')).toHaveCount(1);
  const [tab] = await Promise.all([page.waitForEvent('popup'), page.locator('.wh-go a').click()]);
  await expect(tab.locator('#here')).toBeInViewport(); // 120 paragraphs down
  // and a page that doesn't say it stays at the top
  await page.locator('#wh-in').fill(`They used 61% of the power [CSO](${PAGE}).`); await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  const [other] = await Promise.all([page.waitForEvent('popup'), page.locator('.wh-go a').click()]);
  await other.waitForLoadState(); await other.waitForTimeout(400); expect(await other.evaluate(() => scrollY)).toBe(0);
});

test('the notebook: marks stay, and nothing pasted is sent, stored or put in the address', async ({ page }) => {
  await source(page); await page.goto('/where'); const asked: string[] = []; page.on('request', (r) => asked.push(r.url()));
  await page.locator('#wh-in').fill(`Secret plan: they used 23% of the power [CSO](${PAGE}). And 48 MW more [CSO](${PAGE}).`); await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  await expect(page.locator('.wh-claim')).toHaveCount(2); expect(await page.evaluate(() => localStorage.length)).toBe(0);
  const one = page.locator('.wh-claim').first(), verdict = one.getByRole('button', { name: 'It doesn’t say that' });
  await expect(verdict).toBeHidden(); // no verdict before looking
  const [tab] = await Promise.all([page.waitForEvent('popup'), one.locator('.wh-go a').click()]); await tab.close();
  await expect(one.locator('.wh-then')).toContainText('Now read the whole sentence that lit up.'); await verdict.click();
  await expect(page.locator('#wb-sum')).toContainText('1 checked: 0 held, 0 not quite, 1 didn’t'); expect(asked).toEqual([]); expect(new URL(page.url()).hash).toBe('');
  await page.reload(); await expect(page.locator('#wb-list li')).toHaveCount(1);
  page.on('dialog', (d) => d.accept()); await page.getByRole('button', { name: 'Empty the notebook' }).click(); await expect(page.locator('#wh-book')).toBeHidden(); expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('links in something copied from a page come along with a paste', async ({ page }) => {
  await page.goto('/where');
  await page.locator('#wh-in').evaluate((b, u) => { const d = new DataTransfer(); d.setData('text/html', `<p>It was <b>4.5 billion</b> litres <a href="${u}">source</a>.</p><script>alert(1)</script>`); d.setData('text/plain', 'It was 4.5 billion litres source.'); b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, PAGE);
  await expect(page.locator('.wh-t')).toHaveText('It was 4.5 billion litres.'); await expect(page.locator('.wh-go a')).toHaveAttribute('href', /text=4\.5%20billion/);
});

test('the bookmark takes a selection with its links, and cleans the address', async ({ page, baseURL }) => {
  await page.goto('/where'); const code = decodeURIComponent((await page.locator('#wh-button').getAttribute('href'))!.slice('javascript:'.length));
  await page.context().route('https://chat.example/', (r) => r.fulfill({ contentType: 'text/html', body: `<p id="a">Prices rose 12% last year. <a href="${PAGE}">Source</a></p>` }));
  await page.goto('https://chat.example/'); await page.evaluate(() => getSelection()!.selectAllChildren(document.getElementById('a')!));
  const [tab] = await Promise.all([page.context().waitForEvent('page'), page.evaluate(code)]);
  await expect(tab.locator('.wh-t')).toHaveText('Prices rose 12% last year.'); expect(tab.url()).toBe(`${baseURL}/where`);
});

test('a claim Hum has checked says so under it, with the claim named; a “not” gets no verdict', async ({ page }) => {
  await page.goto('/where');
  await page.locator('#wh-in').fill(`ChatGPT uses a lot. Each question takes ten times the energy of a Google search [a](${PAGE}). A data centre does not raise electricity bills [b](${PAGE}). Lisbon is the capital of Portugal [c](${PAGE}).`);
  await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  const rows = page.locator('.wh-claim'); await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator('.wh-known')).toContainText('Hum has checked a claim like this'); await expect(rows.nth(0).locator('.rd-stamp')).toHaveText('PARTLY'); await expect(rows.nth(0).locator('.wh-known a')).toHaveAttribute('href', '/q/google-search');
  await expect(rows.nth(1).locator('.wh-known')).toContainText('Hum has a page on this'); await expect(rows.nth(1).locator('.rd-stamp')).toHaveCount(0);
  await expect(rows.nth(2).locator('.wh-known')).toHaveCount(0);
});

test('an answer without links: a request to paste back to the AI', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium'); await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/where'); await page.locator('#wh-in').fill('Data centres used 23% of the power last year.'); await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  await expect(page.locator('#wh-out h2')).toHaveText('No links in there'); await page.locator('#wh-out').getByRole('button', { name: 'Copy the request' }).click();
  await expect(page.locator('#wh-out [role=status]')).toContainText('Copied'); expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('word for word');
});

test('what has no link, or a broken one, is listed under the claims', async ({ page }) => {
  await page.goto('/where'); await page.locator('#wh-in').fill('In Ireland data centres used 22% of the power. Una pregunta gasta 0,34 Wh (www.energy.gov/x). It was 5% there [CBS](https://www.cbs.nl/x). It is 40% here (htp://bad.example/x).');
  await page.getByRole('button', { name: 'Show me where', exact: true }).click(); const out = page.locator('#wh-out');
  await expect(out.locator('h2')).toHaveText('2 claims with a link'); await expect(out.locator('.wh-claim').first().getByRole('link').first()).toHaveAttribute('href', /energy\.gov\/x#:~:text=0\.34/);
  await expect(out.locator('.wh-rest h3')).toHaveText(['1 link that can’t be opened', '2 statements with a number and no link']); await expect(out.locator('.wh-rest')).toContainText(['htp://bad.example/x', 'In Ireland data centres used 22% of the power.']);
});

test('an answer without links can go on to the news reader', async ({ page }) => {
  await page.goto('/where'); await page.locator('#wh-in').fill('ChatGPT uses a bottle of water for every question people ask it, according to a study.'); await page.getByRole('button', { name: 'Show me where', exact: true }).click();
  await page.getByRole('link', { name: 'read this answer with Hum' }).click(); await expect(page).toHaveURL(/\/read$/); await expect(page.locator('main')).toContainText('ChatGPT uses a bottle of water for every question');
});
