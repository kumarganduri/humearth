// /convert ("What does that number mean?"): an amount of electricity, or the size of a data centre, restated in
// everyday things. Pure (no DOM): the build prebuilds the page with one example and src/convert.ts redraws it.
//
//   amount + unit ──► toWh ──► one line for each rung of Hum's size ladder (questions, phone charges, homes,
//                              the world's data centres), so every yardstick is a sourced figure
//
// A size (kW, MW, GW) is power, not an amount: it becomes an amount by assuming the site draws it every hour
// of a year. That is a ceiling, and the page says so.

import type { AnswersSource, Rung } from './types';
import { esc, homesData, SITE } from './bits';
import type { LocalHome } from './pure';

export const CONVERT_PATH = '/convert';
/** Amounts of electricity, in Wh. */
export const ENERGY_UNITS = { Wh: 1, kWh: 1e3, MWh: 1e6, GWh: 1e9, TWh: 1e12 } as const;
/** Sizes (power), in watts. */
export const POWER_UNITS = { kW: 1e3, MW: 1e6, GW: 1e9 } as const;
export type Unit = keyof typeof ENERGY_UNITS | keyof typeof POWER_UNITS;
export const UNITS = [...Object.keys(ENERGY_UNITS), ...Object.keys(POWER_UNITS)] as Unit[];
/** The calendar, not a sourced figure: a year of 365 days. */
export const HOURS_A_YEAR = 24 * 365;
/** The largest amount the page takes (anything bigger is a typo). */
export const MAX_AMOUNT = 1e6;
/** Example inputs for the buttons: round sizes news stories use. They claim nothing about any site. */
export const EXAMPLES: Amount[] = [{ n: 100, u: 'MW' }, { n: 1, u: 'GW' }];
/** What the page shows before anyone types. */
export const START: Amount = { n: 1, u: 'GW' };

export interface Amount { n: number; u: Unit }

export const isPower = (u: Unit): u is keyof typeof POWER_UNITS => u in POWER_UNITS;

/** A typed number. A comma can mark the decimals ("1,5", "0,125", "1.200,5") or the thousands ("1,200"), and a space the thousands ("1 200"). */
export function typedNumber(typed: string): number {
  const t = typed.replace(/\s/g, '');
  if (/^(?:\d+,(?:\d{1,2}|\d{4,})|0+,\d+)$/.test(t)) return Number(t.replace(',', '.'));
  if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  return Number(t.replace(/,/g, '') || NaN);
}

/** A typed amount, or null when it isn't a number above zero in a unit Hum knows. */
export function readAmount(n: unknown, u: unknown): Amount | null {
  const v = typeof n === 'number' ? n : typedNumber(String(n ?? ''));
  if (!Number.isFinite(v) || v <= 0 || !UNITS.includes(u as Unit)) return null;
  return { n: Math.min(v, MAX_AMOUNT), u: u as Unit };
}

/** The amount in Wh. A size is taken as drawn every hour of a year. */
export const toWh = (a: Amount) => (isPower(a.u) ? a.n * POWER_UNITS[a.u] * HOURS_A_YEAR : a.n * ENERGY_UNITS[a.u]);

const sig = (v: number, d = 2) => v.toLocaleString('en-US', { maximumSignificantDigits: d });

