// The ledger: every version of every headline number Hum has published, each with its code. It only grows. Pure.
//
//   answers ──> what each one stands for (verdict + the numbers in its result and its plain words)
//        same as its open lot ──> nothing happens, however much the wording changed
//        different ──> the open lot is closed (changed, or wrong when Hum published a correction for it), a new one opens
//
// Nobody writes in it. `npm run build:data` works it out from the answers and what is already published (scripts/lib/lots.ts),
// and a release stops when a number has no lot or a published code is missing (`missing`).

import { sha256 } from '../witness/merkle';
import type { AnswersSource, Stamp } from '../answers/types';
import { codeOf } from './code';

export type End = 'changed' | 'wrong' | 'gone';
export interface Lot {
  code: string; slug: string; from: string;
  /** The day it stopped being Hum's number, and why. `note`: the correction, word for word. */
  to?: string; end?: End; note?: string;
  /** What it stood for, in the words of the day it opened. */
  q: string; stamp?: Stamp; claim?: string; result: string; plain: string;
}
export type Answers = Pick<AnswersSource, 'answers' | 'corrections'>;

/** Every number in a text, as written but without the commas of thousands. */
export const numbersOf = (t: string): string[] => [...new Set(t.replace(/(\d)[,\u00a0\u2009\u202f](?=\d{3}(?!\d))/g, '$1').match(/\d+(?:\.\d+)?/g) ?? [])].sort();
type Facts = Pick<Lot, 'slug' | 'stamp' | 'result' | 'plain'>;
/** What a lot stands for. Reworded with the same verdict and numbers, it is the same lot. */
export const stands = (a: Facts) => JSON.stringify([a.slug, a.stamp ?? null, numbersOf(`${a.result} ${a.plain ?? ''}`)]);

export async function update(ledger: Lot[], src: Answers, today: string): Promise<Lot[]> {
  const out = ledger.map((l) => ({ ...l })), codes = new Set(out.map((l) => l.code)), now = new Map(src.answers.map((a) => [a.slug, a]));
  const close = (l: Lot, end: End) => {
    // A correction for this answer, made while the lot was open: Hum was wrong. (Not when the correction says the number
    // itself was right and the mistake was elsewhere on the page: a false recall is a false statement too.) Otherwise the world moved, or the source did.
    const c = (src.corrections ?? []).filter((x) => x.slug === l.slug && !x.numberStood && x.date > l.from && x.date <= today).sort((a, b) => b.date.localeCompare(a.date)), wrong = end === 'changed' && c.length > 0;
    Object.assign(l, { to: today, end: wrong ? 'wrong' : end, ...(wrong ? { note: c.filter((x) => x.date === c[0]!.date).map((x) => x.text).join('\n') } : {}) });
  };
  for (const l of out) if (!l.to) { const a = now.get(l.slug); if (!a) close(l, 'gone'); else if (stands(a) !== stands(l)) close(l, 'changed'); }
  const open = new Set(out.filter((l) => !l.to).map((l) => l.slug));
  for (const a of src.answers) {
    if (open.has(a.slug)) continue;
    // The number of lots before it is part of the code, so a number that changes back gets a new one. A clash tries again.
    const nth = out.filter((l) => l.slug === a.slug).length;
    let code = ''; for (let i = 0; !code || codes.has(code); i++) code = codeOf(await sha256(`${stands(a)}|${nth}|${i}`));
    codes.add(code);
    out.push({ code, slug: a.slug, from: today, q: a.q, ...(a.stamp ? { stamp: a.stamp, claim: a.heard! } : {}), result: a.result, plain: a.plain ?? '' }); // the first answers had no plain line yet
  }
  return out;
}

/** The lot an answer has now. */
export const openLots = (ledger: Lot[]): Map<string, Lot> => new Map(ledger.filter((l) => !l.to).map((l) => [l.slug, l]));

/** What is wrong with a ledger, in words. `published` is the one people already have codes from. */
export function auditLots(ledger: Lot[], src: Answers, published: Lot[] = []): string[] {
  const errs: string[] = [], codes = new Map<string, Lot>(), open = openLots(ledger);
  for (const l of ledger) {
    if (codes.has(l.code)) errs.push(`${l.code}: given out twice`); codes.set(l.code, l);
    if (l.to && (l.to < l.from || !l.end)) errs.push(`${l.code}: closed on ${l.to} without a reason, or before it opened`);
  }
  if (ledger.filter((l) => !l.to).length !== open.size) errs.push('an answer has two open lots');
  for (const a of src.answers) { const l = open.get(a.slug); if (!l) errs.push(`${a.slug}: its number has no lot. Run npm run build:data`); else if (stands(l) !== stands(a)) errs.push(`${a.slug}: its number changed and its lot didn’t. Run npm run build:data`); }
  // A code somebody may have in print has to answer for ever, and with the same words.
  for (const p of published) {
    const l = codes.get(p.code);
    if (!l) errs.push(`${p.code} (${p.slug}): published, and missing here`);
    else if (l.slug !== p.slug || stands(l) !== stands(p) || l.from !== p.from) errs.push(`${p.code} (${p.slug}): no longer stands for what it was published for`);
    else if (p.to && (l.to !== p.to || l.end !== p.end)) errs.push(`${p.code} (${p.slug}): was closed on ${p.to}, and that changed`);
  }
  return errs;
}

/** The number that took a lot's place, if any. */
export const heir = (l: Lot, ledger: Lot[]): Lot | null => (l.to ? ledger.find((x) => x.slug === l.slug && !x.to) ?? null : null);

export type State = 'holds' | End;
/** What to tell somebody who has this code. A lot that was closed only because Hum said more still holds: the verdict is the
 *  same and every number it stood for is there today. A recall that isn't one teaches people to ignore recalls. */
export function stateOf(l: Lot, ledger: Lot[]): State {
  if (!l.end || l.end !== 'changed') return l.end ?? 'holds';
  const h = heir(l, ledger), had = numbersOf(`${l.result} ${l.plain}`), has = new Set(h ? numbersOf(`${h.result} ${h.plain}`) : []);
  return h && h.stamp === l.stamp && had.length > 0 && had.every((n) => has.has(n)) ? 'holds' : 'changed';
}
