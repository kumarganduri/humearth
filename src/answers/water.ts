// Water, for /convert, /read, the lookup and the assistant tool: "5 million gallons a day" beside real things. Pure.
//
//   number + unit ──► litres (a year's, for a flow) ──► families, golf courses, and data centres that publish their water
//
// Every yardstick is a sourced figure in `water` of answers.source.json. The best one is not a pool: it is Google's own list
// of what each of its sites took in, which says at once whether a number is large for a data centre.
import type { AnswersSource, WaterData } from './types';
import { esc } from './bits';
import { about, typedNumber, type Line } from './convert';

const GAL = 3.785411784, ACRE_FOOT = 1_233_481.84; // litres; definitions, not measurements
export const WATER_UNITS = {
  'Mgal/d': { l: GAL * 1e6, per: 'day', name: 'million gallons a day' }, 'gal/d': { l: GAL, per: 'day', name: 'gallons a day' },
  'ML/d': { l: 1e6, per: 'day', name: 'million litres a day' }, 'm3/d': { l: 1e3, per: 'day', name: 'm³ a day' },
  'Mgal/y': { l: GAL * 1e6, per: 'year', name: 'million gallons a year' }, 'ML/y': { l: 1e6, per: 'year', name: 'million litres a year' },
  'm3/y': { l: 1e3, per: 'year', name: 'm³ a year' }, 'acft/y': { l: ACRE_FOOT, per: 'year', name: 'acre-feet a year' },
} as const;
export type WaterUnit = keyof typeof WATER_UNITS;
export interface Water { n: number; u: WaterUnit }
export const isWater = (u: unknown): u is WaterUnit => typeof u === 'string' && Object.hasOwn(WATER_UNITS, u);
export const WATER_MAX = 1e9;
export const WATER_EXAMPLE: Water = { n: 5, u: 'Mgal/d' };

export function readWater(n: unknown, u: unknown): Water | null {
  const v = typeof n === 'number' ? n : typedNumber(String(n ?? ''));
  return isWater(u) && Number.isFinite(v) && v > 0 ? { n: Math.min(v, WATER_MAX), u } : null;
}
/** Litres in a year. */
export const litresAYear = (w: Water) => w.n * WATER_UNITS[w.u].l * (WATER_UNITS[w.u].per === 'day' ? 365 : 1);
export const waterText = (w: Water) => `${w.n.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${w.n === 1 ? WATER_UNITS[w.u].name.replace(/^gallons/, 'gallon') : WATER_UNITS[w.u].name}`;
/** "6.9 billion litres", "150 litres". */
export const litresText = (l: number) => `${about(l)} litre${about(l) === '1' ? '' : 's'}`;
export const gallonsText = (l: number) => `${about(l / GAL)} US gallons`;

