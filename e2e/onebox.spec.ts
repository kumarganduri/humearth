import { expect, test } from '@playwright/test';

// The front door's one box: a few words search, a story goes to /read, an answer with links goes to /where. Nothing pasted
// is sent anywhere, searched for, kept, or left in an address.
const STORY = 'A developer wants to build an AI data centre outside town. Opponents say data centres are pushing up electricity bills for everyone. '.repeat(3);
const AI = 'Each question to ChatGPT takes ten times the energy of a Google search [EPRI](https://a.example/report). Data centres used 23% of the power [CSO](https://b.example/x).';

test('a story: one press, and Hum’s notes are beside it', async ({ page }) => {
  await page.goto('/'); const asked: string[] = []; page.on('request', (r) => { if (r.isNavigationRequest() || r.method() !== 'GET') asked.push(r.url() + (r.postData() ?? '')); });
  await page.locator('#q').fill(STORY); await expect(page.locator('#one-say')).toContainText('a whole text'); await expect(page.locator('#picks')).toBeHidden(); await expect(page.locator('#ask')).toBeHidden();
  expect(new URL(page.url()).hash).toBe('');
  await page.locator('#one-go').click();
  await expect(page.locator('#rd-sum')).toContainText('claim'); expect(new URL(page.url()).hash).toBe('');
  expect(asked.join(' ')).not.toContain('developer'); expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});
test('an AI’s answer with links: its claims, each with its source; or Hum’s notes instead', async ({ page }) => {
  await page.goto('/'); await page.locator('#q').fill(AI); await expect(page.locator('#one-say')).toContainText('2 links');
  await page.locator('#q').press('Enter');
  await expect(page.locator('.wh-claim')).toHaveCount(2); expect(new URL(page.url()).hash).toBe('');
  await page.goto('/'); await page.locator('#q').fill(AI); await page.locator('#one-or').click(); await expect(page.locator('#rd-sum')).toContainText('claim');
});
test('links in something copied from a page come along with a paste', async ({ page }) => {
  await page.goto('/');
  await page.locator('#q').evaluate((b) => { const d = new DataTransfer(); d.setData('text/html', '<p>Data centres used <b>23%</b> of the country’s power <a href="https://b.example/x">CSO</a>.</p>'); d.setData('text/plain', 'Data centres used 23% of the country’s power CSO.'); b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  await expect(page.locator('#q')).toHaveValue(/\(https:\/\/b\.example\/x\)/); await expect(page.locator('#one-say')).toContainText('a link');
});
test('a bare link gets a straight answer; clearing the box brings the list back; Enter goes to the first answer', async ({ page }) => {
  await page.goto('/'); const q = page.locator('#q');
  await q.fill('https://news.example/ai-and-water'); await expect(page.locator('#one-say')).toContainText('can’t open a link'); await expect(page.locator('#one-go')).toBeHidden();
  await q.fill(''); await expect(page.locator('#one')).toBeHidden(); await expect(page.locator('#picks a')).toHaveCount(3);
  await q.fill('bottle of water per question'); await expect(page.locator('#picks a').first()).toHaveAttribute('href', '/q/bottle-of-water');
  await q.press('Enter'); await expect(page.locator('#picks a').first()).toBeFocused();
});