/** "56", "1,500", "46 million": a count to two significant figures. */
export function about(n: number): string {
  for (const [k, w] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']] as const) if (n >= k) return `${sig(n / k)} ${w}`;
  return sig(n);
}

/** Energy in the unit that keeps it short: "8.76 TWh", "28 kWh". */
export function energyText(wh: number): string {
  const [k, unit] = wh >= 1e12 ? [1e12, 'TWh'] : wh >= 1e9 ? [1e9, 'GWh'] : wh >= 1e6 ? [1e6, 'MWh'] : wh >= 1e3 ? [1e3, 'kWh'] : [1, 'Wh'];
  return `${sig(wh / (k as number), 3)} ${unit}`;
}

export const amountText = (a: Amount) => `${a.n.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${a.u}`;

/** "A 300 MW site" but "An 800 MW site": 8, 11 and 18 start with a vowel sound. */
export const an = (a: Amount) => (/^(8|1[18](?!\d))/.test(amountText(a)) ? 'An' : 'A');

/** A count this big means nothing to anyone ("26 trillion questions"), so that line is left out. */
const TOO_MANY = 1e9;

export interface Line { key: string; label: string; big: string; rest: string; note: string }

const COUNTED: Record<string, [label: string, one: string, many: string]> = {
  question: ['AI questions', 'short AI question', 'short AI questions'],
  phone: ['Phone charges', 'phone charge', 'phone charges'],
  video: ['AI video clips', 'short AI video clip', 'short AI video clips'],
  kettle: ['Boiling water', 'litre of water boiled', 'litres of water boiled'],
};
const SHARED: Record<string, [label: string, what: string]> = {
  ai: ['Next to AI', 'what AI in the world’s data centres uses in a year'],
  all: ['Next to every data centre', 'what all the world’s data centres use in a year'],
};
const upper = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const homesOf = (label: string) => label.replace(/^an? /, '').replace(/\bhome\b/, 'homes');

/** The amount in each of the ladder's yardsticks that gives a count people can picture. `home` swaps the US home for the visitor's country's. */
export function lines(wh: number, rungs: Rung[], home?: LocalHome | null): Line[] {
  const out: Line[] = [];
  const rung = new Map(rungs.map((r) => [r.key, r]));
  for (const r of rungs) {
    const c = COUNTED[r.key];
    if (c) {
      const x = wh / r.wh;
      if (x < 0.95 || x >= TOO_MANY) continue;
      out.push({ key: r.key, label: c[0], big: about(x), rest: x < 1.5 ? c[1] : c[2], note: upper(r.note) });
    }
  }
  const usHome = rung.get('homeyear');
  if (usHome || home) {
    const h = home ? { label: home.label, wh: home.kwh * 1000, note: `${home.kwh.toLocaleString('en-US')} kWh a year for ${home.label} (${home.by}, ${home.year})` } : { label: 'a US home', wh: usHome!.wh, note: upper(usHome!.note) };
    const x = wh / h.wh, hours = x * HOURS_A_YEAR;
    const span = hours >= 48 ? [hours / 24, 'days'] as const : hours >= 1 ? [hours, 'hours'] as const : hours * 60 >= 1 ? [hours * 60, 'minutes'] as const : [hours * 3600, 'seconds'] as const;
    if (x >= 1) out.push({ key: 'home', label: 'Homes', big: about(x), rest: `${x < 1.5 ? h.label.replace(/^an? /, '') : homesOf(h.label)} for a year`, note: h.note });
    else if (span[0] >= 1) out.push({ key: 'home', label: 'Homes', big: about(span[0]), rest: `${span[0] < 1.5 ? span[1].slice(0, -1) : span[1]} of electricity for ${h.label}`, note: h.note });
  }
  for (const r of rungs) {
    const s = SHARED[r.key];
    if (!s) continue;
    const x = wh / r.wh;
    if (x < 1e-6) continue;
    if (x < 0.95) out.push({ key: r.key, label: s[0], big: `${sig(x * 100)}%`, rest: `of ${s[1]}`, note: upper(r.note) });
    else if (x < 1.05) out.push({ key: r.key, label: s[0], big: 'The same', rest: `as ${s[1]}`, note: upper(r.note) });
    else out.push({ key: r.key, label: s[0], big: `${about(x)} times`, rest: s[1], note: upper(r.note) });
  }
  return out;
}

/** The sentence above the comparisons. For a size it carries the assumption. */
export function lead(a: Amount): string {
  const wh = toWh(a);
  if (isPower(a.u)) return `${an(a)} ${amountText(a)} site drawing full power every hour of a year would use ${energyText(wh)}. That is about:`;
  return `${amountText(a)} of electricity${energyText(wh) === amountText(a) ? '' : ` (${energyText(wh)})`} is about:`;
}

/** The result card (redrawn by src/convert.ts as the visitor types). */
export function convertCardHtml(a: Amount | null, rungs: Rung[], home?: LocalHome | null): string {
  if (!a) return '<p class="y-who">Type a number above zero.</p>';
  const list = lines(toWh(a), rungs, home);
  if (!list.length) return `<p class="y-who">${esc(amountText(a))} is too small to compare with anything on Hum’s ladder.</p>`;
  return `<p class="y-who">${esc(lead(a))}</p>${list.map((l) => `<div class="y-line"><p class="k">${esc(l.label)}</p><p class="val"><span class="mid num derived">${esc(l.big)}</span> ${esc(l.rest)}</p><span class="rng">${esc(l.note)}</span></div>`).join('')}`;
}

/** Why a size is not an amount, shown under the card when the unit is one. */
export const POWER_NOTE = 'Usually a ceiling: MW and GW say how much power a site can draw at once, and real data centres run below full power for much of the year. But some companies count only the computers, and cooling comes on top.';

export function shareText(a: Amount, rungs: Rung[]): string {
  const wh = toWh(a);
  const pick = lines(wh, rungs).find((l) => l.key === 'home') ?? lines(wh, rungs)[0];
  const head = isPower(a.u) ? `${an(a)} ${amountText(a)} data centre at full power all year would use ${energyText(wh)}` : `${amountText(a)} of electricity`;
  return `${head}${pick ? `: about ${pick.big} ${pick.rest}` : ''}, by Hum’s sums. Try your own number:`;
}

/** The amount lives after the #, so it is never sent to a server. */
export const convertHash = (a: Amount) => `#n=${a.n}&u=${a.u}`;
export function amountFromHash(hash: string): Amount | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  return p.has('n') ? readAmount(p.get('n'), p.get('u')) : null;
}

