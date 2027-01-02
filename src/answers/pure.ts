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

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/center/g, 'centre').replace(/\bdatacentre/g, 'data centre'); // US spelling, and one word for two, find UK text
const STOP = new Set('a an the per day daily because new is are do does did i my me of to in on for and or it its be can how what why will with by from than that this ai use uses using really much one any about there who mean meaning true false run running lot lots going go our we you your us make makes making get gets need needs take takes have has had should would could so much still actually even just like tell went up worse better bad good compared versus vs than all whole'.split(' '));
const stem = (w: string) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
/** One word for a few that mean the same here, so "water usage" and "water use" are the same search. */
const SAME: Record<string, string> = { usage: 'use', uses: 'use', used: 'use', using: 'use', consume: 'use', consumes: 'use', consumed: 'use', consuming: 'use', consumption: 'use', reasoning: 'thinking', electric: 'electricity', electrical: 'electricity', harmful: 'harm', harming: 'harm' };
const one = (w: string) => (Object.hasOwn(SAME, w) ? SAME[w]! : w);
/** A bare number is in too many places to search by: “10%” isn't “10 times a Google search”. Years are kept. */
const BARE = /^\d{1,3}$/;
const split = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1).map(one);
const tokens = (s: string) => split(s).map(stem);
/** The words worth searching by. Small words go before stemming: "does" stems to "doe", which isn't one of them. */
const telling = (s: string, keep?: string) => split(s).filter((w) => !BARE.test(w) && (w === keep || (!STOP.has(w) && !STOP.has(stem(w))))).map(stem);

/** For a search made by an assistant: the words that matter in what was asked, and all the words of a text, to see which are missing. */
export const askedWords = (q: string): string[] => [...new Set(telling(q))];
export const wordsOf = (text: string): Set<string> => new Set(tokens(text));

/** The words of a phrase that names AI, without the small ones and in one order; '' when it doesn't name AI. */
function aiWords(phrase: string): string {
  const w = telling(phrase, 'ai');
  return w.includes('ai') && w.length > 1 ? [...new Set(w)].sort().join(' ') : '';
}
/** The telling words of any other phrase, in one order; '' for fewer than two (one word is no phrase). */
function bag(phrase: string): string {
  const w = [...new Set(telling(phrase))].sort();
  return w.length > 1 && !split(phrase).includes('ai') ? w.join(' ') : '';
}

/** "Is AI bad" is all small words, and "is ChatGPT bad" is one name: there the judging word is what was asked. */
const JUDGING = new Set(['bad', 'good', 'better', 'worse']);
const NAMES = new Set(['chatgpt', 'gpt', 'gemini', 'copilot', 'claude', 'chatbot', 'openai']);

/** Electricity, energy and power: people use them for each other, so one counts for half of another, never for all. */
const POWER = ['electricity', 'energy', 'power'];

/** Letters to change, add, drop or swap with a neighbour to turn one word into the other. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
  }
  return d[a.length]![b.length]!;
}

/** Real words one letter away from a word Hum has: a different thing, not a slip. */
const NOT_SLIPS = new Set(['marino', 'colombia', 'iceland', 'indiana', 'maine', 'ruining', 'ruin', 'ruins', 'noisy', 'noise', 'zealand', 'york']);

/**
 * For a search that found nothing: what Hum has on the words it does know ("does ai use a lot of tap water in ohio"),
 * leaving out the ones it has nowhere. Empty when it knows none of them. The page calls these the closest, not answers.
 */
export function closest<T extends Findable>(q: string, items: T[]): T[] {
  const words = [...new Set(telling(q))];
  const hay = items.map((a) => [...indexed(a).hay]);
  const known = words.filter((w) => hay.some((h) => h.some((t) => t === w || (w.length >= 4 && t.startsWith(w)))));
  return known.length && known.length < words.length ? matches(known.join(' '), items) : [];
}

/**
 * For a search that found nothing: the same words with likely typing slips put right ("electrcity" -> "electricity"),
 * or null. Only a word Hum has nowhere is changed, only to one that starts with the same letter: one slip in 5 to 8
 * letters, two in 9 or more, and in a short word only two letters swapped. The page says what it searched instead.
 */
