import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { find } from './find';
import { read, readData } from './read';
import { validateWater } from './schema';
import type { AnswersSource } from './types';
import { besideSites, foundWords, litresAYear, readWater, WATER_UNITS, waterAsked, waterCardHtml, waterData, waterFromHash, waterHash, waterIn, waterLines, waterShare, type WaterUnit } from './water';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, d = waterData(src);
const say = (n: number, u: WaterUnit) => waterLines({ n, u }, d).map((l) => `${l.big} ${l.rest}`).join(' | ');

describe('water: the yardsticks', () => {
  it('hold, and a changed one is caught', () => {
    expect(validateWater(src)).toEqual([]);
    const bad = structuredClone(src); bad.water.sites.mgal[0]![1] = 1; bad.water.yardsticks[0]!.l = 5; expect(validateWater(bad)).toHaveLength(2);
  });
  it('Google’s sites and its line for all other places add up to its own total', () => {
    const OTHER = 1020.3; // the same table, "Other data center locations"
    expect(d.sites.mgal.reduce((n, [, m]) => n + m, 0) + OTHER).toBeCloseTo(13_562, 0);
  });
});
describe('water: a number beside real things', () => {
  it('5 million gallons a day is about what Google’s thirstiest site took in', () => {
    const s = say(5, 'Mgal/d'); expect(s).toContain('17,000 US families’ water at home'); expect(s).toContain('About as much as Google’s site in Council Bluffs, Iowa. None of its 40 sites takes more');
  });
  it('the same water in other units says the same', () => {
    const y = litresAYear({ n: 5, u: 'Mgal/d' });
    for (const [n, u] of [[5e6, 'gal/d'], [18.927, 'ML/d'], [18_927, 'm3/d'], [1825, 'Mgal/y'], [6908.4, 'ML/y'], [5600.7, 'acft/y']] as const) expect(litresAYear({ n, u }) / y, u).toBeCloseTo(1, 3);
  });
  it('very large and very small numbers stay sensible', () => {
    expect(say(100, 'Mgal/d')).toContain('21 times the water of Google’s thirstiest site'); expect(say(100, 'Mgal/d')).toContain('times what all of Google’s data centres take in');
    expect(say(50, 'gal/d')).toMatch(/^17% of one US family’s water at home \| Less than any of the 40 sites/);
    expect(besideSites(1, d)!.big).toBe('Less');
  });
  it('reads a box, a link and nothing else; escapes; and every unit has a card', () => {
    expect(readWater('1,200', 'm3/d')).toEqual({ n: 1200, u: 'm3/d' }); for (const x of ['0', '-3', 'abc', '']) expect(readWater(x, 'ML/d')).toBeNull(); expect(readWater(5, 'toString')).toBeNull(); expect(readWater(5, 'MW')).toBeNull();
    expect(waterFromHash(waterHash({ n: 2.5, u: 'm3/y' }))).toEqual({ n: 2.5, u: 'm3/y' });
    for (const u of Object.keys(WATER_UNITS) as WaterUnit[]) { const h = waterCardHtml({ n: 3, u }, d); expect(h).toContain('y-line'); expect(h).not.toMatch(/undefined|NaN|Infinity| style=/); expect(waterShare({ n: 3, u }, d)).toMatch(/Try your own number:$/); }
  });
});
describe('water in a story', () => {
  const one = (t: string) => waterIn(t).map((f) => [f.quote, Math.round(f.litres), f.per]);
  it('reads the ways papers write it', () => {
    expect(one('It could use 5 million gallons of water a day.')).toEqual([['5 million gallons of water a day', 18_927_059, 'day']]);
    expect(one('The site needs up to 1.2 million litres per day for cooling.')[0]!.slice(1)).toEqual([1_200_000, 'day']);
    expect(one('Its annual water use would be 700 acre-feet.')[0]![2]).toBe('year'); expect(one('It took 3,500 m³ of drinking water in 2025.')[0]!.slice(1)).toEqual([3_500_000, 'year']);
    expect(one('Data centres consumed 17 billion gallons of water.')[0]![2]).toBeNull();
  });
  it('leaves diesel, money and other trades alone', () => {
    for (const t of ['It stores 500,000 gallons of diesel beside the water tower.', 'The $5 million gallons deal.', 'The dairy ships 20,000 gallons of milk.', 'The tank holds 300 gallons.']) expect(one(t), t).toEqual([]);
  });
  it('gets a note in a data-centre story, once, and none in another', () => {
    const rd = readData(src), notes = (t: string) => read(t, rd).paragraphs.flatMap((p) => p.notes).filter((n) => n.kind === 'size');
    const n = notes('The data centre would use 5 million gallons of water a day. Later the firm said 5 million gallons of water a day was the peak.');
    expect(n).toHaveLength(1); expect(n[0]!.text).toContain('Google’s site in Council Bluffs, Iowa'); expect(n[0]!.text).toContain('ceiling');
    expect(notes('The brewery uses 5 million gallons of water a day.')).toEqual([]);
    expect(foundWords(waterIn('It used 2 million gallons of water.')[0]!, d)).toContain('over what time');
  });
  it('stays quick on a page of digits and gallons', () => { const t = performance.now(); waterIn('1,234,567 gallons of water a day '.repeat(1500)); waterIn('1,'.repeat(20_000)); waterIn('water '.repeat(7000)); expect(performance.now() - t).toBeLessThan(400); });
});
describe('water in a search', () => {
  it('fills in the converter, and still finds the water answers', () => {
    expect(waterAsked('5 million gallons a day')).toEqual({ n: 5, u: 'Mgal/d' }); expect(waterAsked('300 gallons a day')).toEqual({ n: 300, u: 'gal/d' }); expect(waterAsked('700 acre-feet')!.u).toBe('acft/y'); expect(waterAsked('2 million litres per day')).toEqual({ n: 2, u: 'ML/d' });
    for (const q of ['water', 'bottle of water', '5 GW', 'a gallon of paint']) expect(waterAsked(q), q).toBeNull();
    const f = find('5 million gallons a day', src.answers.map((a) => ({ ...a })) as never); expect(f.hits[0]!.href).toBe('/convert#n=5&u=Mgal%2Fd'); expect(f.hits.length).toBeGreaterThan(1);
  });
});