/** The page body (inside pageShell). */
export function convertBody(src: AnswersSource, water: { options: string; preset: string; how: string; data: unknown }): string {
  const waterOptions = water.options;
  const rungs = src.ladder;
  const used = rungs.filter((r) => COUNTED[r.key] || SHARED[r.key] || r.key === 'homeyear');
  const all = rungs.find((r) => r.key === 'all');
  const opt = (u: Unit) => `<option value="${u}"${u === START.u ? ' selected' : ''}>${u}</option>`;
  const preset = (a: Amount, label = amountText(a)) => `<button type="button" class="btn quiet preset" data-n="${a.n}" data-u="${a.u}" aria-pressed="${a.n === START.n && a.u === START.u}">${esc(label)}</button>`;
  const worldPreset = all ? preset({ n: all.wh / ENERGY_UNITS.TWh, u: 'TWh' }, `${energyText(all.wh)}: every data centre, for a year`) : '';
  const data = JSON.stringify({ water: water.data, rungs: rungs.map(({ key, wh, label, note }) => ({ key, wh, label, note })) }).replace(/</g, '\\u003c');
  const how = used.map((r) => {
    const s = src.sources[r.source]!;
    return `<li>${esc(r.label)}: <span class="num">${esc(energyText(r.wh))}</span>. ${esc(upper(r.note))}. <a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher.split(/[,(]/)[0]!.trim())}</a></li>`;
  }).join('');
  return `<article class="answer year convert" aria-labelledby="cv-h">
<h1 id="cv-h">What does that number mean?</h1>
<p class="lede">News about data centres comes in megawatts and terawatt-hours. Type the number and see it as phone charges, homes and a share of the world’s data centres. Water works too: “5 million gallons a day” beside data centres that publish theirs.</p>
<div class="cv-in js-only" role="group" aria-label="The number to convert"><div><label for="cv-n">Number</label><input id="cv-n" type="text" inputmode="decimal" autocomplete="off" value="${START.n}" disabled></div><div><label for="cv-u">Unit</label><select id="cv-u" disabled><optgroup label="An amount of electricity">${(Object.keys(ENERGY_UNITS) as Unit[]).map(opt).join('')}</optgroup><optgroup label="A size, running all year">${(Object.keys(POWER_UNITS) as Unit[]).map(opt).join('')}</optgroup>${waterOptions}</select></div></div>
<div class="presets js-only" role="group" aria-label="Try">${EXAMPLES.map((a) => preset(a)).join('')}${worldPreset}${water.preset}</div>
<noscript><p class="muted">With scripts off this shows one example: a site of ${esc(amountText(START))}.</p></noscript>
<section class="y-card" id="cv-card" aria-label="In everyday things">${convertCardHtml(START, rungs)}</section>
<p class="sr-only" id="cv-say" role="status"></p>
<p class="say" id="cv-note"${isPower(START.u) ? '' : ' hidden'}>${esc(POWER_NOTE)}</p>
<div class="share js-only" id="cv-share" data-share-text="${esc(shareText(START, rungs))}" data-share-url="${SITE}${CONVERT_PATH}${convertHash(START)}"><button type="button" class="btn solid">Share this</button> <span class="share-done muted" aria-live="polite"></span></div>
<p class="muted">The number stays on this page. A shared link carries it after a #, the part of a link browsers never send to a server.</p>
<h2>A size or an amount?</h2>
<p>kW, MW and GW are a size: how much power something can draw at one moment. Wh, kWh, MWh, GWh and TWh are an amount: power used over time. A headline about “a 1 GW data centre” gives its size. To turn a size into an amount, Hum multiplies it by the ${HOURS_A_YEAR.toLocaleString('en-US')} hours in a year, as if the site never dropped below full power. More in <a href="/glossary#mw">the glossary</a> and in <a href="/q/big-data-centre">how much one big data centre uses</a>.</p>
<h2>What Hum compares with</h2>
<ul class="plain">${how}</ul>
${water.how}
<p>For electricity, these are the rungs of Hum’s size ladder. If the browser says which country you are in, the home is a typical home there. Every count is rounded to two figures: the yardsticks are estimates, so more would be false precision.</p>
<p class="src">For your own use of AI, not a headline’s number: <a href="/your-ai-year">Your year of AI</a>.</p>
<script type="application/json" id="convert-data">${data}</script>
${homesData(src)}
</article>`;
}