export function withoutSlips<T extends Findable>(q: string, items: T[]): string | null {
  const count = new Map<string, number>([...STOP].map((w) => [w, 0]));
  for (const a of items) for (const w of new Set(norm(`${a.q} ${a.cat ?? ''} ${a.keys ?? ''}`).split(/[^a-z0-9]+/))) if (w.length > 1) count.set(w, (count.get(w) ?? 0) + 1);
  const known = [...count.keys()];
  let changed = false;
  const fixed = norm(q).split(/[^a-z0-9]+/).filter(Boolean).map((w) => {
    if (w.length < 3 || /\d/.test(w) || NOT_SLIPS.has(w) || count.has(w) || known.some((k) => w.length >= 4 && k.startsWith(w))) return w;
    const max = w.length >= 9 ? 2 : 1;
    const near = known
      .filter((k) => k[0] === w[0] && Math.abs(k.length - w.length) <= max && (w.length > 4 || (k.length === w.length && [...k].sort().join('') === [...w].sort().join(''))))
      .map((k) => ({ k, d: editDistance(w, k) }))
      .filter((x) => x.d <= max)
      .sort((x, y) => x.d - y.d || Number(y.k.length > w.length) - Number(x.k.length > w.length) || count.get(y.k)! - count.get(x.k)!)[0]; // a dropped letter is the likelier slip
    if (!near) return w;
    changed = true;
    return near.k;
  }).join(' ');
  return changed && matches(fixed, items).length ? fixed : null;
}

const plainWords = (t: string) => norm(t).split(/[^a-z0-9]+/).filter(Boolean).map((w) => (w === 'usage' ? 'use' : w)).join(' ');
interface Indexed { title: Set<string>; hay: Set<string>; phrases: { plain: string; ai: string; both: string }[] }
const INDEX = new WeakMap<Findable, Indexed>();
/** An item's words, worked out once: the box searches again at every letter typed. */
function indexed(a: Findable): Indexed {
  let x = INDEX.get(a);
  if (!x) {
    // Words come before the first ";" in keys. After it are whole phrases, whose words don't count one by one ("power cuts" isn't about "power").
    x = {
      title: new Set(tokens(a.q)),
      hay: new Set(tokens(`${a.q} ${a.cat ?? ''} ${(a.keys ?? '').split(';')[0]}`)),
      phrases: (a.keys ?? '').split(';').map((k) => ({ plain: plainWords(k), ai: aiWords(k), both: bag(k) })),
    };
    INDEX.set(a, x);
  }
  return x;
}

/**
 * Search answers and pages. Whole words (a plural or a longer form counts), accents ignored. A rare word counts
 * for more than a common one, and a result must cover at least half of what was asked by that measure: "Singapore
 * data centres" finds nothing rather than every answer that says "data centres".
 */