const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
/** Where a year's water stands among the data centres that publish theirs. */
export function besideSites(l: number, d: WaterData): Line | null {
  const all = d.sites.mgal.map(([name, m]) => ({ name, l: m * 1e6 * GAL })).sort((a, b) => b.l - a.l), n = all.length, top = all[0]!;
  const note = `What each of ${n} ${d.sites.who} sites took in, in ${d.sites.year}, by its own report`, key = 'sites', label = 'Next to real data centres';
  if (l > top.l * 1.05) return { key, label, big: `${about(l / top.l)} times`, rest: `the water of ${d.sites.who}’s thirstiest site, in ${top.name}`, note };
  const near = all.reduce((a, b) => (Math.abs(Math.log(b.l / l)) < Math.abs(Math.log(a.l / l)) ? b : a)), below = all.filter((x) => x.l < l).length, x = l / near.l;
  if (x < 0.5) return { key, label, big: 'Less', rest: `than any of the ${n} sites ${d.sites.who} publishes`, note };
  return { key, label, big: x > 0.8 && x < 1.25 ? 'About as much' : `${about(x)} times as much`, rest: `as ${d.sites.who}’s site in ${near.name}. ${below === 0 ? 'All its other sites take more' : below === n ? `None of its ${n} sites takes more` : `${below} of its ${n} sites take less`}`, note };
}
/** A flow (or a year's amount) in things people can picture. */
export function waterLines(w: Water, d: WaterData): Line[] {
  const y = new Map<string, WaterData['yardsticks'][number]>(d.yardsticks.map((x) => [x.key, x])), year = litresAYear(w), day = year / 365, out: Line[] = [];
  const add = (key: string, label: string, big: string, rest: string) => out.push({ key, label, big, rest, note: upper(y.get(key)?.note ?? '') });
  const fam = year / y.get('family')!.l;
  if (fam >= 0.95) add('family', 'Homes', about(fam), fam < 1.5 ? 'US family’s water at home' : 'US families’ water at home');
  else add('family', 'Homes', `${about(Math.max(0.1, fam * 100))}%`, 'of one US family’s water at home');
  const sites = besideSites(year, d); if (sites) out.push(sites);
  const pools = day / y.get('pool')!.l; if (pools >= 0.95) add('pool', 'Swimming pools', about(pools), `Olympic pool${pools < 1.5 ? '' : 's'} a day`);
  const golf = year / y.get('golf')!.l; if (golf >= 0.1) add('golf', 'Golf courses', golf < 0.95 ? `${about(golf * 100)}%` : about(golf), golf < 0.95 ? 'of what a golf course in the dry US Southwest gets' : `golf course${golf < 1.5 ? '' : 's'}, watered in the dry US Southwest`);
  const goo = year / y.get('google')!.l; if (goo >= 0.001) add('google', 'Next to all of Google’s', goo < 0.95 ? `${about(goo * 100)}%` : goo < 1.05 ? 'As much as' : `${about(goo)} times`, `${goo >= 0.95 ? 'what' : 'of what'} all of Google’s data centres take in`);
  return out;
}
export const WATER_NOTE = 'Taken in, or used up? Stories often don’t say. A site can send part of its water back, and Google’s figures here are for water taken in. A permit or a “peak day” is a ceiling, not what a site uses in a year.';
export function waterLead(w: Water): string {
  const l = litresAYear(w), flow = WATER_UNITS[w.u].per === 'day';
  return `${upper(waterText(w))}${flow ? ', every day of a year, comes to' : ' is'} ${litresText(l)} of water, or ${gallonsText(l)}. That is about:`;
}
export function waterCardHtml(w: Water | null, d: WaterData): string {
  if (!w) return '<p class="y-who">Type a number above zero.</p>';
  return `<p class="y-who">${esc(waterLead(w))}</p>${waterLines(w, d).map((l) => `<div class="y-line"><p class="k">${esc(l.label)}</p><p class="val"><span class="mid num derived">${esc(l.big)}</span> ${esc(l.rest)}</p><span class="rng">${esc(l.note)}</span></div>`).join('')}`;
}
export function waterShare(w: Water, d: WaterData): string {
  const l = waterLines(w, d), f = l.find((x) => x.key === 'family')!, s = l.find((x) => x.key === 'sites');
  return `${upper(waterText(w))} of water is about ${f.big} ${f.rest}${s ? `. ${s.big} ${s.rest}` : ''}, by Hum’s sums. Try your own number:`;
}
export const waterHash = (w: Water) => `#n=${w.n}&u=${encodeURIComponent(w.u)}`;
export function waterFromHash(hash: string): Water | null { const p = new URLSearchParams(hash.replace(/^#/, '')); return p.has('n') ? readWater(p.get('n'), p.get('u')) : null; }

/* ---------- in a sentence, or a search ---------- */

const TIMES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const NUMBER = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,6})?|\\d{1,12}(?:\\.\\d{1,6})?)', TIME = '(?:a|per|each|every)\\s+(day|year)|/\\s?(day|year)|(daily|annually|yearly)';
const UNIT = '(?:u\\.?s\\.?\\s+)?(gallons?|gal|millilit(?:er|re)s?|lit(?:er|re)s?|megalit(?:er|re)s?|ML|cubic\\s+met(?:er|re)s?|m³|m3|acre[- ]f(?:ee|oo)t)';
const AMOUNT = new RegExp(`(^|[^\\d.,$£€])${NUMBER}[- ]?(?:(thousand|million|billion|trillion)[- ])?${UNIT}(?![a-z\\d])(?:\\s+of\\s+(?:[a-z-]+\\s+){0,2}water)?(?:\\s*(?:${TIME}))?`, 'gi');
// “ML” is a megalitre, “ml” and “mL” a millilitre. Until 1 January 2027 “500 ml of water” became 500 million litres here.
const LITRES = (u: string) => (/^gal/i.test(u) ? GAL : /^milli/i.test(u) || (/^ml$/i.test(u) && u !== 'ML') ? 1e-3 : /^mega/i.test(u) || u === 'ML' ? 1e6 : /^cubic|^m[³3]$/i.test(u) ? 1e3 : /^acre/i.test(u) ? ACRE_FOOT : 1);
export interface Found { start: number; end: number; quote: string; litres: number; per: 'day' | 'year' | null }
/** Amounts of water in a text. Only where the words around them are about water: a site keeps gallons of diesel too. */
export function waterIn(text: string): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const [all, before, digits, many, unit, a, b, c] = m as unknown as string[];
    const start = m.index + before!.length, end = m.index + all!.length, near = text.slice(Math.max(0, start - 160), end + 80);
    if (!/\bwater|cooling|aquifer|\bwells?\b|reservoir/i.test(near) || /diesel|fuel|\boil\b|petrol|gasoline|\bmilk\b|\bbeer\b/i.test(text.slice(end, end + 24)) || /diesel|fuel/i.test(all!)) continue;
    const litres = typedNumber(digits!) * (many ? TIMES[many.toLowerCase()]! : 1) * LITRES(unit!); if (!Number.isFinite(litres) || litres <= 0) continue;
    const said = (a ?? b ?? '').toLowerCase() || (c ? (/daily/i.test(c) ? 'day' : 'year') : '') || (/\b(?:daily|(?:a|per|each|every) day)\b/i.test(near) ? 'day' : /\b(?:annual(?:ly)?|yearly|(?:a|per|each|every) year|last year|in 20\d\d)\b/i.test(near) ? 'year' : '');
    out.push({ start, end, quote: text.slice(start, end), litres, per: (said || null) as Found['per'] });
  }
  return out;
}
/** One found amount in a line for the news reader. Too small to mean anything for a site: nothing. */
export function foundWords(f: Found, d: WaterData): string {
  if (!f.per) { const p = f.litres / d.yardsticks.find((x) => x.key === 'pool')!.l, fam = f.litres / d.yardsticks.find((x) => x.key === 'family')!.l; return p >= 0.95 ? `About ${about(p)} Olympic pool${p < 1.5 ? '' : 's'}, or what ${about(fam)} US families use at home in a year. The story should say over what time.` : ''; }
  const year = f.litres * (f.per === 'day' ? 365 : 1), w: Water = { n: year / 1e6, u: 'ML/y' };
  if (year < 1e6) return '';
  const l = waterLines(w, d), fam = l.find((x) => x.key === 'family')!, s = l.find((x) => x.key === 'sites')!;
  return `${f.per === 'day' ? 'Every day of a year, that is about' : 'About'} ${fam.big} ${fam.rest}. ${s.big} ${s.rest}.${f.per === 'day' ? ' A permit or a peak day is a ceiling.' : ''}`;
}
/** The first amount in a search, as the converter takes it. */
export function waterAsked(q: string): Water | null {
  const f = waterIn(`${q} water`)[0]; if (!f || (f.litres < 1000 && !/gal/i.test(f.quote))) return null; // a glass or a bottle isn't a site's use
  const year = f.per === 'year', n = f.litres / (GAL * 1e6), gal = /gal/i.test(f.quote), v = (x: number) => Number(x.toPrecision(12));
  return /acre/i.test(f.quote) && f.per !== 'day' ? { n: v(f.litres / ACRE_FOOT), u: 'acft/y' } : gal ? (n >= 1 || year ? { n: v(n), u: year ? 'Mgal/y' : 'Mgal/d' } : { n: v(f.litres / GAL), u: 'gal/d' }) : f.litres < 1e6 ? { n: v(f.litres / 1e3), u: year ? 'm3/y' : 'm3/d' } : { n: v(f.litres / 1e6), u: year ? 'ML/y' : 'ML/d' };
}
export const waterData = (src: AnswersSource): WaterData => ({ yardsticks: src.water.yardsticks, sites: src.water.sites });

/** What /convert adds to its page for water: the units, a button, where the yardsticks come from, and the data for the script. */
export function waterParts(src: AnswersSource) {
  const d = waterData(src), from = (k: string) => { const x = src.sources[k]!; return `<a href="${esc(x.url)}" rel="noopener noreferrer">${esc(x.publisher.split(/[,(]/)[0]!.trim())}</a>`; };
  return {
    options: `<optgroup label="Water">${Object.entries(WATER_UNITS).map(([u, x]) => `<option value="${u}">${esc(x.name.replace(/^million /, 'mln '))}</option>`).join('')}</optgroup>`,
    preset: `<button type="button" class="btn quiet preset" data-n="${WATER_EXAMPLE.n}" data-u="${WATER_EXAMPLE.u}" aria-pressed="false">${esc(waterText(WATER_EXAMPLE))}</button>`,
    how: `<ul class="plain">${d.yardsticks.map((y) => `<li>${esc(y.label)}: ${esc(y.note)}. ${from(y.source)}</li>`).join('')}<li>${d.sites.mgal.length} data-centre sites: what each took in, in ${d.sites.year}, by ${esc(d.sites.who)}’s own report. ${from(d.sites.source)}</li></ul>`,
    data: d,
  };
}
