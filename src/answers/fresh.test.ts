import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Lot } from '../lots/ledger';
import { codeBody, moved } from '../lots/page';
import { scan } from '../lots/scan';
import { nightFiles } from '../night/files';
import { nightData, sayZone } from '../night/page';
import { lineHtml } from './forecasts';
import { placeData } from './place';
import { findPlaces, PLACES } from './places';
import { plannedData, readSize, sizeCardHtml, sizeProblem } from './planned';
import { calendarIcs } from './promises';
import type { AnswersSource } from './types';

// What two first-time visitors found on 1 January 2027, on the pages nobody had tried before.
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, lots = JSON.parse(readFileSync('data/lots.json', 'utf8')) as Lot[] | { lots: Lot[] }, ledger = Array.isArray(lots) ? lots : lots.lots;

describe('/place: places as people write them', () => {
  const d = placeData(src, { countries: JSON.parse(readFileSync('data/sources/countries.source.json', 'utf8')) } as Parameters<typeof placeData>[1]), got = (q: string) => findPlaces(q, d);
  it('finds every page by its own name', () => { for (const p of PLACES) expect(got(p.name).slugs, p.name).toContain(p.slug); });
  it('town and state, state and country, and two letters', () => {
    for (const [q, slug] of [['Texas, USA', 'texas'], ['Columbus, Ohio', 'ohio'], ['Dublin, Ireland', 'ireland'], ['Phoenix, AZ', 'phoenix'], ['Ashburn, VA', 'loudoun-county'], ['Loudoun County VA', 'loudoun-county'], ['state of Ohio', 'ohio'], ['Austin TX', 'texas'], ['Atlanta, USA', 'georgia'], ['TX', 'texas'], ['VA', 'virginia'], ['GA', 'georgia'], ['PA', 'pennsylvania'], ['MD', 'pjm'], ['LA', 'louisiana'], ['va', 'virginia'], ['Ashburn, VA, USA', 'loudoun-county']] as const) expect(got(q).slugs[0], q).toBe(slug);
  });
  it('says so when the town is only inside a bigger place', () => { expect(got('Springfield, Ohio')).toMatchObject({ within: 'Springfield' }); expect(got('Denver, USA')).toMatchObject({ slugs: ['united-states'], within: 'Denver' }); expect(got('in').slugs).toContain('india'); });
});
describe('/code: a code without “Hum” before it', () => {
  const codes = (t: string, alone = true) => scan(t, ledger, 100, alone).map((s) => s.code);
  it('counts where people come to check codes, when Hum really gave it out', () => {
    expect(codes('5AM-07D and XRP-M57')).toEqual(['5AM07D', 'XRPM57']); expect(codes('Hum 5AM-07D, XRP-M57')).toEqual(['5AM07D', 'XRPM57']); expect(scan('Hum 5AM-07D, XRP-M57', ledger, 100, true).some((s) => s.kind === 'lot' && s.odd)).toBe(false);
    expect(codes('COP-26 and 747-400, call 555-123')).toEqual([]); expect(codes('Order 5AM-07D today', false)).toEqual([]);
  });
  it('a change always shows what changed', () => { expect(moved(ledger).length).toBeGreaterThan(10); for (const m of codeBody(ledger).matchAll(/<span>Was: (.*?)<\/span> <span>Now: (.*?)<\/span>/g)) expect(m[1]).not.toBe(m[2]); });
});
describe('/planned: nearly a size', () => {
  const r = plannedData(src).rungs, why = (t: string) => sizeProblem(readSize(t, 'MW'), r, null, t);
  it('reads it, or says what is wrong with it', () => {
    expect(readSize('1 GW data center', 'MW')).toEqual({ n: 1, u: 'GW' }); expect(readSize('500 kW', 'GW')).toEqual({ n: 0.5, u: 'MW' }); expect(readSize('٣٠٠', 'MW')).toEqual({ n: 300, u: 'MW' });
    expect(why('100-200')).toContain('range'); expect(why('300 MWh')).toContain('not a size'); expect(why('500 MVA')).toContain('MVA'); expect(why('')).toContain('above zero');
    expect(sizeCardHtml(readSize('1.200', 'MW'), r, null, '1.200')).toContain('If you meant 1,200'); expect(sizeCardHtml(readSize('1.25', 'MW'), r, null, '1.25')).not.toContain('Hum read that');
  });
});
describe('the record pages', () => {
  it('/forecasts draws no best figure where nobody gave one', () => { for (const f of src.forecasts!) { const range = f.actual.value === undefined && f.actual.low !== f.actual.high; expect(lineHtml(f).includes('class="came"'), f.id).toBe(!range); } });
  it('/night never measures a rise from a lockdown or a blackout year', () => { const d = nightData(nightFiles(src)); for (const z of d.zones) { expect(sayZone(z, d), z.id).not.toContain('in 2020'); if (z.id.startsWith('CISO')) expect(z.years[0]![0]).toBe(2020); } });
  it('/promises: each calendar entry says what is due', () => { const titles = [...calendarIcs(src, '2027-01-01').replace(/\r\n /g, '').matchAll(/SUMMARY:(.*)/g)].map((m) => m[1]!); expect(new Set(titles).size).toBe(titles.length); });
  it('/missing: no letter asks about a year “so far” that is over', () => { expect(JSON.stringify(src.missing)).not.toMatch(/2026 so far|lo que va de 2026/); });
});
