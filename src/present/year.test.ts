import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { weeklyRange } from '../footprint/engine';
import type { Constants } from '../footprint/types';
import type { AnswersSource } from '../answers/types';
import { about, breakdown, comparisons, shareHash, shareText, usageFromHash, WEEKS, yearCardHtml, yearCompare, yearPageHtml, yearResult } from './year';

const c = JSON.parse(readFileSync('public/data/constants.json', 'utf8')) as Constants;
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const cmp = yearCompare(src);

describe('Your year of AI', () => {
  it('reads every yardstick from the data', () => {
    expect(cmp.typicalPerWeek).toBe(src.calcs.msgs_per_user!.result);
    expect(cmp.typicalPerDay).toBe(Math.round(src.calcs.msgs_per_user!.result / 7));
    expect(cmp.heavyPerDay).toBe(50);
    expect(cmp.phoneWh).toBe(src.ladder.find((r) => r.key === 'phone')!.wh);
    expect(cmp.home.kwh).toBe(src.ladder.find((r) => r.key === 'homeyear')!.wh / 1000);
    expect(cmp.personKg).toBeCloseTo(src.calcs.person_t!.result * 1000);
  });
  it('is the week from the same engine as /earth, times 52, at every level', () => {
    const u = { questionsPerDay: 10, picturesPerWeek: 3, videosPerWeek: 1 };
    const y = yearResult(u, c), w = weeklyRange(u, c);
    for (const l of ['low', 'mid', 'high'] as const) {
      expect(y.wh[l]).toBeCloseTo(w[l].totals.energy * WEEKS);
      expect(y.co2g[l]).toBeCloseTo(w[l].totals.co2 * WEEKS);
      expect(y.waterL[l]).toBeCloseTo((w[l].totals.water / 1000) * WEEKS);
    }
    expect(y.wh.low).toBeLessThan(y.wh.mid);
    expect(y.wh.mid).toBeLessThan(y.wh.high);
  });
  it('matches the "my year" answer for 50 questions a day (about 3 kg of CO₂)', () => {
    const y = yearResult({ questionsPerDay: 50, picturesPerWeek: 0, videosPerWeek: 0 }, c);
    expect(y.co2g.mid / 1000).toBeCloseTo(2.94, 0); // 52 weeks vs 365 days: within a few percent
  });
  it('clamps anything typed into a link', () => {
    expect(yearResult({ questionsPerDay: '9999', picturesPerWeek: -3, videosPerWeek: 'x' }, c).usage).toEqual({ questionsPerDay: 100, picturesPerWeek: 0, videosPerWeek: 1 });
    expect(usageFromHash('')).toBeNull();
    expect(usageFromHash('#q=12&p=2&v=0')).toEqual({ questionsPerDay: 12, picturesPerWeek: 2, videosPerWeek: 0 });
    expect(usageFromHash(shareHash({ questionsPerDay: 7, picturesPerWeek: 1, videosPerWeek: 2 }))).toEqual({ questionsPerDay: 7, picturesPerWeek: 1, videosPerWeek: 2 });
  });
  it('says each figure in everyday terms, from the middle value', () => {
    const y = yearResult({ questionsPerDay: 4, picturesPerWeek: 0, videosPerWeek: 0 }, c);
    const t = comparisons(y, cmp);
    expect(t.energy).toBe(`About ${about(y.wh.mid / cmp.phoneWh)} phone charges, or ${about((y.wh.mid / (cmp.home.kwh * 1000 / 8760)) * 60)} minutes of electricity for a US home.`);
    expect(t.co2).toContain(`flying ${about(y.co2g.mid / cmp.flightGPerKm)} km`);
    expect(t.water).toContain(`${about(y.waterL.mid * 2)} half-litre bottles`);
    expect(comparisons(yearResult({ questionsPerDay: 0, picturesPerWeek: 0, videosPerWeek: 0 }, c), cmp).energy).toBe('Nothing to add up.');
  });
  it('names what dominates', () => {
    expect(breakdown(yearResult({ questionsPerDay: 5, picturesPerWeek: 0, videosPerWeek: 2 }, c), c)).toMatch(/^Your videos are most of it\. Questions: .*Videos: .*%\./);
    expect(breakdown(yearResult({ questionsPerDay: 4, picturesPerWeek: 0, videosPerWeek: 0 }, c), c)).toBe(`All of it is questions. One short AI video uses about as much electricity as ${about(c.values.videoClipWh.mid / c.values.textPromptWh.mid)} questions (middle figures).`);
    expect(breakdown(yearResult({ questionsPerDay: 0, picturesPerWeek: 0, videosPerWeek: 0 }, c), c)).toBe('No AI, so nothing to add up.');
  });
  it('always shows a range and dots every sum', () => {
    const html = yearCardHtml(yearResult({ questionsPerDay: 20, picturesPerWeek: 5, videosPerWeek: 2 }, c), cmp);
    expect((html.match(/class="rng"/g) ?? []).length).toBe(3);
    expect((html.match(/class="mid num derived"/g) ?? []).length).toBe(3);
    expect(shareText(yearResult({ questionsPerDay: 20, picturesPerWeek: 0, videosPerWeek: 0 }, c), cmp)).toMatch(/^My year of AI, by Hum’s sums: about [\d.,]+ k?Wh of electricity \([\d.,]+ phone charges\) and [\d.,]+ k?g of CO₂ \(from [\d.,]+ to [\d.,]+ k?g\)/);
  });
  it('prebuilds an average user’s year with the sliders off until the script wakes them', () => {
    const page = yearPageHtml(c, cmp, '', () => '');
    expect(page).toContain(`value="${cmp.typicalPerDay}" disabled`);
    expect(page).toContain('id="year-data"');
    expect(page).not.toMatch(/style=/); // CSP: style-src 'self'
    expect(page).not.toContain('"sources":[{'); // the embedded figures carry no source lists
  });
});
