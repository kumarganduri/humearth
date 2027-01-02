// Validation for data/sources/answers.source.json. The build fails on any problem, so an answer can never
// show a number that isn't in one of its quotes or in one of Hum's checked sums.
//
//   sources ── quote, https, date, kind ─┐
//   calcs ──── expr evaluates to result ─┼─> number pool per answer ─> every number a reader sees must be in it
//   answers ── cites / calcs / links ────┘

import { leadErrors } from './lead';
import { headErrors } from './heads';
import { validateEurope } from './europe';
import { validateStates } from './states';
import { CATEGORIES, MISSING_STATUS, PROVENANCE, STAMPS, TRACE_LINKS, type Answer, type AnswersSource, type Calc } from './types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Unit conversions a calc may use without a quote. Each is a definition, not a measurement:
 * 1000 (k), 3600 (seconds per hour), 1e6/1e9/1e12 (M/G/T), 52 and 365 (weeks and days in a year), 100 (per cent),
 * 3785 (millilitres in a US gallon, 3,785.41 by definition), 325851 (US gallons in an acre-foot).
 */
export const CONVERSIONS = [1000, 3600, 1e6, 1e9, 1e12, 52, 365, 100, 3785, 325851, 1.609, 0.0929]; // ..., ml in a US gallon, US gallons in an acre-foot, km in a mile, m² in a square foot

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Every number in a piece of text, with thousands separators read through ("5,250" and the IEA's "1 200" with a
 *  narrow or no-break space). An ordinary space never joins numbers, so "2024 415" stays two. */
