import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cells, compareEurope, readEurope, type EuroTable } from '../../scripts/lib/europe';
import { countryFacts, countryHtml, countrySays, europeBody, europeData, europeSums, pctText, pickCountry, validateEurope } from './europe';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, all = countryFacts(src), d = europeData(src);
const of = (code: string) => all.find((f) => f.code === code)!;

describe('the shares', () => {
  it('match the table Statistics Netherlands published from the same figures', () => {
    // “Ireland 21.3 Netherlands 4.6 Germany 4.2 Finland 3.1 Sweden 2.1 Belgium 2.0 Norway 1.6 France 1.1” (se_cbs_21); totals are revised a little over time
    const q = src.sources.se_cbs_21!.quote;
    for (const [code, name] of [['IE', 'Ireland'], ['NL', 'Netherlands'], ['DE', 'Germany'], ['FI', 'Finland'], ['SE', 'Sweden'], ['BE', 'Belgium'], ['NO', 'Norway'], ['FR', 'France']] as const) expect(Math.abs(of(code).pct! - Number(new RegExp(`${name} ([\\d.]+)`).exec(q)![1])), name).toBeLessThan(0.2);
  });
  it('the rows hold together', () => { expect(validateEurope(src)).toEqual([]); expect(all.length).toBeGreaterThan(35); });
  it('the build stops on a row that doesn’t fit', () => {
    const spoil = (f: (e: NonNullable<AnswersSource['europe']>) => void) => { const c = structuredClone(src); f(c.europe!); return validateEurope(c).join('\n'); };
    expect(spoil((e) => { delete e.rows.IE; })).toContain('IE is missing'); expect(spoil((e) => { e.rows.IE!.gwh![e.year] = 69690; })).toContain('check the units'); expect(spoil((e) => { delete e.rows.IE!.total; })).toContain('no total'); expect(spoil((e) => { e.rows.IE!.secret = [e.year]; })).toContain('both confidential and given');
  });
  it('the countries’ own figures come to less than the EU’s', () => { const s = europeSums(src); expect(s.eu).toBe(68); expect(s.told).toBeGreaterThan(40); expect(s.told).toBeLessThan(s.eu); });
});
describe('a country’s card', () => {
  it('gives the share, the rank and the years', () => { const t = countryHtml(of('IE'), d); for (const w of ['21%', 'number 1 by share', '7.0 TWh', '2020: 3.0 TWh']) expect(t).toContain(w); });
  it('says a figure is confidential, and never guesses it', () => { const t = countryHtml(of('MT'), d); expect(t).toContain('it is confidential'); expect(t).not.toMatch(/\d%/); });
  it('reads a sudden jump as counting, because the rule began then', () => { const t = countryHtml(of('PL'), d); expect(t).toContain('only had to report from 2024'); expect(countryHtml(of('IE'), d)).not.toContain('only had to report'); });
  it('a zero is a zero, and nothing is nothing', () => { expect(countrySays(of('EE'), d)).toContain('used nothing'); expect(countrySays(of('UK'), d)).toBe('The United Kingdom isn’t in the EU, and isn’t in this table.'); expect(countryHtml(of('DK'), d)).toContain('had to report from 2024'); });
  it('has no gap in any card', () => { for (const f of all) expect(countryHtml(f, d), f.name).not.toMatch(/undefined|NaN|Infinity|>null/); });
  it('links Hum’s own answers', () => { for (const [c, s] of [['UK', 'uk'], ['IE', 'ireland'], ['DE', 'germany'], ['ES', 'spain'], ['FI', 'finland']]) expect(countryHtml(of(c!), d)).toContain(`/q/${s}`); });
});
it('finds the country people mean', () => {
  for (const [t, c] of [['italy', 'IT'], ['IT', 'IT'], ['data centres in Poland', 'PL'], ['united-kingdom', 'UK'], ['England', 'UK'], ['GB', 'UK'], ['gr', 'EL'], ['Türkiye', 'TR'], ['Czech Republic', 'CZ'], ['north-macedonia', 'MK'], ['romania', 'RO'], ['oman', null], ['', null], ['<b>', null]] as const) expect(pickCountry(t, all)?.code ?? null, t).toBe(c);
});
it('the page has every country on the map and in the table, and counts nothing by hand', () => {
  const t = europeBody(src);
  for (const f of all) { expect(t).toContain(`href="#row-${f.slug}"`); expect(t).toContain(`<tr id="row-${f.slug}">`); }
  expect([0.04, 0.3, 4.66, 21.2].map(pctText)).toEqual(['under 0.1%', '0.3%', '4.7%', '21%']); expect(t).not.toMatch(/undefined|NaN/);
  const spots = [...t.matchAll(/class="st-t (r\d+ c\d+)/g)].map((m) => m[1]); expect(new Set(spots).size).toBe(spots.length); // no two on one square
});
describe('reading the EU’s tables', () => {
  const table = (value: Record<string, number>, status: Record<string, string> = {}): EuroTable => ({ id: ['unit', 'geo', 'time'], size: [1, 3, 2], updated: '2026-07-27T23:00:00+0200', value, status, dimension: { unit: { category: { index: { GWH: 0 }, label: { GWH: 'GWh' } } }, geo: { category: { index: { EU27_2020: 0, IE: 1, TR: 2 }, label: { EU27_2020: 'EU', IE: 'Ireland', TR: 'Türkiye' } } }, time: { category: { index: { 2023: 0, 2024: 1 }, label: { 2023: '2023', 2024: '2024' } } } } });
  const use = table({ 2: 5, 3: 0 }, { 5: '|C' }), total = table({ 3: 50, 5: 90 });
  it('puts each cell in its country and year', () => { expect(cells(use)).toEqual([{ geo: 'IE', year: '2023', v: 5, mark: '' }, { geo: 'IE', year: '2024', v: 0, mark: '' }, { geo: 'TR', year: '2024', v: null, mark: 'C' }]); });
  it('keeps a zero, a secret and an aggregate apart', () => { expect(readEurope(use, total).rows).toEqual({ IE: { name: 'Ireland', gwh: { 2023: 5, 2024: 0 }, total: 50 }, TR: { name: 'Turkey', secret: ['2024'], total: 90 } }); });
  it('refuses a table with two units in it', () => { expect(() => cells({ ...use, size: [2, 3, 2] })).toThrow('2 kinds of unit'); });
  it('says what changed, and only that', () => {
    const a = readEurope(use, total); expect(compareEurope(a, readEurope(use, table({ 3: 50.01, 5: 90 })))).toEqual([]);
    expect(compareEurope(a, readEurope(table({ 2: 5, 3: 1, 5: 4 }), total)).join('\n')).toMatch(/Ireland 2024: 0 → 1 GWh[^]*Turkey 2024: nothing → 4 GWh[^]*confidential years 2024 → none/);
  });
});
