// The Witness: what the pages Hum quotes said, week by week, in a log that only grows.
//
//   every quote, every week ──> a line: address, fingerprint of the words, what the check saw, when it was last found
//        ──> one root for the whole check ──┐
//   what changed since the check before ────┴──> a checkpoint that also holds the id of the one before it
//   Rewrite any line, date or change and its checkpoint no longer adds up; rewrite the checkpoint and every later one
//   breaks. An outside clock (RFC 3161) signs each checkpoint's id, so the whole chain can't be made up later either.

import { merkleRoot, sha256 } from './merkle';
import { exact } from './words';

export const fingerprint = (words: string) => sha256(exact(words));

export type Status = 'found' | 'changed' | 'missing' | 'down' | 'saved';
/** What one check saw of one quote. `q` is the fingerprint of `words` (`exact` in words.ts). */
export interface Look { where: string; url: string; q: string; seen: Status; words: string }
/** A line of the log: that, and what the checks so far add up to. `state` is the last thing seen on a page that could be read. */
export interface Line extends Look { first: string; last: string | null; found: number; state: Status }
/** `root` covers every line, `changes` every event written down in this check. */
export interface Checkpoint { n: number; date: string; count: number; root: string; changes: string; prev: string; id: string }
export interface WitnessEvent { date: string; n: number; kind: 'first' | 'changed' | 'gone' | 'back' | 'dropped'; where: string; url: string; q: string; /** The words Hum had written down, kept here for good: Hum's own files may move on to the new ones. */ was?: string; /** For 'changed': the nearest words now on the page, at most 60. */ now?: string }
export interface Witness { checkpoints: Checkpoint[]; events: WitnessEvent[]; lines: Line[] }

export const EMPTY: Witness = { checkpoints: [], events: [], lines: [] };
export const START = '0'.repeat(64);

export const lineText = (l: Line) => JSON.stringify([l.where, l.url, l.q, l.seen, l.first, l.last, l.found, l.state]);
const eventText = (e: WitnessEvent) => JSON.stringify([e.date, e.n, e.kind, e.where, e.url, e.q, e.was ?? null, e.now ?? null]);
export const changesOf = (events: WitnessEvent[]) => merkleRoot(events.map(eventText));
/** The same words on the same page are the same quote, wherever Hum keeps them. */
const key = (l: Pick<Look, 'url' | 'q'>) => `${l.url}\n${l.q}`;
const byKey = (a: Look, b: Look) => { const x = key(a), y = key(b); return x < y ? -1 : x > y ? 1 : 0; };
export const checkpointId = (c: Omit<Checkpoint, 'id'>) => sha256([c.n, c.date, c.count, c.root, c.changes, c.prev].join('\n'));

/** Add one check. `now` gives the page's present words for a quote that changed. Nothing already in the log is touched. */
export async function witness(w: Witness, looks: Look[], date: string, now: (l: Look) => string | undefined = () => undefined): Promise<Witness> {
  const before = w.checkpoints.at(-1);
  if (before && date <= before.date) throw new Error(`the log already has a check on ${before.date}: it only grows`);
  const seen = [...new Map(looks.map((l) => [key(l), l])).values()].sort(byKey);
  if (!seen.length) throw new Error('nothing to witness');
  const n = (before?.n ?? 0) + 1, old = new Map(w.lines.map((l) => [key(l), l])), events: WitnessEvent[] = [], lines: Line[] = [];
  for (const l of seen) {
    const had = old.get(key(l)), at = { date, n, where: l.where, url: l.url, q: l.q }, was = had?.state;
    old.delete(key(l));
    if (!had && before) events.push({ ...at, kind: 'first' }); // in the first check everything is new, so nothing is news
    if (l.seen === 'changed' && was !== 'changed') { const t = now(l); events.push({ ...at, kind: 'changed', was: l.words, ...(t ? { now: t } : {}) }); }
    if (l.seen === 'missing' && was !== 'missing') events.push({ ...at, kind: 'gone', was: l.words });
    if (l.seen === 'found' && (was === 'changed' || was === 'missing')) events.push({ ...at, kind: 'back', was: l.words });
    // A page that couldn't be read says nothing about its words: the last thing seen stands.
    const unread = l.seen === 'down' || l.seen === 'saved';
    lines.push({ where: l.where, url: l.url, q: l.q, words: l.words, seen: l.seen, first: had?.first ?? date, last: l.seen === 'found' ? date : had?.last ?? null, found: (had?.found ?? 0) + (l.seen === 'found' ? 1 : 0), state: unread && was ? was : l.seen });
  }
  // Hum stopped using it, or reworded what it quotes: said out loud, so nothing leaves the log quietly.
  for (const l of [...old.values()].sort(byKey)) events.push({ date, n, kind: 'dropped', where: l.where, url: l.url, q: l.q, was: l.words });
  const c = { n, date, count: lines.length, root: await merkleRoot(lines.map(lineText)), changes: await changesOf(events), prev: before?.id ?? START };
  return { checkpoints: [...w.checkpoints, { ...c, id: await checkpointId(c) }], events: [...w.events, ...events], lines };
}

/** Everything that is wrong with a log, in words. Empty when it holds together. */
export async function audit(w: Witness): Promise<string[]> {
  const errs: string[] = [];
  let prev = START, date = '';
  for (const [i, c] of w.checkpoints.entries()) {
    if (c.n !== i + 1) errs.push(`checkpoint ${i + 1}: numbered ${c.n}`);
    if (c.prev !== prev) errs.push(`checkpoint ${c.n}: doesn’t follow the one before it`);
    if (c.date <= date) errs.push(`checkpoint ${c.n}: dated ${c.date}, not after ${date}`);
    if ((await checkpointId(c)) !== c.id) errs.push(`checkpoint ${c.n}: its id doesn’t match what it says`);
    if ((await changesOf(w.events.filter((e) => e.n === c.n))) !== c.changes) errs.push(`checkpoint ${c.n}: the changes listed for it aren’t the ones it was made with`);
    prev = c.id; date = c.date;
  }
  if (w.events.some((e) => !w.checkpoints.some((c) => c.n === e.n))) errs.push('a change belongs to no check');
  for (const l of w.lines) if ((await fingerprint(l.words)) !== l.q) errs.push(`${l.where}: its words don’t match their fingerprint`);
  const last = w.checkpoints.at(-1);
  if (last) {
    if (w.lines.length !== last.count) errs.push(`the last check has ${w.lines.length} lines, not ${last.count}`);
    if ((await merkleRoot(w.lines.map(lineText))) !== last.root) errs.push('the last check’s lines don’t add up to its root');
  } else if (w.lines.length) errs.push('lines without a check');
  return errs;
}

/** How long after a check the outside clock may sign it and still say something about that day. */
export const LATE_DAYS = 14;
/** The earliest signature that covers each check. A check's id holds the one before it, so a signature on a later check covers
 *  the earlier ones too. Rewriting the log with Hum's own tools gives every check a new id, and today's signature at best: `late`. */
export function covered(checkpoints: Pick<Checkpoint, 'date'>[], signed: (string | null)[], today: string): { by: string | null; late: boolean }[] {
  const days = (a: string, b: string) => (Date.parse(b.slice(0, 10)) - Date.parse(a)) / 864e5;
  return checkpoints.map((c, i) => { const by = signed.slice(i).filter((x): x is string => !!x).sort()[0] ?? null; return { by, late: days(c.date, by ?? today) > LATE_DAYS }; });
}
