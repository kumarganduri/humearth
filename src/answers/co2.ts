// CO₂, for /convert, /read, the lookup and the assistant tool: "2 million tonnes of CO₂" beside cars, people and a big tech
// company. Pure, and the same shape as water.ts. The yardsticks are `co2` in answers.source.json, each in its quote or a sum.
import type { AnswersSource, Co2Data } from './types';
import { esc } from './bits';
import { about, typedNumber, type Line } from './convert';

export const CO2_UNITS = { t: { t: 1, name: 'tonnes of CO₂' }, kt: { t: 1e3, name: 'thousand tonnes of CO₂' }, Mt: { t: 1e6, name: 'million tonnes of CO₂' }, 'kg-co2': { t: 1e-3, name: 'kg of CO₂' } } as const;
export type Co2Unit = keyof typeof CO2_UNITS;
export interface Co2 { n: number; u: Co2Unit }
export const isCo2 = (u: unknown): u is Co2Unit => typeof u === 'string' && Object.hasOwn(CO2_UNITS, u);
export const CO2_EXAMPLE: Co2 = { n: 1, u: 'Mt' };
export function readCo2(n: unknown, u: unknown): Co2 | null {
  const v = typeof n === 'number' ? n : typedNumber(String(n ?? ''));
  return isCo2(u) && Number.isFinite(v) && v > 0 ? { n: Math.min(v, 1e9), u } : null;
}
export const tonnes = (c: Co2) => c.n * CO2_UNITS[c.u].t;
export const co2Text = (c: Co2) => `${c.n.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${c.n === 1 ? CO2_UNITS[c.u].name.replace(/^tonnes/, 'tonne') : CO2_UNITS[c.u].name}`;
const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

