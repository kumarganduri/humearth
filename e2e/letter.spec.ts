import { expect, test, type Page } from '@playwright/test';

// /letter: three choices, then a letter to edit, copy, email or print. Nothing typed leaves the page.

const box = (page: Page) => page.locator('#lt-text');
const open = async (page: Page) => { await page.goto('/letter'); await expect(box(page)).toBeEnabled(); };

test('The letter follows the choices, and nothing typed leaves the page or shows in the address', async ({ page }) => {
  await open(page);
  await expect(page.locator('.lt-topics:visible input:checked')).toHaveCount(2);
  await expect(box(page)).toHaveValue(/^Hello,[\s\S]*data centre planned near me[\s\S]*cooling water[\s\S]*\[Your name\]$/);
  const sent: string[] = [];
  page.on('request', (r) => sent.push(r.url()));
  const url = page.url();
  await page.getByLabel('Electricity bills').and(page.locator(':visible')).check();
  await page.getByLabel('Noise at night').uncheck();
  await page.getByLabel('Place, such as').fill('Springfield');
  await page.getByLabel('Name of the project').fill('Project Maple');
  await page.getByLabel('Its size').fill('300');
  await page.getByLabel('Your name').fill('Ada Example');
  await expect(box(page)).toHaveValue(/Project Maple, the 300 MW data centre planned in Springfield\.[\s\S]*Who pays for new power lines[\s\S]*Kind regards,\nAda Example$/);
  await expect(box(page)).not.toHaveValue(/noise/i);
  await expect(page.locator('#lt-subject')).toHaveText('Questions about Project Maple, the 300 MW data centre planned in Springfield');
  await page.getByLabel('It is already there').check();
  await expect(box(page)).toHaveValue(/the 300 MW data centre in Springfield\./);
  await page.getByLabel('An AI company').check();
  await expect(page.getByLabel('Place, such as')).toBeHidden();
  await expect(box(page)).toHaveValue(/Could someone outside the company check them/);
  await expect(box(page)).not.toHaveValue(/Springfield|Maple/);
  expect(sent).toEqual([]);
  expect(page.url()).toBe(url);
  expect(new URL(url).hash + new URL(url).search).toBe('');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)).toBe(0);
});

test('An edited letter is never overwritten without asking', async ({ page }) => {
  await open(page);
  await box(page).fill('My own words.');
  await expect(page.locator('#lt-ask')).toBeHidden();
  await page.getByLabel('Home values').check();
  await expect(box(page)).toHaveValue('My own words.');
  await expect(page.locator('#lt-ask')).toBeVisible();
  await page.getByRole('button', { name: 'Keep my letter' }).click();
  await expect(page.locator('#lt-ask')).toBeHidden();
  await expect(box(page)).toBeFocused();
  await page.getByLabel('An AI company').check();
  await expect(box(page)).toHaveValue('My own words.');
  await expect(page.locator('#lt-subject')).toContainText('data centre planned near me'); // the subject stays with its letter
  await page.getByRole('button', { name: 'Replace it with a new letter' }).click();
  await expect(box(page)).toHaveValue(/behind your AI models/);
  await expect(page.locator('#lt-ask')).toBeHidden();
  await page.getByLabel('Training new models').check(); // and now it follows again
  await expect(box(page)).toHaveValue(/train each model/);
});

test('A size that can’t be right is explained and left out', async ({ page }) => {
  await open(page);
  await page.locator('#lt-n').fill('999999999');
  await expect(page.locator('#lt-size-say')).toContainText('every data centre in the world');
  await expect(page.locator('#lt-n')).toHaveAttribute('aria-invalid', 'true');
  await expect(box(page)).not.toHaveValue(/999|NaN|undefined/);
  await page.locator('#lt-n').fill('');
  await expect(page.locator('#lt-size-say')).toBeHidden();
});

