import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { change, LIMIT, nightFloor, note, steady, testIreland, yearFloor, type IrelandNight, type Night, type UsNight } from './floor';
import type { AnswersSource } from '../answers/types';
import { findZones } from './find';
import { chartHtml, nightBody, nightData, sayZone, START_ZONE } from './page';
import { ZONES } from './zones';

const us = JSON.parse(readFileSync('data/night/us.json', 'utf8')) as UsNight, ie = JSON.parse(readFileSync('data/night/ireland.json', 'utf8')) as IrelandNight, ladder = (JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource).ladder, d = nightData(us, ladder);
const year = (mw: (i: number) => number, n = 365): Night[] => Array.from({ length: n }, (_, i) => ({ day: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), hours: Array(6).fill(mw(i)) as number[] }));

describe('the recipe', () => {
  it('takes the lowest three hours in a row, and refuses a night with a hole in it', () => {
    expect(nightFloor([900, 600, 300, 300, 300, 900])).toBe(300);
    expect(nightFloor([100, 900, 900, 100, 900, 900])).toBeCloseTo(1900 / 3); // three low hours apart are not a quiet stretch
    for (const bad of [[1, 2, 3, 4, 5], [1, 2, undefined, 4, 5, 6], [1, 2, 0, 4, 5, 6], [1, 2, NaN, 4, 5, 6], []]) expect(nightFloor(bad), String(bad)).toBeNull();
  });
  it('averages the 20 quietest nights, and faults in the data don’t count as quiet', () => {
    expect(yearFloor(year((i) => 1000 + i))).toEqual({ mw: 1010, nights: 365 });
    const faulty = year((i) => (i < 30 ? 5 : 1000 + i)); // a month of broken readings
    expect(yearFloor(faulty)!.mw).toBeGreaterThan(1000);
    expect(yearFloor(year(() => 1000, 40))).toBeNull();
  });
  it('finds a steady new load to the megawatt, whatever the weather does on other nights', () => {
    const weather = (i: number) => 5000 + 3000 * Math.abs(Math.sin(i / 58)); // hot summers, cold winters
    const before = yearFloor(year(weather))!.mw, after = yearFloor(year((i) => weather(i) + 750))!.mw;
    expect(after - before).toBe(750);
  });
  it('compares only years that are complete', () => {
    expect(change({ 2022: { mw: 100, nights: 365 }, 2026: { mw: 150, nights: 355 } }, 2022, 2026)).toEqual({ mw: 50, pct: 50 });
    expect(change({ 2022: { mw: 100, nights: 219 }, 2026: { mw: 150, nights: 355 } }, 2022, 2026)).toBeNull();
  });
  it('one octave is twice the power', () => { expect(note(2000, 1000)).toBe(120); expect(steady(8760, 2025)).toBe(1000); });
});

describe('the test on Ireland', () => {
  const t = testIreland(ie);
  it('failed, and the page says so', () => {
    expect(t.off).toBeGreaterThan(LIMIT);
    expect(t.passed).toBe(false);
    expect(nightBody(us, ie, ladder)).toContain('the method failed its own test');
  });
  it('has a control: Northern Ireland, with the same weather, went down', () => { expect(t.control).toBeLessThan(0); expect(t.floor).toBeGreaterThan(500); });
});

describe('the page', () => {
  it('names every zone it shows, each once, and knows no zone the agency doesn’t', () => {
    expect(d.zones.length).toBeGreaterThan(55);
    const names = Object.values(ZONES).map((z) => z.name); expect(new Set(names).size).toBe(names.length);
    for (const id of Object.keys(ZONES)) expect(us.zones[id], id).toBeDefined();
    for (const [id, y] of Object.entries(us.zones)) if (y[d.since] && y[d.last] && y[d.since]!.mw >= 500 && y[d.since]!.nights >= 330) expect(ZONES[id], `${id} has no name`).toBeDefined();
    expect(d.zones.some((z) => z.id === START_ZONE)).toBe(true);
  });
  it('puts the rise in homes, at the size of a real home', () => {
    expect(d.home * 1e6).toBeGreaterThan(1000); expect(d.home * 1e6).toBeLessThan(1500); // watts, day and night
    expect(sayZone(d.zones.find((x) => x.id === START_ZONE)!, d)).toMatch(/as much as about \d(\.\d)? million US homes use on average/);
  });
  it('never calls the floor an amount of data-centre electricity', () => {
    for (const z of d.zones) expect(sayZone(z, d)).not.toMatch(/data cent/i);
    expect(nightBody(us, ie, ladder)).toContain('doesn’t use the floor to count data centres anywhere');
  });
  it('draws columns from zero, so twice the height is twice the power', () => {
    const z = d.zones.find((x) => x.id === START_ZONE)!, h = [...chartHtml(z).matchAll(/height="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(h).toHaveLength(z.years.length);
    z.years.forEach(([, v], i) => expect(h[i]! / h.at(-1)!).toBeCloseTo(v / z.years.at(-1)![1], 2));
  });
  it('finds a place as people type it', () => {
    const top = (q: string) => findZones(q, d.zones)[0]?.name;
    expect([top('omaha'), top('Ashburn'), top('houston'), top('silicon valley'), top('new york city'), top('ohio')]).toEqual(['Omaha, Nebraska', 'Virginia (Dominion)', 'Houston and the Texas coast', 'Northern California', 'New York City', 'Ohio, West Virginia and around (AEP)']);
    expect([findZones('seattle', d.zones), findZones('', d.zones), findZones('<b>', d.zones)]).toEqual([[], [], []]);
  });
});