export function matches<T extends Findable>(q: string, items: T[], max = 6): T[] {
  // A whole phrase an answer lists in its keys ("what can i do") finds it even when every word is a small one.
  const phrase = plainWords(q), said = [...new Set(telling(q))], asked = split(q);
  // "ai" is in too many questions to search by, but "how much energy does ai use" is about AI as a whole: such a
  // phrase finds the answer that lists its words ("ai energy"), in any order and whatever small words are around them.
  // "Water usage" on its own means AI's too: this is what Hum is about.
  const ai = aiWords(phrase) || (said.length === 1 && asked.includes('use') ? aiWords(`ai ${phrase}`) : ''), both = bag(phrase);
  const exact = q.trim().length > 3 ? items.filter((a) => indexed(a).phrases.some((k) => k.plain === phrase || (ai && k.ai === ai) || (both && k.both === both))) : [];
  const words = said.every((w) => NAMES.has(w)) ? [...said, ...asked.filter((w) => JUDGING.has(w) && asked.some((x) => x === 'ai' || NAMES.has(x)))] : said;
  if (!words.length) return exact.slice(0, max);
  const hay = items.map((a) => indexed(a).hay);
  // A longer form counts (“emission” finds “emissions”), but India is not Indiana.
  const has = (set: Set<string>, w: string) => set.has(w) || (w.length >= 4 && w !== 'india' && w !== 'kansa' && !JUDGING.has(w) && [...set].some((t) => t.startsWith(w)));
  // How rare a word is, is counted among the answers only, so adding pages (the glossary) can't make an answer's own word look common.
  const pool = items.some((a) => a.slug) ? hay.filter((_, i) => items[i]!.slug) : hay;
  const weight = new Map(words.map((w) => [w, Math.log((pool.length + 1) / (Math.max(1, pool.filter((h) => has(h, w)).length) + 1))])); // a word found nowhere weighs as much as the rarest found word
  const total = words.reduce((n, w) => n + weight.get(w)!, 0);
  return items
    .map((a, i) => {
      const { title } = indexed(a);
      const full = words.filter((w) => has(hay[i]!, w));
      const near = full.length ? words.filter((w) => POWER.includes(w) && !full.includes(w) && POWER.some((p) => hay[i]!.has(p))) : [];
      return { a, s: full.reduce((n, w) => n + weight.get(w)!, 0) + near.reduce((n, w) => n + weight.get(w)! / 2, 0), t: words.filter((w) => has(title, w)).length };
    })
    .filter((x) => x.s > 0 && x.s >= total / 2)
    // Somebody who says “water” wants water: “water per question” found only the electricity of one until 1 January 2027.
    .sort((x, y) => y.s - x.s || (words.includes('water') ? Number(/\bwater\b/i.test(y.a.q)) - Number(/\bwater\b/i.test(x.a.q)) : 0) || Number(!!y.a.slug) - Number(!!x.a.slug) || y.t - x.t) // on a tie, answers come before the site's pages, and the answer whose question names the words comes first
    .map((x) => x.a)
    .filter((a) => !exact.includes(a))
    .reduce((out, a) => [...out, a], exact)
    .slice(0, max);
}

export interface LocalHome { langs: string[]; label: string; kwh: number; year: string; by: string }

/** The visitor's country, from the browser's languages (en-GB, de-DE ...): only the region counts. For homes, and for places. */
export function homeFor<T extends { langs: string[] } = LocalHome>(homes: T[], languages: readonly string[]): T | null {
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

/**
 * One question and every data centre at one scale: how wide the big circle is, in km and miles, when one question
 * is a dot 1 mm wide. Area is electricity, as in every circle Hum draws, so the width goes with the square root.
 */
export function dotScale(oneWh: number, allWh: number): { km: number; miles: number } {
  const km = Math.sqrt(allWh / oneWh) / 1e6; // 1 mm times the ratio, in km
  return { km: Number(km.toPrecision(2)), miles: Number((km / 1.609344).toPrecision(2)) };
}
export function dotLine(oneWh: number, allWh: number): string {
  const { km, miles } = dotScale(oneWh, allWh);
  return `<p class="dot-line"><i class="dot" aria-hidden="true"></i>If one question were a dot 1 mm wide, a year of every data centre in the world would be a circle ${km.toLocaleString('en-US')} km (${miles.toLocaleString('en-US')} miles) across.</p>`;
}

/** /read, and the Hum button that sends stories to it (/anywhere). */
export const READ_PATH = '/read';
export const READ_MAX = 40_000;
/** Shorter than this isn't a sentence. */
export const READ_MIN = 20;

/** Which browser instructions /anywhere opens first. */
export type Browser = 'chrome' | 'firefox' | 'safari' | 'iphone' | 'android';
/** Good enough to open the right instructions first; the others are one tap away. An iPad says it is a Mac, but Macs have no touch screen. */
export function browserOf(ua: string, touchPoints = 0): Browser {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  if (/Firefox\//.test(ua)) return 'firefox';
  return /Safari\//.test(ua) && !/Chrom(?:e|ium)\/|Edg\//.test(ua) ? 'safari' : 'chrome';
}

/** Days from today, as people say it: "in 5 weeks", "tomorrow". */
export function inWords(days: number): string {
  const n = (x: number, unit: string) => `in ${x} ${unit}${x === 1 ? '' : 's'}`;
  if (days < 0) return 'the day has come';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return n(days, 'day');
  if (days < 60) return n(Math.round(days / 7), 'week');
  if (days < 730) return n(Math.round(days / 30.44), 'month');
  return `in about ${Math.round(days / 365.25)} years`;
}