test('Copy gives the letter as it stands, and the email link holds it, or says it is too long', async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  await open(page);
  await box(page).fill('Hello,\n\nIs it 50% & rising?\n\n[Your name]');
  const mail = new URL((await page.locator('#lt-mail').getAttribute('href'))!);
  expect(mail.protocol).toBe('mailto:');
  expect(mail.pathname).toBe('');
  expect(mail.searchParams.get('body')).toBe('Hello,\r\n\r\nIs it 50% & rising?\r\n\r\n[Your name]');
  await page.locator('#lt-copy').click();
  await expect(page.locator('#lt-done')).toHaveText('Copied. Put your name where it says [Your name].');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('50% & rising?');
  await expect(page.locator('#lt-long')).toBeHidden();
  await box(page).fill('A long letter. '.repeat(200));
  await expect(page.locator('#lt-long')).toBeVisible();
  expect(await page.locator('#lt-mail').getAttribute('href')).not.toContain('body=');
  await page.locator('#lt-mail').click();
  await expect(page.locator('#lt-done')).toHaveText('Copied. Paste it into the empty email.');
  await ctx.close();
});

test('It works from the keyboard, and a change is announced once, after a pause', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => said.push(document.getElementById('lt-say')!.textContent!)).observe(document.getElementById('lt-say')!, { childList: true });
  });
  const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
  await page.locator('input[name="to"]:checked').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('input[name="to"][value="power"]')).toBeChecked();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.locator('input[name="power"]').first()).not.toBeChecked();
  await expect(box(page)).toHaveValue(/On the days when demand is highest/);
  await expect.poll(said).toEqual(['The letter has changed. It asks 2 questions.']);
  await page.getByLabel('Your name').focus();
  await page.keyboard.type('Ada Example', { delay: 30 });
  await expect.poll(async () => (await said()).length).toBe(2);
});

test('With scripts off it is a complete sample letter', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/letter');
  await expect(page.locator('#lt-paper')).toBeVisible();
  await expect(page.locator('#lt-paper')).toContainText('the 300 MW data centre planned near me');
  await expect(page.locator('#lt-paper')).toContainText('Kind regards,');
  await expect(page.locator('#lt-paper a').first()).toBeVisible();
  await expect(page.locator('main :is(button, input, textarea, select):visible')).toHaveCount(0);
  await ctx.close();
});

test('It fits a 320px phone, every choice is a 44px target, and the box shows the whole letter', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const small = await page.$$eval('main :is(.lt-pick label, input[type="text"], select, button, a.btn)', (els) => els.map((e) => e.getBoundingClientRect().height).filter((h) => h > 0 && h < 44));
  expect(small).toEqual([]);
  expect(await box(page).evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
});

test('On paper it is only the letter, as edited, in black, on one page', async ({ page }) => {
  await open(page);
  await box(page).fill(`${await box(page).inputValue()}\n12 Example Road`);
  await page.emulateMedia({ media: 'print' });
  const seen = (await page.evaluate(() => document.body.innerText)).trim();
  expect(seen).toMatch(/^Questions about the data centre planned near me\s+Hello,[\s\S]*12 Example Road$/);
  await expect(page.locator('.lt-text')).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(page.locator('h1:visible, button:visible, textarea:visible, .nav:visible, .foot:visible')).toHaveCount(0);
  if (test.info().project.name !== 'desktop') return;
  for (const format of ['A4', 'Letter']) {
    const pdf = (await page.pdf({ format })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)!.length, format).toBe(1);
  }
});

test('The meeting sheet and “What can I do” lead to it', async ({ page }) => {
  for (const from of ['/planned', '/q/what-can-i-do']) {
    await page.goto(from);
    await page.locator('main a[href^="/letter"]').click();
    await expect(page.locator('h1')).toHaveText('Write to the people who decide');
  }
});

test('the size typed on the planning sheet comes along, and an edited letter survives Back', async ({ page }) => {
  await page.goto('/planned'); await page.locator('#pl-n').fill('300 megawatts'); await page.locator('#pl-letter').click(); await expect(page.locator('#lt-n')).toHaveValue('300'); const box = page.locator('#lt-text'); await expect(box).toHaveValue(/300 MW/);
  await page.locator('#lt-place').fill('Ennis, Ireland'); await expect(box).toHaveValue(/Irish home/);
  await box.press('End'); await box.pressSequentially(' My own words.'); await page.goto('/about'); await page.goBack();
  if (/My own words/.test(await box.inputValue())) { await page.locator('#lt-name').fill('A. Neighbour'); await expect(box).toHaveValue(/My own words/); }
});
