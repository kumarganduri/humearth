import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function noSeriousViolations(page: Page) {
  const r = await new AxeBuilder({ page }).analyze();
  const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)).toEqual([]);
}

test('the Earth and How We Know have no serious accessibility problems', async ({ page }) => {
  await page.goto('/earth');
  await expect(page.locator('h1')).toBeVisible();
  await noSeriousViolations(page);
  await page.goto('/how-we-know.html');
  await expect(page.locator('#numbers')).toBeVisible();
  await noSeriousViolations(page);
});

test('/question has no serious accessibility problems, before and after a trip', async ({ page }) => {
  await page.goto('/question');
  await expect(page.locator('#q-send')).toBeEnabled();
  await noSeriousViolations(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#q-send');
  await expect(page.locator('#q-end')).toContainText('That was one question');
  await noSeriousViolations(page);
});

test('What’s new and Hum in the classroom have no serious accessibility problems', async ({ page }) => {
  await page.goto('/new');
  await expect(page.locator('h1')).toBeVisible();
  await noSeriousViolations(page);
  await page.goto('/for-teachers');
  await page.locator('.teach-key summary').click();
  await noSeriousViolations(page);
  for (const path of ['/open-data', '/corrections', '/glossary', '/press', '/convert', '/place', '/place/ireland', '/place/pjm', '/planned', '/letter', '/quiz', '/claims', '/in-brief', '/sums', '/guess', '/read', '/anywhere', '/lighter', '/missing', '/for-ai', '/witness', '/promises', '/night', '/forecasts', '/states', '/europe', '/traced', '/code', '/where', '/n/xrpm57']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await noSeriousViolations(page);
  }
});

test('Your year of AI, the source check and the "send this question" box have no serious accessibility problems', async ({ page }) => {
  await page.goto('/your-ai-year');
  await expect(page.locator('#u-questionsPerDay')).toBeEnabled();
  await noSeriousViolations(page);
  await page.goto('/sources');
  await page.locator('.fresh-pages summary').click();
  await noSeriousViolations(page);
  await page.goto('/');
  await page.fill('#q', 'tiktok');
  await expect(page.locator('#ask')).toBeVisible();
  await noSeriousViolations(page);
});

test('How We Know shows every section, including year by year and the countries', async ({ page }) => {
  await page.goto('/how-we-know.html');
  for (const id of ['numbers', 'growth', 'countries', 'buildings', 'changes', 'privacy']) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator('#content')).toContainText('How it grows, year by year');
  await expect(page.locator('#content')).not.toContainText("Your world's health"); // v1 is gone
});

test('/live has no serious accessibility problems', async ({ page }) => {
  await page.goto('/live');
  await expect(page.locator('#board')).toBeVisible();
  await noSeriousViolations(page);
});

test('/2030 has no serious accessibility problems', async ({ page }) => {
  await page.goto('/2030');
  await expect(page.locator('#s-eff')).toBeEnabled();
  await noSeriousViolations(page);
});

for (const path of ['/', '/today', '/q/flight', '/topics', '/earth', '/question', '/live', '/2030', '/daily', '/how-we-know.html', '/your-ai-year', '/sources', '/new', '/for-teachers', '/open-data', '/corrections', '/glossary', '/press', '/convert', '/place', '/place/ireland', '/place/pjm', '/planned', '/letter', '/quiz', '/claims', '/in-brief', '/sums', '/guess', '/read', '/anywhere', '/lighter', '/missing', '/for-ai', '/witness', '/promises', '/night', '/forecasts', '/states', '/europe', '/traced', '/code', '/where', '/n/xrpm57']) {
  test(`${path}: the first Tab reaches "Skip to content", which moves focus to the main content`, async ({ page }) => {
    await page.goto(path);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await expect(page.locator('.skip-link')).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });
}

test('/daily has no serious accessibility problems, before and after answering', async ({ page }) => {
  await page.goto('/daily');
  await expect(page.locator('[data-pick="more"]')).toBeVisible();
  await noSeriousViolations(page);
  await page.click('[data-pick="more"]');
  await expect(page.locator('.dq-verdict')).toBeVisible();
  await noSeriousViolations(page);
});
