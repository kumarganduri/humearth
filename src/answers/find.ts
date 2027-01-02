// The front door's lookup, start to finish (no DOM): what someone typed -> the rows to show and the line above them.
//
//   "300 MW", "5 TWh"  -> the converter first, with that number filled in, then what matches the other words
//   words              -> matches -> (nothing? typing slips put right) -> (still nothing? the closest Hum has)
//   the visitor's country, from the browser's languages, puts its own answer above the same kind for elsewhere

import { amountText, CONVERT_PATH, convertHash, readAmount, toWh, typedNumber, UNITS, type Amount, type Unit } from './convert';
import { closest, matches, withoutSlips } from './pure';
import { co2Asked, co2Hash, co2Text } from './co2';
import { waterAsked, waterHash, waterText } from './water';
import type { Findable } from './types';

/** Rows shown before "Show all". */
export const FOUND_SHOWN = 5;

/* ---------- a number with a unit ---------- */

const TIMES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
// The digits are capped, and must not start in the middle of a longer number.
const AMOUNT = /(^|[^\d.,a-z])(\d{1,3}(?:,\d{3})+(?:\.\d{1,6})?|\d{1,3}(?: \d{3})+(?:[.,]\d{1,6})?|\d{1,12}(?:[.,]\d{1,6})?)\s*-?(?:(thousand|million|billion|trillion)\s+)?((?:kilo|mega|giga|tera)?watt[ -]?h(?:ou)?rs?|(?:kilo|mega|giga)watts?|[kmgt]?wh|[kmg]w)(?![a-z\d])/i;
const LETTER: Record<string, string> = { kilo: 'k', mega: 'M', giga: 'G', tera: 'T', k: 'k', m: 'M', g: 'G', t: 'T' };

function unitTyped(w: string): Unit | null {
  const m = /^(kilo|mega|giga|tera|[kmgt])?w(?:att)?s?([ -]?h(?:(?:ou)?rs?)?)?$/i.exec(w);
  const u = m && `${LETTER[(m[1] ?? '').toLowerCase()] ?? ''}W${m[2] ? 'h' : ''}`;
  return u && UNITS.includes(u as Unit) ? (u as Unit) : null;
}

