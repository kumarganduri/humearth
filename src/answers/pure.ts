// Pure helpers for the front door and Today (no DOM), shared by the browser and the tests.

import type { Findable } from './types';

/** Days since launch, in UTC, so everyone gets the same card on the same day. */
export function dayNumber(launch: string, now: Date): number {
  const [y, m, d] = launch.split('-').map(Number);
  return Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(y!, m! - 1, d!)) / 864e5);
}
/** Today starts one card in, so the front door keeps its lead card and the two never match on the same day. */
export const todayIndex = (day: number, n: number) => (((day + 1) % n) + n) % n;

/** Today's card: from the everyday rotation when there is one, else from the deck. */
export function todaySlug(d: { deck: string[]; today?: string[] }, day: number): string {
  const list = d.today?.length ? d.today : d.deck;
  return list[todayIndex(day, list.length)]!;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/center/g, 'centre'); // US spelling finds UK text
const STOP = new Set('a an the is are do does did i my me of to in on for and or it its be can how what why will with by from than that this ai use uses using really much one any about there who mean meaning true false'.split(' '));
const stem = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1).map(stem);

/**
 * Search answers and pages. Whole words (a plural or a longer form counts), accents ignored. A rare word counts
 * for more than a common one, and a result must cover at least half of what was asked by that measure: "Singapore
 * data centres" finds nothing rather than every answer that says "data centres".
 */
export function matches<T extends Findable>(q: string, items: T[]): T[] {
  // A whole phrase an answer lists in its keys ("what can i do") finds it even when every word is a small one.
  const phrase = norm(q).replace(/[^a-z0-9]+/g, ' ').trim();
  const exact = phrase.length > 3 ? items.filter((a) => a.keys && norm(a.keys).split(';').some((k) => k.trim() === phrase)) : [];
  const words = [...new Set(tokens(q).filter((w) => !STOP.has(w)))];
  if (!words.length) return exact.slice(0, 6);
  const hay = items.map((a) => new Set(tokens(`${a.q} ${a.cat ?? ''} ${a.keys ?? ''}`)));
  const has = (set: Set<string>, w: string) => set.has(w) || (w.length >= 4 && [...set].some((t) => t.startsWith(w)));
  // How rare a word is, is counted among the answers only, so adding pages (the glossary) can't make an answer's own word look common.
  const pool = items.some((a) => a.slug) ? hay.filter((_, i) => items[i]!.slug) : hay;
  const weight = new Map(words.map((w) => [w, Math.log((pool.length + 1) / (Math.max(1, pool.filter((h) => has(h, w)).length) + 1))])); // a word found nowhere weighs as much as the rarest found word
  const total = words.reduce((n, w) => n + weight.get(w)!, 0);
  return items
    .map((a, i) => {
      const title = new Set(tokens(a.q));
      return { a, s: words.reduce((n, w) => n + (has(hay[i]!, w) ? weight.get(w)! : 0), 0), t: words.filter((w) => has(title, w)).length };
    })
    .filter((x) => x.s > 0 && x.s >= total / 2)
    .sort((x, y) => y.s - x.s || Number(!!y.a.slug) - Number(!!x.a.slug) || y.t - x.t) // on a tie, answers come before the site's pages, and the answer whose question names the words comes first
    .map((x) => x.a)
    .filter((a) => !exact.includes(a))
    .reduce((out, a) => [...out, a], exact)
    .slice(0, 6);
}

export interface LocalHome { langs: string[]; label: string; kwh: number; year: string; by: string }

/** The visitor's country, from the browser's languages (en-GB, de-DE ...): only the region counts. */
export function homeFor(homes: LocalHome[], languages: readonly string[]): LocalHome | null {
  for (const tag of languages) {
    const region = tag.split('-')[1]?.toUpperCase();
    if (!region) continue;
    const h = homes.find((x) => x.langs.some((l) => l.split('-')[1]?.toUpperCase() === region));
    if (h) return h;
  }
  return null;
}

/** "56", "1,500", "46 million": how many of the rung before fit in this one (two significant figures). */
export function timesFit(r: number): string {
  if (r >= 1e6) return `${Number((r / 1e6).toPrecision(2))} million`;
  return Number(r.toPrecision(2)).toLocaleString('en-US');
}

