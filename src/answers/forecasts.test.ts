import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forecastsBody, howFar, lineHtml, markOf } from './forecasts';
import { validateForecasts } from './schema';
import type { AnswersSource, ForecastEntry } from './types';

const real = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const q = (quote: string) => ({ publisher: 'Somebody', quote, url: 'https://a.example/x', retrieved: '2026-12-27', kind: 'forecast', checked: 'page' });
const base: ForecastEntry = { id: 'old-one', who: 'Somebody', place: 'the world', said: '2015', for: 2020, unit: 'TWh', mid: 200, what: 'It would be 200 TWh in 2020.', actual: { value: 223, by: 'Somebody else' }, cites: ['f', 'a'] };
const src = (...forecasts: ForecastEntry[]): AnswersSource => ({ ...real, sources: { ...real.sources, f: q('we expect 200 TWh, between 150 and 300'), a: q('data centres used 223 TWh in 2020') } as never, forecasts });
const f = (p: Partial<ForecastEntry>): ForecastEntry => ({ ...base, ...p });

describe('the mark is worked out, never typed', () => {
  it('one number: right within 15%', () => {
    expect([190, 200, 229, 231, 169].map((value) => markOf(f({ actual: { value, by: 'x' } })))).toEqual(['right', 'right', 'right', 'low', 'high']);
  });
  it('a range: right when what came is inside it, or its own range touches it', () => {
    const r = { low: 150, mid: 200, high: 300 };
    expect(markOf(f({ ...r, actual: { value: 299, by: 'x' } }))).toBe('right');
    expect(markOf(f({ ...r, actual: { value: 301, by: 'x' } }))).toBe('low');
    expect(markOf(f({ ...r, actual: { low: 100, high: 160, by: 'x' } }))).toBe('right');
    expect(markOf(f({ ...r, actual: { low: 100, high: 149, by: 'x' } }))).toBe('high');
  });
  it('never marks what can’t be compared, and lets a source say so itself', () => {
    expect(markOf(f({ unfair: true, actual: { value: 1, by: 'x' } }))).toBe('unclear');
    expect(markOf(f({ saidSo: { mark: 'low', source: 'a' } }))).toBe('low');
    expect(howFar(f({ saidSo: { mark: 'low', source: 'a' } }))).toBeNull();
  });
  it('says how far off in words', () => {
    expect(howFar(f({ mid: 1000 }))).toBe('It was 4.5 times what came.');
    expect(howFar(f({ low: 300, mid: 400, high: 500 }))).toBe('Even its lowest figure was 35% above what came.');
    expect(howFar(f({ mid: 100 }))).toBe('What came was 2.2 times the forecast.');
    expect(howFar(f({}))).toBeNull();
    expect(howFar(f({ mid: 1000, noRatio: true }))).toBeNull(); // two different things: no "times"
  });
});

describe('the rules', () => {
  it('no number without a quote', () => {
    expect(validateForecasts(src(base))).toEqual([]);
    expect(validateForecasts(src(f({ mid: 210 }))).join()).toContain('210 is not in any of its quotes');
    expect(validateForecasts(src(f({ actual: { value: 230, by: 'x' } }))).join()).toContain('actual.230 is not');
    expect(validateForecasts(src(f({ cites: ['f'] }))).join()).toContain('each need a quote');
    expect(validateForecasts(src(f({ for: 2010 }))).join()).toContain('not before it was said');
    expect(validateForecasts(src(f({ low: 300, mid: 200, high: 150 }))).join()).toContain('in order');
    expect(validateForecasts(src(f({ mid: 0.2, scope: 'Nothing here is 0.2 from a quote.' }))).join()).toContain('starts from no number');
    expect(validateForecasts(src(f({ saidSo: { mark: 'low', source: 'iea_15' } }))).join()).toContain('saidSo');
  });
  it('the real list holds, and has misses in both directions', () => {
    expect(validateForecasts(real)).toEqual([]);
    const m = (real.forecasts ?? []).map(markOf);
    expect(m.filter((x) => x === 'high').length).toBeGreaterThan(0);
    expect(m.filter((x) => x === 'low').length).toBeGreaterThan(0);
  });
});

it('the line starts at zero, and a screen reader hears both numbers', () => {
  const h = lineHtml(f({ low: 150, mid: 200, high: 300 }));
  expect(h).toContain('Said: 150 to 300 TWh, most likely 200. Came: 223 TWh.');
  const x = [...h.matchAll(/class="mid" x1="([\d.]+)"/g)].map((m) => Number(m[1]))[0]!;
  expect((x - 10) / 580).toBeCloseTo(200 / (300 * 1.06), 3);
});
it('the page asks not to be counted up', () => expect(forecastsBody(real)).toContain('Please don’t count them up'));