/** The first amount of electricity or power in a search, however it is typed ("300mw", "1.2 GW", "3 million kWh"), and the words left without its number. */
export function amountIn(q: string): { amount: Amount; said: string; unit: Unit; rest: string } | null {
  const m = AMOUNT.exec(q);
  const u = m && unitTyped(m[4]!);
  if (!m || !u) return null;
  const digits = typedNumber(m[2]!); // "1,200" and "1 200" are twelve hundred, "1,2" is one and a fifth
  let n = digits * (m[3] ? TIMES[m[3].toLowerCase()]! : 1), unit = u;
  // The converter's box stops at a million: a bigger number moves up to the next unit.
  const same = UNITS.filter((x) => x.endsWith('h') === u.endsWith('h'));
  while (n > 1e6 && unit !== same.at(-1)) { n /= 1000; unit = same[same.indexOf(unit) + 1]!; }
  if (n > 1e6) return null;
  const amount = readAmount(Number(n.toPrecision(12)), unit);
  if (!amount) return null;
  const typed = amountText({ n: digits, u });
  return { amount, said: m[3] ? typed.replace(/ (?=\S+$)/, ` ${m[3].toLowerCase()} `) : typed, unit: u, rest: `${q.slice(0, m.index)}${m[1]} ${u} ${q.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim() };
}

/** The converter, with the number filled in. A small amount says "everyday things": it is hours of one home, not homes. */
export function amountRow(f: { amount: Amount; said: string }): Findable {
  return {
    href: `${CONVERT_PATH}${convertHash(f.amount)}`,
    q: `${f.said}: what that means in ${toWh(f.amount) >= 1e7 ? 'homes' : 'everyday things'}`,
    sub: 'Hum’s converter, with your number filled in',
  };
}

/* ---------- the visitor's own country ---------- */

/** Answers about one place, by the region in a browser's language ("en-GB"). The two bill answers rest on US figures. */
const ABOUT: Record<string, string[]> = {
  GB: ['uk', 'uk-bills'], IE: ['ireland', 'ireland-bills'], IN: ['india', 'india-water'], SG: ['singapore'], DE: ['germany'], ES: ['spain'], CA: ['canada'], AU: ['australia'], BR: ['brazil'], MX: ['queretaro'], AE: ['uae'], NG: ['africa'],
  FR: ['france'], NL: ['netherlands', 'netherlands-water'], SE: ['sweden'], NO: ['norway'], DK: ['denmark'], FI: ['finland'], IT: ['italy'], PL: ['poland'], BE: ['belgium'], KR: ['south-korea'], TH: ['thailand'], CN: ['china'], JP: ['japan'], MY: ['malaysia', 'johor-water'], CL: ['chile'], ZA: ['south-africa'],
  US: ['bills', 'bill-dollars', 'us-share', 'virginia', 'loudoun', 'ohio', 'new-york', 'new-mexico', 'illinois', 'pennsylvania', 'north-carolina', 'iowa', 'nebraska', 'nevada', 'michigan', 'indiana', 'texas', 'louisiana', 'california', 'oregon', 'georgia-bills', 'memphis', 'phoenix-water'],
};
/** Someone who names a place wants that place, not their own. */
const NAMED = /\b(?:u\.?k\.?|britain|england|scotland|wales|ireland|dublin|india|singapore|germany|spain|canada|ontario|quebec|alberta|australia|brazil|(?:new )?mexico|albuquerque|quer[eé]taro|uae|dubai|emirates|nigeria|kenya|africa|loudoun|ashburn|virginia|texas|ercot|oregon|georgia|atlanta|arizona|phoenix|ohio|michigan|detroit|indiana|indianapolis|maryland|pennsylvania|philadelphia|north carolina|charlotte|iowa|des moines|nebraska|omaha|nevada|las vegas|reno|tahoe|illinois|chicago|new jersey|california|louisiana|usa|america|united states|france|paris|japan|tokyo|china|netherlands|amsterdam|sweden|norway|oslo|finland|helsinki|italy|milan|lombardy|poland|warsaw|belgium|brussels|(?:south )?korea|seoul|thailand|bangkok|denmark|copenhagen|malaysia|johor|chile|santiago|south africa|memphis|tennessee|europe)\b/i;
const NAMED_US = /\bU\.?S\.?(?![a-z])/; // not "us"

/** Where the visitor is, when Hum has answers about it: the first of the browser's languages that names such a place. */
export function placeOf(languages: readonly string[]): string | null {
  for (const tag of languages) {
    const region = /-([a-z]{2})(?:-|$)/i.exec(tag)?.[1]?.toUpperCase();
    if (region && ABOUT[region]) return region;
  }
  return null;
}

/** The same results, with the visitor's own country's answer above the same kind of answer (the same topic) for elsewhere. */
export function ownFirst<T extends Findable>(hits: T[], q: string, languages: readonly string[]): T[] {
  const here = placeOf(languages);
  if (!here || NAMED.test(q) || NAMED_US.test(q)) return hits;
  const own = new Set(ABOUT[here]), elsewhere = new Set(Object.values(ABOUT).flat().filter((s) => !own.has(s)));
  const out = [...hits];
  for (const h of hits) {
    if (!h.slug || !own.has(h.slug)) continue;
    const at = out.indexOf(h), to = out.findIndex((x) => !!x.slug && elsewhere.has(x.slug) && x.cat === h.cat);
    if (to >= 0 && to < at) { out.splice(at, 1); out.splice(to, 0, h); }
  }
  return out;
}

/* ---------- all of it ---------- */

export interface Found<T> {
  hits: (T | Findable)[];
  /** What was searched instead, when a typing slip was put right. */
  instead: string | null;
  /** These are only the closest: nothing matched what was asked. */
  near: boolean;
}

/** A search in Spanish: some word of it is in the Spanish answers and in none of the English ones, and no word is the other way round. */
const LITTLE_ES = new Set('de la el los las del un una en y o a al que por para con se es son mi tu su me lo cual como cuanto cuanta cuantos cuantas donde hay si no mas esta estan'.split(' '));
const wordsOf = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 1);
/** French, Italian, Portuguese and German share words with Spanish, and Hum isn't in those yet. */
const OTHER = /(?:^|[^\p{L}])(?:combien|eau|consomme|[ée]nergie|acqua|quanta|quanto|consuma|[áà]gua|quantos|gasta o|wie|viel|wasser|strom|verbraucht)(?![\p{L}])/iu;
/** A claim in the words Hum has it in, or nearly: two thirds of all the words of both are the same. */
function saidAs<T extends Findable & { heard?: string }>(q: string, items: T[]): T | undefined {
  const a = new Set(wordsOf(q)); if (a.size < 4) return undefined;
  return items.map((x) => { const b = new Set(wordsOf(x.heard ?? '')), both = [...a].filter((w) => b.has(w)).length; return { x, s: b.size ? both / (a.size + b.size - both) : 0 }; }).filter((r) => r.s >= 0.66).sort((m, n) => n.s - m.s)[0]?.x;
}
function inSpanish<T extends Findable>(q: string, es: T[], en: T[]): T[] {
  if (OTHER.test(q)) return [];
  const words = [...new Set(wordsOf(q))].filter((w) => !LITTLE_ES.has(w) && w !== 'ia'); if (!words.length || !es.length) return [];
  const bag = (l: T[]) => new Set(l.flatMap((x) => wordsOf(`${x.q} ${x.keys ?? ''}`))), a = bag(es), b = bag(en), has = (s: Set<string>, w: string) => s.has(w) || (w.length >= 5 && [...s].some((x) => x.startsWith(w.slice(0, -1))));
  const only = words.filter((w) => has(a, w) && (w === 'agua' || !b.has(w))), other = words.filter((w) => b.has(w) && !has(a, w));
  if (!(only.length || /\bcentros? de datos\b/i.test(q)) || other.length) return []; // “moratoria centros de datos”: every word is in an English answer's keys too
  // The English search drops English endings and small words, so this one is its own: a rare word counts for more, and half of them must be there.
  const hay = es.map((x) => bag([x])), weight = new Map(words.map((w) => [w, Math.log((es.length + 1) / (hay.filter((h) => has(h, w)).length || es.length + 1)) + 0.1])), all = [...weight.values()].reduce((n, x) => n + x, 0);
  const title = (x: T) => { const t = new Set(wordsOf(x.q)); return words.filter((w) => has(t, w)).length; };
  return es.map((x, i) => ({ x, s: words.filter((w) => has(hay[i]!, w)).reduce((n, w) => n + weight.get(w)!, 0) })).filter((r) => r.s > 0 && r.s >= all / 2).sort((a, b) => b.s - a.s || title(b.x) - title(a.x)).map((r) => r.x);
}

const HUM = /^(?:who|what|does|do|is|can|are)\b.*\bhum\b/i, NOISE = /nois|hear|sound|loud|near|data[ -]?cent|neighbo|constant|\ba hum\b|that hum/i;

/** `sure`: answers the news reader's rules say this is about. They and a claim in Hum's own words come before what the word search finds. */
export function find<T extends Findable>(q: string, every: T[], languages: readonly string[] = [], sure: string[] = []): Found<T> {
  const f = found(q, every, languages, sure);
  // A pause in general is one answer; the places' own answers say the word too.
  if (!f.near && /\bmoratori|\bpaus|\bban(?:s|ned|ning)?\b/i.test(q) && !NAMED.test(q)) f.hits.sort((a, b) => Number(b.slug === 'pauses') - Number(a.slug === 'pauses'));
  return f;
}
function found<T extends Findable>(q: string, every: T[], languages: readonly string[], sure: string[]): Found<T> {
  // Mexico and New Mexico share a word, and are never the same search.
  const not = /\b(?:new|nuevo) m[eé]xico\b/i.test(q) ? /queretaro$/ : /(?:^|[^\p{L}])m[eé]xico(?![\p{L}])/iu.test(q) ? /new-mexico$/ : null, all = not ? every.filter((x) => !not.test(x.slug ?? x.href ?? '')) : every;
  const f = search(q, all, languages), said = saidAs(q, all), own = ownFirst([...new Set([...(said?.slug ? [said] : []), ...sure.map((s) => all.find((x) => x.slug === s)).filter((x): x is T => !!x)])], q, languages);
  // Hum is a noise as well as this site's name: “who makes Hum” and “does Hum use AI” are about the site.
  const about = HUM.test(q) && !NOISE.test(q) ? all.find((x) => x.href === '/about') : undefined;
  if (about) return { hits: [about, ...f.hits.filter((h) => h !== about && h.slug !== 'data-centre-noise')].slice(0, 1), instead: null, near: false };
  if (!own.length) return f;
  return { hits: [...own, ...(f.near ? [] : f.hits.filter((h) => !own.includes(h as T)))], instead: f.near ? null : f.instead, near: false };
}

function search<T extends Findable>(q: string, all: T[], languages: readonly string[]): Found<T> {
  const es = all.filter((x) => x.lang === 'es'), items = es.length ? all.filter((x) => !x.lang) : all, spanish = inSpanish(q, es, items);
  if (spanish.length) return { hits: [...spanish, ...matches(q, items, Infinity)], instead: null, near: false }; // a place's English page may say more
  const size = amountIn(q);
  if (size) {
    // "300 MW Virginia": the place's own answer too, which the unit would otherwise drown out.
    const place = NAMED.test(size.rest) ? matches(size.rest.replace(new RegExp(`\\b${size.unit}\\b`), ' '), items, 2) : [];
    const more = [...new Set([...place, ...matches(size.rest, items, Infinity)])].filter((x) => x.href !== CONVERT_PATH);
    return { hits: [amountRow(size), ...ownFirst(more, q, languages)], instead: null, near: false };
  }
  // "5 million gallons a day": the converter with that number, then what matches the other words (at least the water answers).
  const wet = waterAsked(q);
  if (wet) {
    const rest = matches(q.replace(/[\d.,]+|\b(?:thousand|million|billion|gallons?|lit(?:er|re)s?|cubic|met(?:er|re)s?|acre|feet|a|per|each|every|day|year)\b/gi, ' ').trim() || 'water', items, Infinity).filter((x) => x.href !== CONVERT_PATH);
    return { hits: [{ href: `${CONVERT_PATH}${waterHash(wet)}`, q: `${waterText(wet).replace(/^./, (c) => c.toUpperCase())}: next to real data centres`, sub: 'Hum’s converter, with your number filled in' }, ...ownFirst(rest, q, languages)], instead: null, near: false };
  }
  const gas = co2Asked(q);
  if (gas) {
    const rest = matches('CO₂ emissions', items, Infinity).filter((x) => x.href !== CONVERT_PATH);
    return { hits: [{ href: `${CONVERT_PATH}${co2Hash(gas)}`, q: `${co2Text(gas).replace(/^./, (c) => c.toUpperCase())}: what that means in cars`, sub: 'Hum’s converter, with your number filled in' }, ...ownFirst(rest, q, languages)], instead: null, near: false };
  }
  let hits = matches(q, items, Infinity);
  const instead = hits.length ? null : withoutSlips(q, items);
  if (instead) hits = matches(instead, items, Infinity);
  const near = !hits.length;
  if (near) hits = closest(q, items);
  return { hits: ownFirst(hits, instead ?? q, languages), instead, near };
}

/** Questions about AI that are not about electricity, water or CO₂: the results still show, but the line says what they cover. */
const NOT_OURS = /\b(?:safe|safety|cheat\w*|addict\w*|plagiar\w*|privacy|mental|lonel\w*|brain|learning|intelligen\w*|(?:good|bad|harmful|dangerous) for (?:my |our |your |the )?(?:kids?|child(?:ren)?|teen\w*|students?|pupils?|you|me|people|health))\b/i;

/** The line above the results. The count is of everything found, and it says so when only some are shown. */
export function foundNote(q: string, f: Found<Findable>, shown: number): string {
  if (f.near) return `Nothing exactly on “${q}”. The closest Hum has:`;
  const n = f.hits.length, what = f.hits.every((h) => h.slug) ? 'answer' : 'result';
  const count = shown < n ? `Showing ${shown} of ${n} ${what}s` : `${n} ${n === 1 ? what : `${what}s`}`;
  const scope = NOT_OURS.test(q) ? 'Hum checks only AI’s electricity, water and CO₂, not other effects on people. ' : '';
  return `${scope}${f.instead ? `Nothing for “${q}”. ` : ''}${count} for “${f.instead ?? q}”.`;
}
