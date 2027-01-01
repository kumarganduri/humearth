import { expect, test } from '@playwright/test';

// Share to Hum, as an Android phone does it: a POST to /share, answered on the phone by public/sw.js. (A page can't send that
// form itself, the policy forbids it, so it comes from outside, as from another app.)
test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
test('a shared story opens with Hum’s notes, and the text goes to no server', async ({ page, baseURL }) => {
  const sent: string[] = []; page.context().on('request', (r) => { if (!r.serviceWorker()) sent.push(`${r.method()} ${r.url().split('#')[0]}`); });
  await page.goto('/anywhere#phone'); await expect(page.locator('#phone')).toBeInViewport();
  await page.evaluate(() => navigator.serviceWorker.ready.then((r) => r.active!.state));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const share = async (text: string) => { await page.context().route('https://news.example/', (r) => r.fulfill({ contentType: 'text/html', body: `<form method="post" enctype="multipart/form-data" action="${baseURL}/share"><textarea name="text"></textarea><button>Share</button></form>` })); await page.goto('https://news.example/'); await page.locator('textarea').fill(text); await page.getByRole('button').click(); };
  await share('The data centre would use 5 million gallons of water a day, the council heard.');
  await expect(page.locator('#rd-sum')).toContainText('note'); await expect(page.locator('.k-size')).toContainText('Council Bluffs'); expect(new URL(page.url()).hash).toBe('');
  await share('Data centres used 23% of the power last year (https://a.example/x).'); await expect(page.locator('.wh-claim')).toHaveCount(1);
  await share('https://news.example/story'); await expect(page.locator('#rd-msg')).toContainText('shared a link, not the words');
  expect(sent.join(' ')).not.toContain('gallons');
});