/** An answer's quantity restated in the visitor's country's homes, or null when Hum has no home for it. */
export function localLine(l: { kwh: number; as: 'homes' | 'share'; what: string }, home: LocalHome): string {
  const plural = home.label.replace(/^an? /, '').replace(/\bhome\b/, 'homes');
  const basis = `Hum’s sum with ${home.kwh.toLocaleString('en-US')} kWh a year for ${home.label} (${home.by}, ${home.year}).`;
  if (l.as === 'homes') return `Where you are: ${l.what} would use as much electricity as about ${timesFit(l.kwh / home.kwh)} ${plural}. ${basis}`;
  return `Where you are: ${l.what} use about ${Math.round((l.kwh / home.kwh) * 100)}% of the electricity of ${home.label} in a year. ${basis}`;
}

/** The longest search a link carries (the same as a sent question). */
export const SEARCH_MAX = 120;

/** A search as the end of a link: "#q=bottle%20of%20water". After the #, so browsers never send it to a server. */
export const searchHash = (v: string) => (v.trim() ? `#q=${encodeURIComponent(v.trim().slice(0, SEARCH_MAX))}` : '');

/** The search a link carries, or '' when it carries none (or something that isn't text). */
export function searchFromHash(hash: string): string {
  const m = /^#q=([^&]*)/.exec(hash);
  if (!m) return '';
  try {
    // Control and invisible characters become spaces, as in a sent question (src/ask/clean.ts).
    return decodeURIComponent(m[1]!.replace(/\+/g, ' ')).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, SEARCH_MAX);
  } catch {
    return '';
  }
}

/* ---------- the quiz ---------- */

/** How many questions one round of /quiz deals. */
export const QUIZ_SIZE = 10;
const QUIZ_SEEDS = 1e6;

/** A round's questions: `n` slugs from the deck, shuffled by the seed, so a shared seed deals the same round. */
export function quizPick(deck: string[], seed: number, n = QUIZ_SIZE): string[] {
  let s = (Math.floor(seed) >>> 0) || 1;
  const rnd = () => { // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...deck];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out.slice(0, n);
}

/** A round of everyday questions, or one of only the claims Hum has checked. */
export type QuizKind = 'mix' | 'claims';

/** What the quiz deals from: the everyday cards when there is such a list, else the whole deck; for a claims
 *  round, every answer with a verdict. */
export const quizPool = (d: { deck: string[]; today?: string[]; answers?: { slug: string; stamp?: string }[] }, kind: QuizKind = 'mix') =>
  kind === 'claims' ? (d.answers ?? []).filter((a) => a.stamp).map((a) => a.slug) : d.today?.length ? d.today : d.deck;

/** A new round's seed from a random number in [0, 1). */
export const quizSeed = (random: number) => 1 + Math.floor(random * (QUIZ_SEEDS - 1));
/** The round in a link: "/quiz#set=4821", or "/quiz#claims=4821" for a claims round. After the #, so it is never sent to a server. */
export const quizHash = (seed: number, kind: QuizKind = 'mix') => `#${kind === 'claims' ? 'claims' : 'set'}=${seed}`;
export function quizFromHash(hash: string): { seed: number; kind: QuizKind } | null {
  const m = /^#(set|claims)=(\d{1,6})$/.exec(hash);
  return m && Number(m[2]) > 0 ? { seed: Number(m[2]), kind: m[1] === 'claims' ? 'claims' : 'mix' } : null;
}
export const quizSeedFromHash = (hash: string): number | null => quizFromHash(hash)?.seed ?? null;

/* ---------- a page that isn't there ---------- */

/** The words in an address that led nowhere ("/q/water-use.html" -> "water use"), to offer as a search. */
export function wordsFromPath(path: string): string {
  let p = path;
  try { p = decodeURIComponent(path); } catch { /* keep it as it came */ }
  const words = p.replace(/\.html?$/i, '').replace(/^\/(?:q|topics)\//, '/').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().slice(0, 60).trim();
  return /^\d*$/.test(words) ? '' : words;
}
