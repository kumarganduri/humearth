import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { about, pickState, stateFacts, stateHtml, statesBody, statesData, stateSays, stepOf, validateStates } from './states';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, all = stateFacts(src), d = statesData(src);
const of = (code: string) => all.find((f) => f.code === code)!;

describe('the shares measured off EPRI’s chart', () => {
  it('agree with what EPRI says in words', () => {
    // Its summary: Virginia 39-57% by 2030, the only state over 20% today; the US 4-5% today, 9-17% by 2030; eight states over 20% by 2030 in the middle case.
    expect(src.sources.st_va!.quote).toContain('39-57%'); expect(of('VA').by30!.map(Math.round)).toEqual([39, 57]);
    expect(all.filter((f) => f.mid! > 20).map((f) => f.code)).toEqual(['VA']);
    const [lo, hi, lo30, hi30] = src.states!.us; expect([Math.round(lo!), Math.round(hi!), Math.round(lo30!), Math.round(hi30!)]).toEqual([4, 5, 9, 17]);
    for (const c of ['VA', 'OR', 'IA', 'NE', 'NV', 'WY', 'AZ', 'IN']) expect(of(c).by30![1], c).toBeGreaterThan(20);
  });
  it('cover 48 states', () => { expect(all).toHaveLength(50); expect(d.counted).toBe(48); expect(all.filter((f) => !f.now).map((f) => f.code)).toEqual(['AK', 'HI']); expect(validateStates(src)).toEqual([]); });
});
describe('the rows copied from EPRI’s tables', () => {
  it('add up to the report’s own US totals', () => {
    // 2026 update, Table 2, last line: 35,074 to 44,473 MW in 2024 and 56,057 to 132,499 MW in 2030.
    const sum = (k: 'mw24' | 'mw30', i: 0 | 1) => all.reduce((n, f) => n + (f[k]?.[i] ?? 0), 0);
    for (const [got, want] of [[sum('mw24', 0), 35074], [sum('mw24', 1), 44473], [sum('mw30', 0), 56057], [sum('mw30', 1), 132499]] as const) expect(Math.abs(got - want)).toBeLessThan(want * 0.001);
  });
  it('agree with the answers that quote the same rows', () => {
    for (const [code, slug] of [['TX', 'texas'], ['OR', 'oregon'], ['NM', 'new-mexico'], ['NY', 'new-york'], ['MI', 'michigan'], ['IN', 'indiana'], ['OH', 'ohio'], ['VA', 'virginia']]) expect(src.answers.find((a) => a.slug === slug)!.answer, slug).toContain(`${of(code!).pct23}%`);
  });
  it('read Iowa’s misprint, and a dash as nothing', () => { expect(of('IA').mw24).toEqual([1530, 1866]); expect(of('AK').mw24).toBeUndefined(); expect(of('WV').mw30).toBeUndefined(); });
  it('the build stops on a row that doesn’t fit', () => {
    const spoil = (f: (s: NonNullable<AnswersSource['states']>) => void) => { const c = structuredClone(src); f(c.states!); return validateStates(c).join('\n'); };
    expect(spoil((s) => { s.rows.IA!.share = '11.43%'; })).toContain('states[IA].share'); expect(spoil((s) => { s.rows.IA!.size = '1 2 3'; })).toContain('nine figures'); expect(spoil((s) => { s.rows.IA!.chart = '9 8 1 2'; })).toContain('states[IA].chart');
    expect(spoil((s) => { s.rows.IA!.size = '1 1 1 9 8 7 1 2 3'; })).toContain('out of order'); expect(spoil((s) => { delete s.rows.IA; })).toContain('IA is missing'); expect(spoil((s) => { s.rows.IA!.newer = ['nope', 'mi_uva']; })).toContain('newer');
  });
});
describe('a state’s card', () => {
  it('says the share, the range, the rank and 2030', () => { const t = stateHtml(of('IA'), d); for (const w of ['about 14%', '13.8% to 14.7%', 'number 3 of the 48', '21% to 32%', '1,530 to 1,866 MW', '11.43%']) expect(t).toContain(w); });
  it('never ranks the small ones', () => { const t = stateHtml(of('IN'), d); expect(t).toContain('under 1%'); expect(t).toContain('10% to 28%'); expect(t).not.toContain('is number'); });
  it('keeps the older report’s figure apart', () => { expect(stateHtml(of('ND'), d)).toMatch(/about 6\.\d%/); expect(stateHtml(of('ND'), d)).toContain('You may see <b>15.42%</b> quoted'); });
  it('gives the other study where there is one', () => { expect(stateHtml(of('MN'), d)).toContain('Another study says 1.2% now,</b> and 9.1% by 2030'); expect(stateHtml(of('IA'), d)).not.toContain('Another study'); });
  it('links Hum’s own answer', () => { expect(stateHtml(of('NM'), d)).toContain('/q/new-mexico'); expect(stateHtml(of('GA'), d)).toContain('/q/georgia-bills'); expect(stateHtml(of('UT'), d)).not.toContain('/q/'); });
  it('has a card for every state without a gap in it', () => { for (const f of all) { expect(stateHtml(f, d), f.name).not.toMatch(/undefined|NaN|Infinity|>null/); expect(stateSays(f), f.name).not.toMatch(/undefined|NaN/); } for (const c of ['AK', 'HI']) expect(stateHtml(of(c), d)).toContain('leaves out'); });
});
it('finds the state people mean', () => {
  const p = (t: string) => pickState(t, all)?.code ?? null;
  for (const [t, c] of [['iowa', 'IA'], ['IA', 'IA'], ['new-york', 'NY'], ['data centers in West Virginia', 'WV'], ['virginia', 'VA'], ['arkansas', 'AR'], ['kansas', 'KS'], ['north-dakota', 'ND'], ['Washington', 'WA'], ['washington dc', null], ['', null], ['<b>', null], ['ohiooo', null]] as const) expect(p(t), t).toBe(c);
});
it('the page has every state on the map and in the table, in steps that match', () => {
  const t = statesBody(src);
  for (const f of all) { expect(t).toContain(`href="#row-${f.slug}"`); expect(t).toContain(`<tr id="row-${f.slug}">`); }
  expect([0.5, 1, 2.9, 3, 6, 9.99, 10, 25].map(stepOf)).toEqual([0, 1, 1, 2, 3, 3, 4, 4]); expect([0.9, 1, 6.45, 9.9, 18.6].map(about)).toEqual(['under 1%', 'about 1%', 'about 6.5%', 'about 9.9%', 'about 19%']); expect(t).not.toMatch(/undefined|NaN/);
});