export function numbersIn(text: string): number[] {
  return (text.replace(/(\d)[,\u00a0\u2009\u202f](?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** The numbers in a calc expression, reading 18e9 as one number. */
export function exprNumbers(expr: string): number[] {
  return (expr.match(/\d+(?:\.\d+)?(?:e\d+)?/g) ?? []).map(Number);
}

/** Arithmetic only: digits, + - * / ( ) . e and spaces. */
export function evaluate(expr: string): number {
  if (!/^[\d.+\-*/()e\s]+$/.test(expr)) throw new Error(`calc expr has characters other than arithmetic: ${expr}`);
  return Function(`"use strict"; return (${expr});`)() as number;
}

const close = (a: number, b: number, tol = 0.02) => (b === 0 ? Math.abs(a) < 1e-12 : Math.abs(a - b) / Math.abs(b) <= tol);

/** All the reader-visible text of an answer, labelled so an error says where. */
export function visibleText(a: Answer): [where: string, text: string][] {
  const out: [string, string][] = [
    ['q', a.q], ['result', a.result], ['reveal', a.reveal], ['answer', a.answer], ['world', a.world], ['share', a.share],
  ];
  if (a.plain) out.push(['plain', a.plain]);
  if (a.heard) out.push(['heard', a.heard]);
  if (a.why) out.push(['why', a.why]);
  a.dontknow.forEach((d, i) => out.push([`dontknow[${i}]`, d]));
  // Wrong options are shown as wrong, so only the right one asserts a number.
  if (a.guess) { out.push(['guess.prompt', a.guess.prompt]); const r = a.guess.options[a.guess.right]; if (r) out.push([`guess.options[${a.guess.right}]`, r]); }
  if (a.points) { out.push(['points.title', a.points.title]); a.points.items.forEach((p, i) => out.push([`points.items[${i}]`, `${p.label} ${p.how}`])); }
  if (a.range) out.push(['range', `${a.range.what} ${a.range.claimWhat}`]);
  return out;
}

function validateSources(src: AnswersSource): string[] {
  const errs: string[] = [];
  if (!isObj(src.sources)) return ['sources: missing'];
  for (const [k, s] of Object.entries(src.sources)) {
    const key = `sources.${k}`;
    if (!isObj(s)) { errs.push(`${key}: must be an object`); continue; }
    if (!str(s.publisher)) errs.push(`${key}.publisher: required`);
    if (!str(s.quote)) errs.push(`${key}.quote: required`);
    if (!str(s.url) || !/^https:\/\//.test(s.url)) errs.push(`${key}.url: must be https`);
    if (!str(s.retrieved) || !DATE.test(s.retrieved)) errs.push(`${key}.retrieved: YYYY-MM-DD`);
    if (!PROVENANCE.includes(s.kind as never)) errs.push(`${key}.kind: one of ${PROVENANCE.join(', ')}`);
    if (s.kind === 'dataset' ? s.checked !== 'dataset' : s.checked !== 'page') errs.push(`${key}.checked: "page" (or "dataset" for a data row): quotes are read on the page itself, never a search summary`);
  }
  return errs;
}

/** Numbers a calc's expr may use: anything in any quote, any other calc's result, and the unit conversions. */
function validateCalcs(src: AnswersSource): string[] {
  const errs: string[] = [];
  if (!isObj(src.calcs)) return ['calcs: missing'];
  const quoted = Object.values(src.sources ?? {}).flatMap((s) => [...numbersIn(s.quote), ...numbersIn(s.publisher)]);
  const results = Object.values(src.calcs).map((c) => (c as Calc).result);
  const allowed = [...quoted, ...results, ...CONVERSIONS];
  for (const [k, c] of Object.entries(src.calcs)) {
    const key = `calcs.${k}`;
    if (!isObj(c) || !str(c.text) || !str(c.expr) || typeof c.result !== 'number') { errs.push(`${key}: text, expr and numeric result required`); continue; }
    const assumed = Object.keys(c.assume ?? {}).map(Number);
    for (const [n, why] of Object.entries(c.assume ?? {})) {
      if (!str(why)) errs.push(`${key}.assume.${n}: say what the assumption is`);
      if (!numbersIn(c.text).some((x) => close(x, Number(n), 1e-9))) errs.push(`${key}.assume.${n}: an assumption must be shown in the text readers see`);
    }
    let v: number;
    try { v = evaluate(c.expr); } catch (e) { errs.push(`${key}: ${(e as Error).message}`); continue; }
    if (!close(v, c.result)) errs.push(`${key}: ${c.expr} = ${v}, not ${c.result}`);
    for (const n of exprNumbers(c.expr)) if (![...allowed, ...assumed].some((a) => close(a, n, 1e-9))) errs.push(`${key}: ${n} in "${c.expr}" isn't in any quote, calc result or unit conversion`);
  }
  return errs;
}

/** The numbers an answer may show: its cited quotes (and publisher lines), its calcs, and 1. */
export function numberPool(a: Answer, src: AnswersSource): number[] {
  const pool = [1];
  for (const k of a.cites) { const s = src.sources[k]; if (s) pool.push(...numbersIn(s.quote), ...numbersIn(s.publisher)); }
  for (const k of a.calcs) { const c = src.calcs[k]; if (c) pool.push(...numbersIn(c.text), c.result); }
  return pool;
}

const inPool = (n: number, pool: number[]) => pool.some((p) => close(p, n, 1e-9));

function validateAnswer(a: Answer, src: AnswersSource, slugs: Set<string>, rungs: Set<string>): string[] {
  const key = `answers[${isObj(a) && str(a.slug) ? a.slug : '?'}]`;
  if (!isObj(a)) return [`${key}: must be an object`];
  const errs: string[] = [];
  const need = (f: keyof Answer) => { if (!str(a[f])) errs.push(`${key}.${f}: required`); };
  (['slug', 'q', 'result', 'reveal', 'answer', 'world', 'share', 'plain'] as const).forEach(need);
  // The plain line is for everyone: no energy units, no long sentences, no dashes doing a sentence's work.
  if (str(a.plain)) {
    if (/\b[kMGT]?Wh\b|\b[MG]W\b|\bgCO|\bkWh\b/.test(a.plain)) errs.push(`${key}.plain: no energy units (Wh, kWh, TWh, MW, GW); use an everyday comparison`);
    if (a.plain.length > 220) errs.push(`${key}.plain: ${a.plain.length} characters; keep it under 220`);
    if (/[—–] /.test(a.plain) || a.plain.includes(' — ')) errs.push(`${key}.plain: no dashes`);
  }
  if (str(a.slug) && !SLUG.test(a.slug)) errs.push(`${key}.slug: lowercase words joined by hyphens`);
  // The day the answer first went on Hum: What’s new and the feed are ordered by it.
  if (!str(a.added) || !DATE.test(a.added) || Number.isNaN(Date.parse(a.added))) errs.push(`${key}.added: the day it was added, YYYY-MM-DD`);
  else if (str(src.launch) && a.added < src.launch) errs.push(`${key}.added: ${a.added} is before the launch (${src.launch})`);
  if (a.searched !== undefined && (!str(a.searched) || !DATE.test(a.searched) || Number.isNaN(Date.parse(a.searched)) || a.searched < a.added)) errs.push(`${key}.searched: the day Hum last searched for what it says is not published, YYYY-MM-DD, not before it was added`);
  if (a.news !== undefined && (!str(a.news) || !DATE.test(a.news) || Number.isNaN(Date.parse(a.news)) || a.news < a.added)) errs.push(`${key}.news: the day it was last checked for news, YYYY-MM-DD, not before it was added`);
  if (!CATEGORIES.includes(a.cat)) errs.push(`${key}.cat: unknown category`);
  if (a.type === 'claim') {
    if (!STAMPS.includes(a.stamp!)) errs.push(`${key}.stamp: one of ${STAMPS.join(', ')}`);
    if (!str(a.heard) || !str(a.heardFrom)) errs.push(`${key}: a claim needs heard and heardFrom`);
  } else if (a.type === 'how-much') {
    if (a.stamp) errs.push(`${key}.stamp: only claims get a verdict stamp`);
    const g = a.guess;
    if (!g || !str(g.prompt) || !Array.isArray(g.options) || g.options.length !== 4 || !Number.isInteger(g.right) || g.right < 0 || g.right > 3) errs.push(`${key}.guess: prompt, 4 options and a right index required`);
  } else errs.push(`${key}.type: claim | how-much`);
  if (str(a.answer)) errs.push(...headErrors(a.answer, a.heads, key));
  if (!Array.isArray(a.chips)) errs.push(`${key}.chips: array required`);
  if (!Array.isArray(a.dontknow) || a.dontknow.length === 0) errs.push(`${key}.dontknow: say what nobody knows yet`);
  if (typeof a.you !== 'boolean') errs.push(`${key}.you: boolean required`);
  if (!isObj(a.next)) errs.push(`${key}.next: deeper, bigger, closer required`);
  else for (const k of ['deeper', 'bigger', 'closer'] as const) {
    if (!slugs.has(a.next[k])) errs.push(`${key}.next.${k}: no answer "${a.next[k]}"`);
    else if (a.next[k] === a.slug) errs.push(`${key}.next.${k}: links to itself`);
  }
  if (a.rung !== undefined && !rungs.has(a.rung)) errs.push(`${key}.rung: no ladder rung "${a.rung}"`);
  if (!Array.isArray(a.cites) || a.cites.length === 0) return [...errs, `${key}.cites: at least one source`];
  for (const k of a.cites) if (!src.sources[k]) errs.push(`${key}.cites: unknown source "${k}"`);
  if (!Array.isArray(a.calcs)) return [...errs, `${key}.calcs: array required`];
  for (const k of a.calcs) if (!src.calcs[k]) errs.push(`${key}.calcs: unknown calc "${k}"`);
  if (!errs.length) errs.push(...leadErrors(a, src.sources, src.calcs).map((e) => `${key}.${e}`));
  if (errs.length) return errs;

  const pool = numberPool(a, src);
  for (const [where, text] of visibleText(a)) {
    for (const n of numbersIn(text)) if (!inPool(n, pool)) errs.push(`${key}.${where}: ${n} is not in any of its quotes or sums`);
  }
  const valueFrom = (where: string, v: number, source: string) => {
    if (!a.cites.includes(source)) return errs.push(`${key}.${where}: source "${source}" isn't in cites`);
    if (!inPool(v, pool)) errs.push(`${key}.${where}: ${v} is not in any of its quotes or sums`);
  };
  a.points?.items.forEach((p, i) => valueFrom(`points.items[${i}]`, p.value, p.source));
  if (a.range) { valueFrom('range.low', a.range.low, a.range.source); valueFrom('range.high', a.range.high, a.range.source); valueFrom('range.claim', a.range.claim, a.range.source); }
  return errs;
}

/** /missing: each card names an office and a source, says what came back with a date, and shows no number without a quote. */
/** Old forecasts: every number in one of its quotes, or in `scope`'s conversion written out in full. */
export function validateForecasts(src: AnswersSource): string[] {
  const list = src.forecasts as unknown;
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ['forecasts: a list'];
  const errs: string[] = [], ids = new Set<string>();
  list.forEach((x, i) => {
    const key = `forecasts[${isObj(x) && str(x.id) ? x.id : i}]`;
    if (!isObj(x) || !isObj(x.actual)) return errs.push(`${key}: must be an object with an actual`);
    if (!str(x.id) || !SLUG.test(x.id)) errs.push(`${key}.id: lower-case words joined by hyphens`);
    else if (ids.has(x.id)) errs.push(`${key}.id: used twice`);
    else ids.add(x.id);
    for (const f of ['who', 'place', 'what'] as const) if (!str(x[f])) errs.push(`${key}.${f}: required`);
    if (!str(x.actual.by)) errs.push(`${key}.actual.by: who measured or estimated it`);
    for (const f of ['who', 'what', 'scope', 'why']) if (str(x[f]) && /[A-Za-z]'[A-Za-z]/.test(x[f] as string)) errs.push(`${key}.${f}: a straight apostrophe; Hum’s own words use ’`);
    if (!['TWh', 'GWh', 'MW', '%'].includes(x.unit as string)) errs.push(`${key}.unit: TWh, GWh, MW or %`);
    if (!str(x.said) || !/^\d{4}(-\d{2}){0,2}$/.test(x.said)) errs.push(`${key}.said: when, YYYY-MM-DD, YYYY-MM or YYYY`);
    if (!(typeof x.for === 'number' && Number.isInteger(x.for) && x.for >= Number(String(x.said).slice(0, 4)))) errs.push(`${key}.for: a year, not before it was said`);
    const cites = Array.isArray(x.cites) ? (x.cites as string[]) : [];
    if (cites.length < 2) errs.push(`${key}.cites: the forecast and the outcome each need a quote`);
    for (const k of cites) if (!src.sources?.[k]) errs.push(`${key}.cites: unknown source "${k}"`);
    if (x.saidSo !== undefined && !(isObj(x.saidSo) && ['high', 'low'].includes(x.saidSo.mark as string) && cites.includes(x.saidSo.source as string))) errs.push(`${key}.saidSo: high or low, and one of its own quotes`);
    const pool = [1, x.for as number, ...numbersIn(String(x.said).replaceAll('-', ' ')), ...cites.flatMap((k) => { const s = src.sources?.[k]; return s ? [...numbersIn(s.quote), ...numbersIn(s.publisher)] : []; })];
    const sums = str(x.scope) ? numbersIn(x.scope) : [];
    const has = (n: number) => [...pool, ...sums].some((p) => close(p, n, 1e-9));
    for (const [name, o] of [['', x], ['actual.', x.actual]] as const) {
      const v = ['low', 'mid', 'value', 'high'].map((f) => o[f]).filter((n) => n !== undefined);
      if (!v.length || v.some((n) => typeof n !== 'number' || !(n > 0))) errs.push(`${key}.${name}low/mid/high: numbers above zero`);
      else if (v.some((n, j) => j > 0 && (n as number) < (v[j - 1] as number))) errs.push(`${key}.${name}low, mid, high: in order`);
      for (const n of v) if (typeof n === 'number' && !has(n)) errs.push(`${key}.${name}${n} is not in any of its quotes, nor worked out in scope`);
    }
    // A conversion in scope has to start from a number in a quote.
    if (sums.length && !sums.some((n) => pool.some((p) => close(p, n, 1e-9)))) errs.push(`${key}.scope: starts from no number in its quotes`);
    for (const f of ['what', 'why'] as const) for (const n of str(x[f]) ? numbersIn(x[f] as string) : []) if (!has(n)) errs.push(`${key}.${f}: ${n} is not in any of its quotes`);
  });
  return errs;
}
const PROMISE_KINDS = ['promise', 'goal', 'rule', 'order', 'forecast'], PROMISE_STATUS = ['open', 'kept', 'late', 'missed', 'changed', 'dropped', 'no-word'];
const realDay = (d: string) => DATE.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
/** The docket: no date, no quote or no evidence for an outcome, no build. */
export function validatePromises(src: AnswersSource, slugs: Set<string>): string[] {
  const list = src.promises as unknown;
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ['promises: a list'];
  const errs: string[] = [], ids = new Set<string>();
  list.forEach((x, i) => {
    const key = `promises[${isObj(x) && str(x.id) ? x.id : i}]`;
    if (!isObj(x)) return errs.push(`${key}: must be an object`);
    if (!str(x.id) || !SLUG.test(x.id)) errs.push(`${key}.id: lower-case words joined by hyphens`);
    else if (ids.has(x.id)) errs.push(`${key}.id: used twice`);
    else ids.add(x.id);
    for (const f of ['who', 'what', 'dueWords'] as const) if (!str(x[f])) errs.push(`${key}.${f}: required`);
    for (const f of ['who', 'what', 'dueWords', 'outcome', 'watch']) if (str(x[f]) && /[A-Za-z]'[A-Za-z]/.test(x[f] as string)) errs.push(`${key}.${f}: a straight apostrophe; Hum’s own words use ’`);
    if (!PROMISE_KINDS.includes(x.kind as string)) errs.push(`${key}.kind: one of ${PROMISE_KINDS.join(', ')}`);
    if (!PROMISE_STATUS.includes(x.status as string)) errs.push(`${key}.status: one of ${PROMISE_STATUS.join(', ')}`);
    if (!str(x.slug) || !slugs.has(x.slug)) errs.push(`${key}.slug: unknown answer "${x.slug}"`);
    if (!str(x.due) || !DATE.test(x.due) || Number.isNaN(Date.parse(x.due)) || !realDay(x.due)) errs.push(`${key}.due: a real day, YYYY-MM-DD`);
    if (!str(x.said) || !/^\d{4}(-\d{2}){0,2}$/.test(x.said)) errs.push(`${key}.said: when, YYYY-MM-DD, YYYY-MM or YYYY`);
    else if (str(x.due) && x.said.slice(0, 10) > x.due) errs.push(`${key}.said: after the day it is due`);
    const cites = Array.isArray(x.cites) ? (x.cites as string[]) : [];
    if (!cites.length) errs.push(`${key}.cites: at least one source`);
    for (const k of cites) if (!src.sources?.[k]) errs.push(`${key}.cites: unknown source "${k}"`);
    if (x.status === 'open') { for (const f of ['outcome', 'outcomeDate'] as const) if (x[f] !== undefined) errs.push(`${key}.${f}: only when the day has come`); }
    else {
      if (!str(x.outcome)) errs.push(`${key}.outcome: what happened`);
      if (x.status !== 'no-word' && (!str(x.outcomeDate) || !/^\d{4}-\d{2}(-\d{2})?$/.test(x.outcomeDate))) errs.push(`${key}.outcomeDate: when it was known, YYYY-MM-DD or YYYY-MM`);
      if (x.status !== 'no-word' && cites.length < 2) errs.push(`${key}.cites: the promise and what happened each need a quote`);
    }
    const day = (d: unknown) => (str(d) ? numbersIn(d.replaceAll('-', ' ')) : []);
    const pool = [1, ...day(x.due), ...day(x.said), ...day(x.outcomeDate), ...cites.flatMap((k) => { const s = src.sources?.[k]; return s ? [...numbersIn(s.quote), ...numbersIn(s.publisher)] : []; })];
    for (const f of ['what', 'dueWords', 'outcome'] as const) for (const n of str(x[f]) ? numbersIn(x[f] as string) : []) if (!pool.some((p) => close(p, n, 1e-9))) errs.push(`${key}.${f}: ${n} is not in any of its quotes`);
    if (x.then !== undefined) {
      if (!Array.isArray(x.then) || !x.then.length) errs.push(`${key}.then: a list of promise ids`);
      else for (const id of x.then) { const to = list.find((y) => isObj(y) && y.id === id); if (!to) errs.push(`${key}.then: unknown promise "${id}"`); else if (!str(to.due) || !str(x.due) || to.due <= x.due) errs.push(`${key}.then: ${id} must be due later`); }
      if (x.status === 'open' || x.status === 'kept') errs.push(`${key}.then: only when the date moved`);
    }
  });
  return errs;
}
/** /traced: every step has a date and a quote, in order, and no number that isn't in its chain's quotes or sums. */
export function validateTraces(src: AnswersSource, slugs: Set<string>): string[] {
  const list = src.traces as unknown;
  if (list === undefined) return [];
  if (!Array.isArray(list)) return ['traces: a list'];
  const errs: string[] = [], ids = new Set<string>();
  list.forEach((x, i) => {
    const key = `traces[${isObj(x) && str(x.id) ? x.id : i}]`;
    if (!isObj(x)) return errs.push(`${key}: must be an object`);
    if (!str(x.id) || !SLUG.test(x.id)) errs.push(`${key}.id: lower-case words joined by hyphens`);
    else if (ids.has(x.id)) errs.push(`${key}.id: used twice`);
    else ids.add(x.id);
    if (!str(x.heard) || !/^“.+”$/.test(x.heard)) errs.push(`${key}.heard: the number as people say it, in “quotation marks”`);
    for (const f of ['short', 'now'] as const) if (!str(x[f])) errs.push(`${key}.${f}: required`);
    if (!str(x.slug) || !slugs.has(x.slug)) errs.push(`${key}.slug: unknown answer "${x.slug}"`);
    const steps = Array.isArray(x.steps) ? (x.steps as unknown[]) : [];
    if (steps.length < 2) return errs.push(`${key}.steps: at least two`);
    const cites = [...steps.flatMap((s) => (isObj(s) && Array.isArray(s.cites) ? (s.cites as string[]) : [])), ...(Array.isArray(x.nowCites) ? (x.nowCites as string[]) : [])], calcs = Array.isArray(x.calcs) ? (x.calcs as string[]) : [];
    for (const k of cites) if (!src.sources?.[k]) errs.push(`${key}: unknown source "${k}"`);
    for (const c of calcs) if (!src.calcs?.[c]) errs.push(`${key}.calcs: unknown sum "${c}"`);
    const pool = [1, ...cites.flatMap((k) => { const s = src.sources?.[k]; return s ? [...numbersIn(s.quote), ...numbersIn(s.publisher)] : []; }), ...calcs.flatMap((k) => { const c = src.calcs?.[k]; return c ? [c.result, ...numbersIn(c.text)] : []; })];
    const texts: [string, unknown][] = [['heard', x.heard], ['short', x.short], ['now', x.now]];
    let before = '';
    steps.forEach((s, j) => {
      const k = `steps[${j}]`;
      if (!isObj(s)) return errs.push(`${key}.${k}: must be an object`);
      for (const f of ['who', 'said'] as const) if (!str(s[f])) errs.push(`${key}.${k}.${f}: required`);
      if (!TRACE_LINKS.includes(s.link as never) || (s.link === 'start') !== (j === 0)) errs.push(`${key}.${k}.link: “start” for the first step and only there; then ${TRACE_LINKS.slice(1).join(', ')}`);
      if (s.from !== undefined && !(Number.isInteger(s.from) && (s.from as number) >= 0 && (s.from as number) < j && ['proven', 'likely'].includes(s.link as string))) errs.push(`${key}.${k}.from: the number of an earlier step, for a step that is proven or likely`);
      if (!Array.isArray(s.cites) || !s.cites.length) errs.push(`${key}.${k}.cites: at least one quote`);
      if (!str(s.date) || !/^\d{4}(-\d{2}){0,2}$/.test(s.date)) errs.push(`${key}.${k}.date: YYYY-MM-DD, YYYY-MM or YYYY`);
      else { const n = Math.min(before.length, s.date.length); if (before && s.date.slice(0, n) < before.slice(0, n)) errs.push(`${key}.${k}.date: before the step above it`); before = s.date; pool.push(...numbersIn(s.date.replaceAll('-', ' '))); }
      texts.push([`${k}.who`, s.who], [`${k}.said`, s.said], [`${k}.change`, s.change]);
    });
    for (const [f, t] of texts) { if (!str(t)) continue; if (/[A-Za-z]'[A-Za-z]/.test(t)) errs.push(`${key}.${f}: a straight apostrophe; Hum’s own words use ’`); for (const n of numbersIn(t)) if (!pool.some((p) => close(p, n, 1e-9))) errs.push(`${key}.${f}: ${n} is not in any of its quotes or sums`); }
  });
  return errs;
}
/** Water yardsticks: each equals its sum, each number in a note is in a quote or a sum, and each site's figure stands beside its name in the quote. */
export function validateWater(src: AnswersSource): string[] {
  const w = src.water as unknown, errs: string[] = [];
  if (!isObj(w) || !Array.isArray(w.yardsticks) || !isObj(w.sites) || !Array.isArray(w.sites.mgal)) return ['water: yardsticks and sites required'];
  for (const k of ['pool', 'family', 'golf', 'google']) if (!w.yardsticks.some((y) => isObj(y) && y.key === k)) errs.push(`water.yardsticks: "${k}" is missing`);
  for (const y of src.water.yardsticks) {
    const s = src.sources[y.source], c = src.calcs[y.calc], key = `water[${y.key}]`;
    if (!s || !c) { errs.push(`${key}: a known source and sum`); continue; }
    if (!close(c.result, y.l, 1e-6)) errs.push(`${key}.l: must equal its sum (${c.result})`);
    for (const n of numbersIn(y.note)) if (![...numbersIn(s.quote), ...numbersIn(s.publisher), ...numbersIn(c.text)].some((p) => close(p, n, 1e-9))) errs.push(`${key}.note: ${n} is not in its quote or sum`);
  }
  const s = src.sources[src.water.sites.source], parts = s?.quote.split(' … ') ?? [];
  if (parts.length !== src.water.sites.mgal.length) errs.push('water.sites: one part of the quote for each site');
  for (const [name, m] of src.water.sites.mgal) if (!parts.some((p) => p.startsWith(name.split(',')[0]!) && numbersIn(p.split(' ').at(-1)!).includes(m))) errs.push(`water.sites: ${name} ${m} is not in the quote`);
  return errs;
}

/** CO₂ yardsticks: each is in its quote or equals its sum, and so is every number in its note. */
export function validateCo2(src: AnswersSource): string[] {
  const y = (src.co2 as unknown as { yardsticks?: unknown } | undefined)?.yardsticks; if (!Array.isArray(y)) return ['co2: yardsticks required'];
  const errs: string[] = [];
  for (const k of ['car', 'person', 'flight', 'microsoft']) if (!src.co2.yardsticks.some((x) => x.key === k)) errs.push(`co2: "${k}" is missing`);
  for (const x of src.co2.yardsticks) {
    const s = src.sources[x.source], c = x.calc ? src.calcs[x.calc] : null, key = `co2[${x.key}]`; if (!s || (x.calc && !c)) { errs.push(`${key}: a known source, and a known sum`); continue; }
    const pool = [...numbersIn(s.quote), ...numbersIn(s.publisher), ...(c ? [c.result, ...numbersIn(c.text)] : [])];
    if (c ? !close(c.result, x.t, 1e-6) : !pool.some((p) => close(p, x.t, 1e-9))) errs.push(`${key}.t: not in its quote, and not its sum`);
    for (const n of numbersIn(x.note)) if (!pool.some((p) => close(p, n, 1e-9))) errs.push(`${key}.note: ${n} is not in its quote or sum`);
  }
  return errs;
}

export function validateMissing(src: AnswersSource, slugs: Set<string>): string[] {
  const m = src.missing as unknown;
  if (m === undefined) return [];
  if (!isObj(m) || !isObj(m.laws) || !Array.isArray(m.numbers)) return ['missing: laws and numbers required'];
  const errs: string[] = [], ids = new Set<string>();
  const cited = (key: string, list: unknown) => {
    if (!Array.isArray(list) || !list.length) errs.push(`${key}.cites: at least one source`);
    for (const k of Array.isArray(list) ? list : []) if (!src.sources?.[k as string]) errs.push(`${key}.cites: unknown source "${k}"`);
  };
  for (const [id, l] of Object.entries(m.laws)) {
    if (!isObj(l) || !str(l.name) || !str(l.deadline)) errs.push(`missing.laws.${id}: name and deadline`);
    else cited(`missing.laws.${id}`, l.cites);
  }
  m.numbers.forEach((x, i) => {
    const key = `missing[${isObj(x) && str(x.id) ? x.id : i}]`;
    if (!isObj(x)) return errs.push(`${key}: must be an object`);
    if (!str(x.id) || !SLUG.test(x.id)) errs.push(`${key}.id: lower-case words joined by hyphens`);
    else if (ids.has(x.id)) errs.push(`${key}.id: used twice`);
    else ids.add(x.id);
    for (const f of ['where', 'what', 'holder', 'known'] as const) if (!str(x[f])) errs.push(`${key}.${f}: required`);
    if (!MISSING_STATUS.includes(x.status as never)) errs.push(`${key}.status: one of ${MISSING_STATUS.join(', ')}`);
    if (!str(x.slug) || !slugs.has(x.slug)) errs.push(`${key}.slug: unknown answer "${x.slug}"`);
    if (x.searched !== undefined && (!str(x.searched) || !DATE.test(x.searched) || Number.isNaN(Date.parse(x.searched)))) errs.push(`${key}.searched: the day Hum last looked for it, YYYY-MM-DD`);
    cited(key, x.cites);
    for (const c of Array.isArray(x.calcs) ? x.calcs : []) if (!src.calcs?.[c as string]) errs.push(`${key}.calcs: unknown sum "${c}"`);
    const open = x.status === 'open', back = !open && x.status !== 'waiting';
    if (!open && (!str(x.date) || !/^\d{4}-\d{2}(-\d{2})?$/.test(x.date))) errs.push(`${key}.date: when, YYYY-MM-DD or YYYY-MM`);
    if (back && !str(x.happened)) errs.push(`${key}.happened: what came back`);
    if (x.status === 'released' && !str(x.figure)) errs.push(`${key}.figure: the number that came out`);
    if (x.status === 'waiting' && (!str(x.url) || !/^https:/.test(x.url) || !str(x.due) || !DATE.test(x.due))) errs.push(`${key}: a waiting request needs its public page (url) and its last day (due)`);
    // A letter on a card that isn't open would send the same office a second request.
    if (open !== (x.ask !== undefined)) errs.push(`${key}.ask: a request on an open card, and on no other`);
    if (isObj(x.ask)) {
      const a = x.ask;
      for (const f of ['who', 'subject', 'letter'] as const) if (!str(a[f])) errs.push(`${key}.ask.${f}: required`);
      if (!str(a.law) || !isObj((m.laws as Record<string, unknown>)[a.law])) errs.push(`${key}.ask.law: unknown law "${a.law}"`);
      for (const f of ['page', 'site'] as const) if ((f === 'page' || a[f] !== undefined) && (!str(a[f]) || !/^https:\/\//.test(a[f] as string))) errs.push(`${key}.ask.${f}: an https address`);
      if (str(a.letter) && !(a.lang ? /\[[^\]]{3,40}\]\s*$/ : /\[Your name\]/).test(a.letter)) errs.push(`${key}.ask.letter: leave "[Your name]" (in the letter’s language) for the person who sends it`);
      if ((a.language === undefined) !== (a.english === undefined) || (a.language === undefined) !== (a.lang === undefined)) errs.push(`${key}.ask: a letter in another language needs language, lang and english`);
    }
    const pool = [1, ...(Array.isArray(x.cites) ? x.cites : []).flatMap((k) => { const s = src.sources?.[k as string]; return s ? [...numbersIn(s.quote), ...numbersIn(s.publisher)] : []; }),
      ...(Array.isArray(x.calcs) ? x.calcs : []).flatMap((k) => { const c = src.calcs?.[k as string]; return c ? [c.result, ...numbersIn(c.text)] : []; })];
    if (isObj(x.ask)) {
      const law = (m.laws as Record<string, { deadline?: string; cites?: string[] }>)[x.ask.law as string], legal = [...pool, ...(law?.cites ?? []).flatMap((k) => numbersIn(src.sources?.[k]?.quote ?? ''))];
      for (const [f, t] of [['ask.who', x.ask.who], ['ask.fee', x.ask.fee], ['ask.refusal', x.ask.refusal], ['law.deadline', law?.deadline]] as const) for (const n of str(t) ? numbersIn(t) : []) if (!legal.some((p) => close(p, n, 1e-9))) errs.push(`${key}.${f}: ${n} is not in any quote of the card or its law`);
    }
    for (const f of ['what', 'known', 'figure', 'happened'] as const) for (const n of str(x[f]) ? numbersIn(x[f] as string) : []) if (!pool.some((p) => close(p, n, 1e-9))) errs.push(`${key}.${f}: ${n} is not in any of its quotes or sums`);
  });
  return errs;
}

export function validateAnswersSource(input: unknown): string[] {
  if (!isObj(input)) return ['answers source: must be an object'];
  const src = input as unknown as AnswersSource;
  const errs = [...validateSources(src), ...validateCalcs(src)];
  if (!Array.isArray(src.ladder) || src.ladder.length < 2) errs.push('ladder: at least two rungs');
  if (!Array.isArray(src.answers) || src.answers.length === 0) return [...errs, 'answers: at least one'];
  if (!str(src.launch) || !DATE.test(src.launch)) errs.push('launch: YYYY-MM-DD');
  const slugs = new Set<string>();
  for (const a of src.answers) {
    if (isObj(a) && str(a.slug)) { if (slugs.has(a.slug)) errs.push(`answers[${a.slug}]: duplicate slug`); slugs.add(a.slug); }
  }
  if (src.corrections !== undefined && !Array.isArray(src.corrections)) errs.push('corrections: must be a list');
  (Array.isArray(src.corrections) ? src.corrections : []).forEach((c, i) => {
    const key = `corrections[${i}]`;
    if (!isObj(c)) return errs.push(`${key}: must be an object`);
    if (!str(c.date) || !DATE.test(c.date) || Number.isNaN(Date.parse(c.date))) errs.push(`${key}.date: the day it was fixed, YYYY-MM-DD`);
    else if (str(src.launch) && c.date < src.launch) errs.push(`${key}.date: ${c.date} is before the launch (${src.launch})`);
    if (!str(c.text)) errs.push(`${key}.text: say what was wrong and what the site says now`);
    if (c.slug !== undefined && !slugs.has(c.slug)) errs.push(`${key}.slug: unknown answer "${c.slug}"`);
    if (c.page !== undefined && (!str(c.page) || !/^\/[a-z0-9./#-]*$/.test(c.page) || !str(c.pageName))) errs.push(`${key}.page: a path on this site ("/about") with a pageName`);
    if ((c.slug === undefined) === (c.page === undefined)) errs.push(`${key}: name the answer (slug) or the page (page, pageName), not both`);
  });
  errs.push(...validateWater(src), ...validateCo2(src));
  errs.push(...validateMissing(src, slugs));
  errs.push(...validateStates(src));
  errs.push(...validateEurope(src));
  errs.push(...validateTraces(src, slugs));
  errs.push(...validatePromises(src, slugs));
  errs.push(...validateForecasts(src));
  if (src.glossary !== undefined && !Array.isArray(src.glossary)) errs.push('glossary: must be a list');
  const termIds = new Set<string>();
  (Array.isArray(src.glossary) ? src.glossary : []).forEach((g, i) => {
    const key = `glossary[${isObj(g) && str(g.id) ? g.id : i}]`;
    if (!isObj(g)) return errs.push(`${key}: must be an object`);
    if (!str(g.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(g.id)) errs.push(`${key}.id: lower-case words joined by hyphens`);
    else if (termIds.has(g.id)) errs.push(`${key}.id: used twice`);
    else termIds.add(g.id);
    if (!str(g.term)) errs.push(`${key}.term: the word or unit`);
    if (!str(g.plain)) errs.push(`${key}.plain: what it means, in plain words`);
    if (g.see !== undefined && !Array.isArray(g.see)) errs.push(`${key}.see: a list of answer slugs`);
    for (const s of Array.isArray(g.see) ? g.see : []) if (!slugs.has(s)) errs.push(`${key}.see: unknown answer "${s}"`);
  });
  const rungs = new Set((src.ladder ?? []).map((r) => r.key));
  (src.ladder ?? []).forEach((r, i) => {
    const key = `ladder[${r.key ?? i}]`;
    if (!str(r.key) || !str(r.label) || !str(r.note) || typeof r.wh !== 'number' || r.wh <= 0) return errs.push(`${key}: key, label, note and wh > 0 required`);
    const s = src.sources[r.source];
    if (!s) return errs.push(`${key}.source: unknown "${r.source}"`);
    const pool = [...numbersIn(s.quote), ...(r.calc && src.calcs[r.calc] ? [src.calcs[r.calc]!.result] : [])];
    if (r.calc && !src.calcs[r.calc]) errs.push(`${key}.calc: unknown "${r.calc}"`);
    if (!r.calc && !inPool(r.wh, pool)) errs.push(`${key}.wh: ${r.wh} isn't in its quote; give a calc that converts it`);
    if (r.calc && src.calcs[r.calc] && !close(src.calcs[r.calc]!.result, r.wh, 1e-9)) errs.push(`${key}.wh: must equal calc ${r.calc} (${src.calcs[r.calc]!.result})`);
    for (const n of numbersIn(r.note)) if (!inPool(n, [...pool, ...numbersIn(s.publisher), ...(r.calc ? numbersIn(src.calcs[r.calc]?.text ?? '') : [])])) errs.push(`${key}.note: ${n} is not in its quote or sum`);
  });
  for (const a of src.answers ?? []) {
    if (!a.local) continue;
    const key = `answers[${a.slug}].local`, l = a.local, c = src.calcs[l.calc];
    if (!c) { errs.push(`${key}.calc: unknown "${l.calc}"`); continue; }
    if (!(a.calcs ?? []).includes(l.calc)) errs.push(`${key}.calc: "${l.calc}" isn't one of the answer's sums`);
    if (!(l.toKwh === 1 || CONVERSIONS.includes(l.toKwh))) errs.push(`${key}.toKwh: a unit conversion (1, 1000, 1e6, 1e9 ...)`);
    if (l.as !== 'homes' && l.as !== 'share') errs.push(`${key}.as: "homes" or "share"`);
    for (const n of numbersIn(l.what ?? '')) if (!inPool(n, numbersIn(c.text))) errs.push(`${key}.what: ${n} isn't in the sum's text`);
  }
  (src.homes ?? []).forEach((h, i) => {
    const key = `homes[${h.country ?? i}]`;
    if (!str(h.country) || !str(h.label) || !str(h.year) || !Array.isArray(h.langs) || !h.langs.length || typeof h.kwh !== 'number' || h.kwh <= 0) return errs.push(`${key}: country, langs, label, year and kwh > 0 required`);
    const s = src.sources[h.source];
    if (!s) return errs.push(`${key}.source: unknown "${h.source}"`);
    if (h.calc && !src.calcs[h.calc]) return errs.push(`${key}.calc: unknown "${h.calc}"`);
    const pool = [...numbersIn(s.quote), ...(h.calc ? [src.calcs[h.calc]!.result] : [])];
    if (!inPool(h.kwh, pool)) errs.push(`${key}.kwh: ${h.kwh} isn't in its quote or sum`);
    for (const n of numbersIn(h.label)) errs.push(`${key}.label: no numbers in the label (${n})`);
  });
  if (!Array.isArray(src.deck) || src.deck.length === 0) errs.push('deck: at least one card');
  else for (const s of src.deck) if (!slugs.has(s)) errs.push(`deck: no answer "${s}"`);
  for (const s of src.today ?? []) if (!slugs.has(s)) errs.push(`today: no answer "${s}"`);
  if (src.today && src.today.length < 2) errs.push('today: at least two cards');
  for (const a of src.answers) errs.push(...validateAnswer(a, src, slugs, rungs));
  return errs;
}
