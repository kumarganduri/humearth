import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pickState, stateFacts, stateHtml, statesBody, statesData, stepOf, validateStates } from './states';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, all = stateFacts(src), d = statesData(src);
const of = (code: string) => all.find((f) => f.code === code)!;

describe('the rows copied from EPRI’s tables', () => {
  it('has all 50 states, 44 with a share', () => { expect(all).toHaveLength(50); expect(d.counted).toBe(44); expect(validateStates(src)).toEqual([]); });
  it('adds up to the report’s own US totals', () => {
    // 2026 update, Table 2, last line: 35,074 to 44,473 MW in 2024 and 56,057 to 132,499 MW in 2030.
    const sum = (k: 'mw24' | 'mw30', i: 0 | 1) => all.reduce((n, f) => n + (f[k]?.[i] ?? 0), 0);
    for (const [got, want] of [[sum('mw24', 0), 35074], [sum('mw24', 1), 44473], [sum('mw30', 0), 56057], [sum('mw30', 1), 132499]] as const) expect(Math.abs(got - want)).toBeLessThan(want * 0.001);
  });
  it('agrees with the answers that quote the same rows', () => {
    for (const [code, slug] of [['TX', 'texas'], ['OR', 'oregon'], ['NM', 'new-mexico'], ['NY', 'new-york'], ['MI', 'michigan'], ['IN', 'indiana'], ['OH', 'ohio'], ['VA', 'virginia']]) expect(src.answers.find((a) => a.slug === slug)!.answer, slug).toContain(`${of(code!).pct}%`);
  });
  it('reads Iowa’s misprint, and a dash as nothing', () => { expect(of('IA').mw24).toEqual([1530, 1866]); expect(of('AK').mw24).toBeUndefined(); expect(of('AK').mw30).toEqual([0, 0]); expect(of('WV').mw30).toBeUndefined(); });
  it('the build stops on a row that doesn’t fit', () => {
    const spoil = (f: (s: NonNullable<AnswersSource['states']>) => void) => { const c = structuredClone(src); f(c.states!); return validateStates(c).join('\n'); };
    expect(spoil((s) => { s.rows.IA!.share = '11.43%'; })).toContain('states[IA].share'); expect(spoil((s) => { s.rows.IA!.size = '1 2 3'; })).toContain('nine figures');
    expect(spoil((s) => { s.rows.IA!.size = '1 1 1 9 8 7 1 2 3'; })).toContain('out of order'); expect(spoil((s) => { delete s.rows.IA; })).toContain('IA is missing'); expect(spoil((s) => { s.rows.IA!.newer = ['nope', 'mi_uva']; })).toContain('newer');
  });
});
describe('a state’s card', () => {
  it('says the share, the rank and the sizes', () => { const t = stateHtml(of('IA'), d); for (const w of ['11.43%', 'number 4 of the 44', '1,530 to 1,866 MW', '1,530 to 3,366 MW', '6.2 TWh', '590,000 US homes']) expect(t).toContain(w); });
  it('warns where the older figure looks too low, and only there', () => { expect(stateHtml(of('IN'), d)).toContain('The 0.19% is probably too low for today'); for (const c of ['VA', 'TX', 'CA', 'IA']) expect(stateHtml(of(c), d), c).not.toContain('too low'); });
  it('gives the newer study where there is one', () => { expect(stateHtml(of('MN'), d)).toContain('A newer study says 1.2%,</b> and expects 9.1% by 2030'); expect(stateHtml(of('IA'), d)).not.toContain('newer study'); });
  it('links Hum’s own answer', () => { expect(stateHtml(of('NM'), d)).toContain('/q/new-mexico'); expect(stateHtml(of('GA'), d)).toContain('/q/georgia-bills'); expect(stateHtml(of('IA'), d)).not.toContain('/q/'); });
  it('says it has no figure, where it has none', () => { for (const c of ['WV', 'AK', 'DE']) { const t = stateHtml(of(c), d); expect(t).toContain('EPRI gives no share'); expect(t).not.toMatch(/undefined|NaN/); } });
  it('has a card for every state without a gap in it', () => { for (const f of all) expect(stateHtml(f, d), f.name).not.toMatch(/undefined|NaN|Infinity/); });
});
it('finds the state people mean', () => {
  const p = (t: string) => pickState(t, all)?.code ?? null;
  for (const [t, c] of [['iowa', 'IA'], ['IA', 'IA'], ['new-york', 'NY'], ['data centers in West Virginia', 'WV'], ['virginia', 'VA'], ['arkansas', 'AR'], ['kansas', 'KS'], ['north-dakota', 'ND'], ['Washington', 'WA'], ['washington dc', null], ['', null], ['<b>', null], ['ohiooo', null]] as const) expect(p(t), t).toBe(c);
});
it('the page has every state on the map and in the table, in steps that match', () => {
  const t = statesBody(src);
  for (const f of all) { expect(t).toContain(`href="#${f.slug}"`); expect(t).toContain(`<tr id="${f.slug}">`); }
  expect([0.5, 1, 2.9, 3, 6, 9.99, 10, 25].map(stepOf)).toEqual([0, 1, 1, 2, 3, 3, 4, 4]); expect(t).not.toMatch(/undefined|NaN/);
});
