import { expect, test } from '@playwright/test';

test('what never sleeps: another place, its link, and the note starts and stops', async ({ page }) => {
  await page.goto('/night');
  await expect(page.locator('#nt-name')).toHaveText('Virginia (Dominion)');
  await page.locator('#nt-q').fill('omaha');
  await page.locator('#nt-hits .nt-row').first().click();
  await expect(page.locator('#nt-name')).toHaveText('Omaha, Nebraska');
  expect(page.url()).toMatch(/#swpp-oppd$/);
  const play = page.locator('#nt-play');
  await play.click();
  await expect(play).toHaveText('Stop');
  await expect(page.locator('.nt-bar.on')).toHaveCount(1);
  await play.click();
  await expect(play).toHaveText('Hear it rise');
  await expect(page.locator('.nt-bar.on')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('#nt-name')).toHaveText('Omaha, Nebraska');
  await page.locator('#nt-q').fill('seattle');
  await expect(page.locator('#nt-hits')).toContainText('no night figures for a place with that name');
});
