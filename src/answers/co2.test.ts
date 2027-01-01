import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { co2Asked, co2CardHtml, co2Data, co2FromHash, co2Hash, co2In, co2Lines, co2Share, CO2_UNITS, readCo2, tonnes, type Co2Unit } from './co2';
import { find } from './find';
import { read, readData } from './read';
import { validateCo2 } from './schema';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, d = co2Data(src), say = (t: number) => co2Lines(t, d).map((l) => `${l.big} ${l.rest}`).join(' | ');
describe('CO₂ beside real things', () => {
  it('the yardsticks hold, and a changed one is caught', () => { expect(validateCo2(src)).toEqual([]); const bad = structuredClone(src); bad.co2.yardsticks[0]!.t = 5; expect(validateCo2(bad)).toHaveLength(1); });
  it('a million tonnes is about 220,000 US cars for a year, and 4.9% of what Microsoft counted', () => { expect(say(1e6)).toContain('220,000 US cars, driven for a year'); expect(say(1e6)).toContain('4.9% of what Microsoft counted for itself in a year'); expect(say(1e6)).not.toContain('flight'); });
  it('small and large amounts stay sensible', () => { expect(say(0.229)).toContain('1 passenger on a 1,000 km flight'); expect(say(0.229)).toContain('18 days of driving a US car'); expect(say(2.5e9)).toContain('120 times what Microsoft counted'); expect(co2CardHtml({ n: 1, u: 'kg-co2' }, d)).toContain('less than a US car makes in a day'); });
  it('reads a box and a link, and every unit has a card', () => {
    expect(readCo2('1,500', 't')).toEqual({ n: 1500, u: 't' }); expect(readCo2('0', 't')).toBeNull(); expect(readCo2(3, 'toString')).toBeNull(); expect(co2FromHash(co2Hash({ n: 2.5, u: 'Mt' }))).toEqual({ n: 2.5, u: 'Mt' });
    for (const u of Object.keys(CO2_UNITS) as Co2Unit[]) { const h = co2CardHtml({ n: 300, u }, d); expect(h).toContain('y-line'); expect(h).not.toMatch(/undefined|NaN|Infinity| style=/); expect(co2Share({ n: 300, u }, d)).toMatch(/Try your own number:$/); expect(tonnes({ n: 1, u })).toBeGreaterThan(0); }
  });
});
describe('CO₂ in a story and a search', () => {
  it('reads the ways papers write it, and leaves coal, steel and waste alone', () => {
    expect(co2In('It would emit 2.5 million tonnes of CO2 a year.').map((f) => f.t)).toEqual([2.5e6]); expect(co2In('Emissions could reach 14,000 metric tons a year.').map((f) => f.t)).toEqual([14_000]); expect(co2In('That is 1.2 million tons of planet-warming gas.').map((f) => f.t)).toEqual([1.2e6]);
    for (const t of ['The plant burns 2 million tonnes of coal, raising emissions.', 'It needs 30,000 tons of steel.', 'Its carbon plan covers 5,000 tonnes of e-waste.', 'A 20-ton generator.']) expect(co2In(t), t).toEqual([]);
  });
  it('a note in an AI story, none in another; and the lookup fills in the converter', () => {
    const rd = readData(src), n = (t: string) => read(t, rd).paragraphs.flatMap((p) => p.notes).filter((x) => x.kind === 'size');
    expect(n('The data centre’s gas plant would emit 2.5 million tonnes of CO2 a year.')[0]!.text).toMatch(/^About what 540,000 US cars, driven for a year, give off\. That is 12% of what Microsoft/); expect(n('The cement works emits 2.5 million tonnes of CO2 a year.')).toEqual([]);
    expect(co2Asked('2 million tonnes of CO2')).toEqual({ n: 2, u: 'Mt' }); expect(co2Asked('co2')).toBeNull(); expect(find('500 tonnes of co2', src.answers as never).hits[0]!.href).toBe('/convert#n=500&u=t');
  });
  it('stays quick', () => { const t = performance.now(); co2In('1,234,567 tonnes of CO2 a year '.repeat(1500)); co2In('emissions '.repeat(4000)); co2In('1,'.repeat(20_000)); expect(performance.now() - t).toBeLessThan(400); });
});
