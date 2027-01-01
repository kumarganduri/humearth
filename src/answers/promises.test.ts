import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dueMarkdown, dueSoon } from '../../scripts/lib/news';
import { calendarIcs, coming, due, isDue, promisesBody, settled } from './promises';
import { inWords } from './pure';
import { validateAnswersSource, validatePromises } from './schema';
import type { AnswersSource, PromiseEntry } from './types';

const real = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const quote = (q: string) => ({ publisher: 'The Company', quote: q, url: 'https://a.example/x', retrieved: '2026-12-27', kind: 'company_claim', checked: 'page' });
const base: PromiseEntry = { id: 'plant-restart', who: 'The Company', what: 'It said the plant would restart in 2027.', kind: 'promise', said: '2024-09', due: '2027-12-31', dueWords: 'in 2027', status: 'open', slug: real.answers[0]!.slug, cites: ['p'], watch: 'the regulator’s page' };
const src = (...promises: PromiseEntry[]): AnswersSource => ({ ...real, sources: { ...real.sources, p: quote('we will restart the plant in 2027'), o: quote('the plant restarted on 3 March 2028, producing 835 megawatts') } as never, promises });
const errs = (p: Partial<PromiseEntry>) => validatePromises(src({ ...base, ...p }), new Set(real.answers.map((a) => a.slug)));
const done: Partial<PromiseEntry> = { status: 'late', outcome: 'It restarted in March 2028, at 835 megawatts.', outcomeDate: '2028-03-03', cites: ['p', 'o'] };

describe('the docket’s rules', () => {
  it('takes a promise with a date and a quote, and an outcome with a second one', () => { expect(errs({})).toEqual([]); expect(errs(done)).toEqual([]); });
  it('stops the build on a missing date, a false day, or an outcome nobody said', () => {
    expect(errs({ due: '2027-02-31' }).join()).toContain('a real day');
    expect(errs({ due: 'soon' }).join()).toContain('a real day');
    expect(errs({ due: '2024-01-01' }).join()).toContain('after the day it is due');
    expect(errs({ status: 'missed' }).join()).toContain('what happened');
    expect(errs({ ...done, cites: ['p'] }).join()).toContain('each need a quote');
    expect(errs({ outcome: 'It restarted.' }).join()).toContain('only when the day has come');
    expect(errs({ ...done, outcome: 'It restarted, at 900 megawatts.' }).join()).toContain('900 is not in any of its quotes');
    expect(errs({ slug: 'nope', cites: ['zz'] }).join()).toMatch(/unknown answer[\s\S]*unknown source/);
    expect(validatePromises(src(base, base), new Set([base.slug])).join()).toContain('used twice');
  });
  it('the real docket holds', () => { expect(validateAnswersSource(real)).toEqual([]); });
});

describe('the page', () => {
  it('moves a promise to the top by itself once its day has passed, and never calls it broken', () => {
    const s = src(base);
    expect([isDue(base, '2027-12-31'), isDue(base, '2028-01-01')]).toEqual([false, true]);
    expect([coming(s, '2027-12-31').length, due(s, '2028-01-01').length]).toEqual([1, 1]);
    const late = promisesBody(s, '2028-01-01');
    expect(late).toContain('The day has come (1)');
    expect(late).not.toMatch(/broken|failed|lied/i);
    expect(settled(src({ ...base, ...done }))).toHaveLength(1);
  });
  it('links a date that moved to its new one, both ways', () => {
    const old: PromiseEntry = { ...base, ...done, id: 'old', status: 'changed', then: ['new'] }, next: PromiseEntry = { ...base, id: 'new', due: '2029-12-31', dueWords: 'by the last day' };
    const html = promisesBody(src(old, next), '2028-04-01');
    expect(html).toContain('<b>The new date:</b> <a href="#new">by the last day</a>');
    expect(html).toContain('<b>The date before this one:</b> <a href="#old">in 2027</a>');
    const bad = (p: Partial<PromiseEntry>) => validatePromises(src({ ...old, ...p }, next), new Set([base.slug])).join();
    expect(bad({})).toBe('');
    expect(bad({ then: ['gone'] })).toContain('unknown promise');
    expect(bad({ then: ['old'] })).toContain('must be due later');
  });
  it('says how far off a day is', () => { expect([-3, 0, 1, 5, 30, 200, 1500].map(inWords)).toEqual(['the day has come', 'today', 'tomorrow', 'in 5 days', 'in 4 weeks', 'in 7 months', 'in about 4 years']); });
});

describe('the calendar', () => {
  it('is valid: CRLF, no line over 75 bytes, whole days, escaped text', () => {
    const s = src({ ...base, who: 'Smith, Jones; Co', what: `It said 2027 — ${'ü'.repeat(120)}, then more; and \\ more.` }), ics = calendarIcs(s, '2026-12-27');
    const lines = ics.split('\r\n');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    for (const l of lines) expect(new TextEncoder().encode(l).length, l).toBeLessThanOrEqual(75);
    const flat = ics.replaceAll('\r\n ', '');
    expect(flat).toContain('SUMMARY:Due: Smith\\, Jones\\; Co');
    expect(flat).toContain('DTSTART;VALUE=DATE:20271231\r\nDTEND;VALUE=DATE:20280101');
    expect(flat).toContain('ü'.repeat(120));
  });
  it('holds only what is still to come', () => { expect(calendarIcs(src({ ...base, ...done }), '2026-12-27')).not.toContain('BEGIN:VEVENT'); });
});

it('no answer says "next year": it is read in another one', () => {
  const stale = /\b(?:next|this|last) (?:year|month|week|summer|winter|spring|autumn)\b|\ba year ago\b|\bearlier this\b|\blater this\b/i, bad: string[] = [];
  for (const a of real.answers) for (const [k, v] of Object.entries(a)) if (!['keys', 'heard'].includes(k)) for (const m of JSON.stringify(v).match(new RegExp(stale, 'gi')) ?? []) bad.push(`${a.slug}.${k}: ${m}`);
  for (const p of real.promises ?? []) for (const f of [p.what, p.outcome, p.dueWords, p.watch]) if (f && stale.test(f)) bad.push(`promises ${p.id}: ${f}`);
  expect(bad).toEqual([]);
});

it('the weekly check lists what is due, and what nobody settled', () => {
  const s = src(base, { ...base, id: 'soon', due: '2027-01-05' }, { ...base, id: 'past', due: '2026-12-01' });
  expect(dueSoon(s, '2026-12-28').map((p) => p.id)).toEqual(['past', 'soon']);
  expect(dueMarkdown(dueSoon(s, '2026-12-28'))).toContain('2026-12-01 (passed) `past`');
  expect(dueMarkdown([])).toBe('');
});
