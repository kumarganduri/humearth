import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { after, afterLine, changeHtml, changes, scaleLine, type ChangeKey } from './change';
import { yearCompare } from './year';
import type { AnswersSource } from '../answers/types';
import type { Constants, Usage } from '../footprint/types';

const c = JSON.parse(readFileSync('public/data/constants.json', 'utf8')) as Constants;
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const { burgerKg } = yearCompare(src);
const u = (q: number, p: number, v: number): Usage => ({ questionsPerDay: q, picturesPerWeek: p, videosPerWeek: v });

describe('what would change it most', () => {
  it('offers only what this person does, biggest saving first', () => {
    expect(changes(u(4, 0, 0), c).map((x) => x.key)).toEqual(['questions']);
    expect(changes(u(20, 3, 1), c).map((x) => x.key)[0]).toBe('videos');
    expect(changes(u(0, 0, 0), c)).toEqual([]);
  });
  it('one video a week outweighs half of twenty questions a day', () => {
    const [first, ...rest] = changes(u(20, 3, 1), c);
    expect(first!.savedWh).toBeGreaterThan(rest.reduce((a, x) => a + x.savedWh, 0));
  });
  it('switched on together they add up, and the line says what the year becomes', () => {
    expect(after(u(20, 3, 2), ['videos', 'questions'])).toEqual(u(10, 3, 0));
    expect(afterLine(u(20, 0, 1), ['videos'], c)).toMatch(/^Your year would be [\d.]+ kWh instead of [\d.]+ kWh: \d+% less\.$/);
    expect(afterLine(u(20, 0, 1), [], c)).toBe('Switch one on to see what it changes.');
    expect(afterLine(u(0, 0, 1), ['videos'], c)).toMatch(/^Your year would be nothing instead of/);
  });
  it('half is half, for odd numbers too, and the burger line follows the switches', () => {
    for (const [v, k] of [[u(0, 3, 0), 'pictures'], [u(0, 5, 0), 'pictures'], [u(3, 0, 0), 'questions'], [u(7, 0, 0), 'questions']] as [Usage, ChangeKey][]) expect(afterLine(v, [k], c), JSON.stringify(v)).toMatch(/: 50% less\.$/);
    expect(changeHtml(u(4, 0, 0), [], c, burgerKg)).toContain('All of it together makes'); expect(changeHtml(u(4, 0, 0), ['questions'], c, burgerKg)).toMatch(/What is left makes about [\d.]+ .*about 62 times as much/); expect(changeHtml(u(1, 0, 0), ['questions'], c, burgerKg)).not.toContain('What is left');
  });
  it('puts the whole year next to one burger, whichever is bigger', () => {
    expect(scaleLine(u(4, 0, 0), c, burgerKg)).toMatch(/one burger makes about 6\.8 kg of CO₂e: about 31 times as much\.$/);
    expect(scaleLine(u(100, 50, 20), c, burgerKg)).toMatch(/so your year is about [\d.]+ burgers\.$/);
    expect(scaleLine(u(0, 0, 0), c, burgerKg)).toBe('');
  });
  it('never breaks, for any week', () => {
    for (const q of [0, 1, 4, 100]) for (const p of [0, 1, 7]) for (const v of [0, 1, 9]) for (const on of [[], ['videos'], ['videos', 'pictures', 'questions']] as ChangeKey[][])
      expect(changeHtml(u(q, p, v), on, c, burgerKg)).not.toMatch(/NaN|undefined|Infinity|style=|-\d/);
  });
});
