import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { afterHtml, endHtml, ending, endingMine, friendFromHash, fromStep, guessBody, guessHash, guessData, guessRounds, guessShare, guessWords, judge, missWords, radius, R_MAX, STEPS, toStep, waiting } from './guess';
import { dotScale } from './pure';
import type { AnswersSource } from './types';

const read = <T>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T;
const src = read<AnswersSource>('data/sources/answers.source.json');
const text = read<{ values: { textPromptWh: { low: number; mid: number; high: number } } }>('public/data/constants.json').values.textPromptWh;
const countries = read<{ countries: { name: string; demandTWh: number }[] }>('public/data/countries.json').countries;
const next = read<{ metrics: { electricity: { years: { year: number; mid: { value: number; kind: string } }[] } } }>('public/data/series.json').metrics.electricity.years.find((y) => y.year === 2030)!.mid;
const rounds = guessRounds(guessData(src, { countries, question: { low: text.low, mid: text.mid, high: text.high }, next: next.value }));
const [one, all, future] = rounds as [typeof rounds[0], typeof rounds[0], typeof rounds[0]];

describe('three guesses: the sizes', () => {
  it('come from the data, not from here', () => {
    expect(one.truth).toBe(src.ladder.find((r) => r.key === 'question')!.wh);
    expect(one.anchor).toBe(src.ladder.find((r) => r.key === 'phone')!.wh);
    expect([one.low, one.high]).toEqual([text.low, text.high]);
    expect(all.truth).toBe(src.ladder.find((r) => r.key === 'all')!.wh);
    expect(all.anchor / 1e12).toBeCloseTo(countries.find((c) => c.name === 'Sweden')!.demandTWh, 6);
    expect(future.anchor).toBe(all.truth);
    expect(future.truth).toBe(next.value * 1e12);
    expect(next.kind).toBe('published');
  });
  it('are drawn by area: four times the electricity is twice as wide', () => {
    expect(radius(100, 100)).toBe(R_MAX);
    expect(radius(25, 100)).toBeCloseTo(R_MAX / 2);
  });
  it('the slider reaches the real size from both sides, and goes there and back', () => {
    for (const r of rounds) {
      expect(r.min).toBeLessThan(r.low / 2); expect(r.max).toBeGreaterThan(r.high * 2);
      expect(fromStep(r, 0)).toBeCloseTo(r.min); expect(fromStep(r, STEPS) / r.max).toBeCloseTo(1);
      expect(fromStep(r, toStep(r, r.truth)) / r.truth).toBeGreaterThan(0.98); expect(fromStep(r, toStep(r, r.truth)) / r.truth).toBeLessThan(1.02);
      expect(judge(r, waiting(r)).miss).not.toBe('right'); // the starting size gives nothing away
    }
  });
});

describe('three guesses: the words', () => {
  it('say a size the way people do', () => {
    expect(guessWords(one, one.anchor)).toBe('one phone charge');
    expect(guessWords(one, one.anchor * 3)).toBe('3 phone charges');
    expect(guessWords(one, one.anchor * 0.02)).toBe('2% of a phone charge');
    expect(guessWords(all, all.anchor)).toBe('as much as Sweden');
    expect(guessWords(future, future.anchor * 2)).toBe('2 times today');
  });
  it('judge a guess: anything inside the published range is right', () => {
    for (const wh of [text.low, text.mid, 1, text.high]) expect(missWords(one, wh)).toBe('about right');
    expect(missWords(one, one.truth * 100)).toBe('100 times too big');
    expect(missWords(all, all.truth / 4)).toBe('4 times too small');
    expect(missWords(future, future.truth * 1.5)).toBe('1.5 times too big');
  });
  it('sum up this visitor’s own guesses, in every combination, and never claim to know anyone else’s', () => {
    const pick = (r: typeof one, m: string) => (m === 'high' ? r.high * 3 : m === 'low' ? r.low / 3 : r.truth);
    const seen = new Set<string>();
    for (const a of ['high', 'low', 'right']) for (const b of ['high', 'low', 'right']) for (const c of ['high', 'low', 'right']) {
      const g = [pick(one, a), pick(all, b), pick(future, c)], e = ending(rounds, g);
      seen.add(e);
      expect(`${e} ${endHtml(rounds, g)} ${guessShare(rounds, g)}`).not.toMatch(/most people|everyone thinks|undefined|NaN|Infinity/);
      expect(endingMine(rounds, g)).not.toMatch(/\b[Yy]ou/);
      if (a === 'high' && b === 'low') expect(e).toBe('You blamed yourself too much, and the whole too little.');
      if (a === 'high' && b !== 'low') expect(e).toBe('One question is smaller than you thought.');
      if (a === 'right' && b === 'right' && c === 'right') expect(e).toBe('You see it clearly.');
    }
    expect(seen.size).toBe(7);
  });
  it('sharing says how far off, and gives no answer away', () => {
    const s = guessShare(rounds, [one.truth * 180, all.truth / 9, future.truth * 2]);
    expect(s).toBe('I guessed how much electricity AI and data centres use. One question: 180 times too big. Every data centre: 9 times too small. In 2030: 2 times too big. How far off are you?');
    expect(s).not.toMatch(/Wh|France|Sweden|phone/);
  });
  it('a friend’s link carries their guesses, and nothing else gets in', () => {
    const g = [one.truth * 100, all.truth / 4, future.truth * 2], f = friendFromHash(guessHash(rounds, g), rounds)!;
    f.forEach((x, i) => { expect(x / g[i]!).toBeGreaterThan(0.95); expect(x / g[i]!).toBeLessThan(1.05); });
    expect(endHtml(rounds, g, f)).toContain('Your friend: ');
    expect(endHtml(rounds, g)).not.toContain('Your friend');
    for (const bad of ['', '#vs=1.2', '#vs=1.2.3.4', '#vs=700.1.1', '#vs=a.b.c', '#vs=<b>.1.1']) expect(friendFromHash(bad, rounds), bad).toBeNull();
  });
  it('each reveal names its source page, and the page reads with scripts off', () => {
    for (const r of rounds) expect(afterHtml(r, r.anchor, false)).toContain(`href="${r.href}"`);
    const html = guessBody(rounds);
    expect(html).toContain('<noscript>');
    for (const r of rounds) expect(html).toContain(r.title);
    expect(html).not.toMatch(/\sstyle=/);
  });
});

describe('one scale', () => {
  it('a 1 mm dot against a circle: area is electricity, so the width goes with the square root', () => {
    expect(dotScale(1, 1e12)).toEqual({ km: 1, miles: 0.62 });
    expect(dotScale(0.34, 485e12)).toEqual({ km: 38, miles: 23 });
  });
  it('closes the game with this game’s own two figures', () => {
    const { km } = dotScale(rounds[0]!.truth, rounds[1]!.truth);
    expect(endHtml(rounds, rounds.map((r) => r.truth))).toContain(`a circle ${km} km (`);
  });
});
