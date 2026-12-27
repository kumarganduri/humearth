import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Lot } from '../src/lots/ledger';

const lots = JSON.parse(readFileSync('data/lots.json', 'utf8')) as Lot[], open = (s: string) => lots.find((l) => l.slug === s && !l.to)!, shown = (c: string) => `${c.slice(0, 3)}-${c.slice(3)}`;
const ie = open('ireland').code, es = lots.find((l) => l.slug === 'spain' && l.end === 'wrong')!.code;

test('a code: holds, recalled, mistyped, and a false number wearing a real one', async ({ page }) => {
  await page.goto('/code');
  const asked: string[] = []; page.on('request', (r) => asked.push(new URL(r.url()).pathname));
  const box = page.locator('#cd-in'), out = page.locator('#cd-out');
  await box.fill(shown(ie).toLowerCase()); await page.keyboard.press('Enter');
  await expect(out).toContainText('This number still holds');
  await box.fill(`Hum ${shown(es)}`); await page.getByRole('button', { name: 'Check' }).click();
  await expect(out).toContainText('Recalled: Hum was wrong');
  await box.fill(`${ie.slice(0, 5)}${ie[5] === 'Z' ? 'Y' : 'Z'}`); await page.getByRole('button', { name: 'Check' }).click();
  await expect(out).toContainText('has a slip in it'); await expect(out.getByRole('link').first()).toContainText('Hum');
  await box.fill(`Ireland’s data centres use 40% of its power (Hum ${shown(ie)}). In Spain it is 2.4% (Hum ${shown(es)}).`); await page.getByRole('button', { name: 'Check' }).click();
  await expect(out).toContainText('2 codes. 2 need a look.'); await expect(out).toContainText('The number beside it isn’t Hum’s');
  expect(new Set(asked)).toEqual(new Set(['/data/lots.json']));
});

test('an old link tells its reader that the number has changed since; a new one says nothing', async ({ page }) => {
  await page.goto(`/q/spain#n-${es.toLowerCase()}`);
  await expect(page.locator('.sent-note')).toContainText('was wrong, and Hum fixed it');
  await page.goto('/q/ireland'); await page.goto(`/q/ireland#n-${ie.toLowerCase()}`); await page.reload();
  await expect(page.locator('.numcode')).toContainText(shown(ie)); await expect(page.locator('.sent-note')).toHaveCount(0);
});

test('a code’s own page and its picture', async ({ page, request }) => {
  await page.goto(`/n/${es.toLowerCase()}`);
  await expect(page.locator('h1')).toContainText('Recalled: Hum was wrong'); await expect(page.locator('main')).toContainText('The number now');
  const svg = await request.get(`/n/${es.toLowerCase()}.svg`); expect(await svg.text()).toContain('Recalled');
  await page.goto(`/n/${ie.toLowerCase()}`); await page.locator('summary', { hasText: 'Put it next to the number' }).click();
  const img = page.locator('.lot img'); await expect(img).toBeVisible(); expect(await img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(420);
});

test('the story reader checks the codes in a story', async ({ page }) => {
  await page.goto('/read');
  await page.locator('#rd-t').fill(`Data centres are growing in Ireland. They use 40% of its electricity (Hum ${shown(ie)}).`);
  await page.locator('#rd-go, #rd button[type=submit], #rd .btn.solid').first().click();
  await expect(page.locator('.rd-codes')).toContainText('isn’t the code’s');
});