export function co2Lines(t: number, d: Co2Data): Line[] {
  const y = new Map<string, Co2Data['yardsticks'][number]>(d.yardsticks.map((x) => [x.key, x])), out: Line[] = [];
  const add = (key: string, label: string, big: string, rest: string) => out.push({ key, label, big, rest, note: upper(y.get(key)?.note ?? '') });
  const car = t / y.get('car')!.t, person = t / y.get('person')!.t, flight = t / y.get('flight')!.t, ms = t / y.get('microsoft')!.t;
  if (car >= 0.95) add('car', 'Cars', about(car), car < 1.5 ? 'US car, driven for a year' : 'US cars, driven for a year'); else if (car * 365 >= 1) add('car', 'Cars', about(car * 365), `day${car * 365 < 1.5 ? '' : 's'} of driving a US car`);
  if (person >= 0.95) add('person', 'People', about(person), person < 1.5 ? 'average person’s CO₂ for a year' : 'average people’s CO₂ for a year');
  if (flight >= 0.1 && flight < 1e5) add('flight', 'Flights', flight < 0.95 ? `${about(flight * 100)}%` : about(flight), flight < 0.95 ? 'of one passenger’s 1,000 km flight' : `passenger${flight < 1.5 ? '' : 's'} on a 1,000 km flight`);
  if (ms >= 0.0005) add('microsoft', 'Next to Microsoft', ms < 0.95 ? `${about(ms * 100)}%` : ms < 1.05 ? 'As much as' : `${about(ms)} times`, `${ms < 0.95 ? 'of ' : ''}what Microsoft counted for itself in a year`);
  return out;
}
export const CO2_NOTE = 'CO₂ or CO₂e? CO₂e counts other greenhouse gases too, and companies’ own totals use it, so read these as rough. “Tons” in US stories can be short tons, about a tenth less than a tonne.';
export const co2Lead = (c: Co2) => `${upper(co2Text(c))} is about:`;
export function co2CardHtml(c: Co2 | null, d: Co2Data): string {
  if (!c) return '<p class="y-who">Type a number above zero.</p>';
  const l = co2Lines(tonnes(c), d); if (!l.length) return `<p class="y-who">${esc(co2Text(c))} is less than a US car makes in a day.</p>`;
  return `<p class="y-who">${esc(co2Lead(c))}</p>${l.map((x) => `<div class="y-line"><p class="k">${esc(x.label)}</p><p class="val"><span class="mid num derived">${esc(x.big)}</span> ${esc(x.rest)}</p><span class="rng">${esc(x.note)}</span></div>`).join('')}`;
}
export function co2Share(c: Co2, d: Co2Data): string { const x = co2Lines(tonnes(c), d)[0]; return `${upper(co2Text(c))}${x ? ` is about ${x.big} ${x.rest}` : ''}, by Hum’s sums. Try your own number:`; }
export const co2Hash = (c: Co2) => `#n=${c.n}&u=${c.u}`;
export function co2FromHash(hash: string): Co2 | null { const p = new URLSearchParams(hash.replace(/^#/, '')); return p.has('n') ? readCo2(p.get('n'), p.get('u')) : null; }

const TIMES: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9 };
const GAS = '(?:CO2e?|CO₂e?|carbon(?: dioxide)?|greenhouse[- ]gas(?:es)?|emissions?|planet[- ](?:warming|heating))';
const AMOUNT = new RegExp(`(^|[^\\d.,$£€])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,6})?|\\d{1,12}(?:\\.\\d{1,6})?)[- ]?(?:(thousand|million|billion)[- ])?(?:metric )?(tonnes?|tons?)\\b(?:\\s+(?:a|per|each|every) year)?(\\s+(?:of|in)\\s+(?:[a-z-]+\\s+){0,2}${GAS}\\b)?`, 'gi');
export interface FoundCo2 { start: number; end: number; quote: string; t: number }
/** Amounts of CO₂ in a text. "Tonnes of coal" and "tonnes of steel" are something else: the gas has to be named, after the number or as what is emitted. */
export function co2In(text: string): FoundCo2[] {
  const out: FoundCo2[] = [];
  for (const m of text.matchAll(AMOUNT)) {
    const [all, before, digits, many, , gas] = m as unknown as string[], start = m.index + before!.length, end = m.index + all!.length;
    if (!gas && (/^\s+(?:a year |per year )?(?:of|in)\b/i.test(text.slice(end, end + 14)) || !/\b(?:emit\w*|emissions?|CO2|CO₂|carbon)\b[^.;]{0,70}$/i.test(text.slice(Math.max(0, start - 90), start)))) continue;
    const t = typedNumber(digits!) * (many ? TIMES[many.toLowerCase()]! : 1); if (Number.isFinite(t) && t > 0) out.push({ start, end, quote: text.slice(start, end), t });
  }
  return out;
}
export function foundCo2Words(f: FoundCo2, d: Co2Data): string {
  const l = co2Lines(f.t, d), car = l.find((x) => x.key === 'car'), ms = l.find((x) => x.key === 'microsoft');
  return f.t < 50 || !car ? '' : `About what ${car.big} ${car.rest}, give off${ms && f.t >= 1e5 ? `. That is ${ms.big.replace(/^A/, 'a')} ${ms.rest}` : ''}.`;
}
/** The first amount in a search. */
export function co2Asked(q: string): Co2 | null {
  const f = co2In(q)[0]; if (!f) return null;
  return f.t >= 1e6 ? { n: Number((f.t / 1e6).toPrecision(12)), u: 'Mt' } : { n: Number(f.t.toPrecision(12)), u: 't' };
}
export const co2Data = (src: AnswersSource): Co2Data => src.co2;
export function co2Parts(src: AnswersSource) {
  return {
    options: `<optgroup label="CO₂">${Object.entries(CO2_UNITS).map(([u, x]) => `<option value="${u}">${esc(x.name.replace(/^million /, 'mln '))}</option>`).join('')}</optgroup>`,
    preset: `<button type="button" class="btn quiet preset" data-n="${CO2_EXAMPLE.n}" data-u="${CO2_EXAMPLE.u}" aria-pressed="false">${esc(co2Text(CO2_EXAMPLE))}</button>`,
    how: `<ul class="plain">${src.co2.yardsticks.map((y) => { const s = src.sources[y.source]!; return `<li>${esc(y.label)}: ${esc(y.note)}. <a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher.split(/[,(]/)[0]!.trim())}</a></li>`; }).join('')}</ul>`,
    data: src.co2,
  };
}
