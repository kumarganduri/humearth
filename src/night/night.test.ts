import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { change, LIMIT, nightFloor, note, shiftOf, spreadOf, steady, testDutch, testIreland, testShift, yearFloor, type Night } from './floor';
import type { AnswersSource } from '../answers/types';
import { nightFiles } from './files';
import { findZones } from './find';
import { chartHtml, nightBody, nightData, sayZone, START_ZONE } from './page';
import { ZONES } from './zones';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, files = nightFiles(src), { us, ie } = files, d = nightData(files);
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
    expect(nightBody(files)).toContain('the method failed its own test');
  });
  it('has a control: Northern Ireland, with the same weather, went down', () => { expect(t.control).toBeLessThan(0); expect(t.floor).toBeGreaterThan(500); });
});

describe('the second attempt', () => {
  it('finds flat load added to waves, and tells it from waves that grew', () => {
    const hours = (add: number, k: number) => [1, 2, 11, 12].flatMap((month) => Array.from({ length: 30 * 24 }, (_, i) => ({ month, hour: i % 24, mw: add + k * (3000 + 1000 * Math.sin((i % 24) / 3.8) + (i % 7) * 40) })));
    const b = spreadOf(hours(0, 1))!, s = shiftOf(b, spreadOf(hours(700, 1.1))!);
    expect(s.shift).toBeCloseTo(700, 6); expect(s.stretch).toBeCloseTo(1.1, 6);
    expect(spreadOf(hours(0, 1).filter((h) => h.month !== 12))).toBeNull();
  });
  it('failed on Ireland, by more than the first, and the page says so', () => {
    const t = testShift(ie)!; expect(t.off).toBeGreaterThan(testIreland(ie).off);
    expect(nightBody(files)).toContain('it failed, and by more');
  });
  it('failed on the Netherlands too, though its last year came close by luck', () => {
    const t = testDutch(files.eu); expect(t.middle).toBeGreaterThan(1); expect(t.last).toBeLessThan(LIMIT);
    expect(new Set(t.rows.map((r) => Math.sign(r.mw))).size).toBe(2); // up and down, while the count only climbs
    expect(t.rows.every((r, i) => i === 0 || r.meters > t.rows[i - 1]!.meters)).toBe(true);
    expect(nightBody(files)).toContain('by luck');
  });
  it('the sealed recipe is the one that was signed', () => {
    expect(createHash('sha256').update(readFileSync('docs/sources/night-method-2.md')).digest('hex')).toBe(ie.shift!.print);
  });
});

describe('the page', () => {
  it('names every zone it shows, each once, and knows no zone the agency doesn’t', () => {
    expect(d.zones.length).toBeGreaterThan(55);
    const names = Object.values(ZONES).map((z) => z.name); expect(new Set(names).size).toBe(names.length);
    for (const id of Object.keys(ZONES)) expect(us.zones[id], id).toBeDefined();
    for (const [id, y] of Object.entries(us.zones)) if (y[d.since] && y[d.last] && y[d.since]!.mw >= 500 && y[d.since]!.nights >= 330) expect(ZONES[id], `${id} has no name`).toBeDefined();
    expect(d.zones.some((z) => z.id === START_ZONE)).toBe(true);
    expect(d.isles).toHaveLength(17); expect(d.isles[0]!.id).toBe('IE');
  });
  it('puts the rise in homes, at the size of a real home', () => {
    const w = (id: string) => [...d.zones, ...d.isles].find((x) => x.id === id)!.home!.mw * 1e6; // watts, day and night
    expect(w(START_ZONE)).toBeGreaterThan(1000); expect(w(START_ZONE)).toBeLessThan(1500);
    expect(w('GB')).toBeGreaterThan(250); expect(w('IE')).toBeLessThan(450);
    for (const z of d.isles) if (z.home) { expect(z.home.mw * 1e6, z.id).toBeGreaterThan(200); expect(z.home.mw * 1e6, z.id).toBeLessThan(700); }
    expect(sayZone(d.zones.find((x) => x.id === START_ZONE)!, d)).toMatch(/as much as about \d(\.\d)? million US homes use on average/);
  });
  it('never calls the floor an amount of data-centre electricity', () => {
    for (const z of d.zones) expect(sayZone(z, d)).not.toMatch(/data cent/i);
    expect(nightBody(files)).toContain('doesn’t use the floor to count data centres anywhere');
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
