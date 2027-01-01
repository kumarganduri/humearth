// /your-ai-year: "Your year of AI". Plain counts in (questions a day, pictures and short videos a week), a year's
// electricity, CO2 and water out, always low · middle · high. Pure strings: build-data prebuilds the page with an
// average user's year (readable with scripts off), and src/year.ts redraws the card as the sliders move.
//
//   usage ──weeklyRange (the same engine as /earth's "Your part")── × 52 weeks ──> yearResult
//   yearResult + YearCompare (phone, home, flight, a person's CO2: all from data/sources) ──> yearCardHtml
//
// Every comparison figure comes from answers.source.json (yearCompare), never typed in here.

import { weeklyRange } from '../footprint/engine';
import { ACTIVITIES, LEVELS, type Activity, type Constants, type Level, type Usage } from '../footprint/types';
import type { AnswersSource } from '../answers/types';
import { clampUsage, LIMITS } from './calculator';
import { esc, formatNumber, rangeText } from './format';

export const WEEKS = 52;
const HOURS_A_YEAR = 365 * 24;

/** A home whose yearly electricity the card compares with. `basis` names who measured it. */
export interface YearHome { label: string; kwh: number; basis: string }

/** The yardsticks, each read from data/sources by yearCompare. */
export interface YearCompare {
  /** OpenAI's average user (NBER paper), messages a week, and the same rounded to whole questions a day. */
  typicalPerWeek: number;
  typicalPerDay: number;
  /** The heavy user Hum's "my year" answer uses. */
  heavyPerDay: number;
  phoneWh: number;
  home: YearHome;
  /** One passenger on a domestic flight, grams of CO2 per km. */
  flightGPerKm: number;
  /** An average person's fossil CO2 a year, kg. */
  personKg: number;
  /** The beef in one burger, kg of CO2e. */
  burgerKg: number;
}

/** The yardsticks, from the answers file: the ladder's phone and US home, and the sums behind "my year". */
export function yearCompare(src: AnswersSource): YearCompare {
  const rung = (k: string) => src.ladder.find((r) => r.key === k)!;
  const calc = (k: string) => {
    const c = src.calcs[k];
    if (!c) throw new Error(`yearCompare: calc "${k}" is missing from answers.source.json`);
    return c;
  };
  const heavy = Object.keys(calc('heavy_kg').assume ?? {})[0];
  const typicalPerWeek = calc('msgs_per_user').result;
  return {
    typicalPerWeek,
    typicalPerDay: Math.round(typicalPerWeek / 7),
    heavyPerDay: Number(heavy),
    phoneWh: rung('phone').wh,
    home: { label: 'a US home', kwh: rung('homeyear').wh / 1000, basis: 'Epoch AI from US data' },
    flightGPerKm: calc('flight_kg').result, // 229 kg over 1,000 km = 229 g a km
    personKg: calc('person_t').result * 1000,
    burgerKg: calc('et_burger').result,
  };
}

export interface YearResult {
  usage: Usage;
  wh: Record<Level, number>;
  co2g: Record<Level, number>;
  waterL: Record<Level, number>;
  /** Middle Wh a year per activity. */
  perActivityWh: Record<Activity, number>;
}

/** `exact`: take the counts as they are. Half of three pictures a week is one and a half, which a slider can’t say. */
export function yearResult(u: Partial<Record<keyof Usage, unknown>>, c: Constants, exact = false): YearResult {
  const usage = exact ? (u as Usage) : clampUsage(u);
  const r = weeklyRange(usage, c);
  const by = (f: (l: Level) => number) => Object.fromEntries(LEVELS.map((l) => [l, f(l) * WEEKS])) as Record<Level, number>;
  return {
    usage,
    wh: by((l) => r[l].totals.energy),
    co2g: by((l) => r[l].totals.co2),
    waterL: by((l) => r[l].totals.water / 1000),
    perActivityWh: Object.fromEntries(ACTIVITIES.map((a) => [a, r.mid.perActivityWh[a] * WEEKS])) as Record<Activity, number>,
  };
}

type Triple = Record<Level, number>;
/** One unit for all three levels, picked by the middle figure. */
function scaled(t: Triple, small: string, big: string, at: number): { r: { low: number; mid: number; high: number }; unit: string } {
  const div = t.mid >= at ? at : 1;
  return { r: { low: t.low / div, mid: t.mid / div, high: t.high / div }, unit: div === 1 ? small : big };
}
export const energyOf = (t: Triple) => scaled(t, 'Wh', 'kWh', 1000);
export const co2Of = (t: Triple) => scaled(t, 'g', 'kg', 1000);
export const waterOf = (t: Triple) => ({ r: { low: t.low, mid: t.mid, high: t.high }, unit: 'litres' });

/** Two significant figures, for comparisons: "about 26", "about 1,400", "about 0.0051". */
export function about(n: number): string {
  if (n >= 1e6) return `${Number((n / 1e6).toPrecision(2))} million`;
  return Number(n.toPrecision(2)).toLocaleString('en-US', { maximumFractionDigits: 6 });
}

/** The comparisons under each figure, from the middle values. */
export function comparisons(y: YearResult, cmp: YearCompare): { energy: string; co2: string; water: string } {
  const charges = y.wh.mid / cmp.phoneWh;
  const hours = y.wh.mid / ((cmp.home.kwh * 1000) / HOURS_A_YEAR);
  const homeTime = hours >= 48 ? `${about(hours / 24)} days` : hours >= 1 ? `${about(hours)} ${hours < 1.05 ? 'hour' : 'hours'}` : `${about(Math.max(hours * 60, 1))} minutes`;
  const km = y.co2g.mid / cmp.flightGPerKm;
  const share = (y.co2g.mid / 1000 / cmp.personKg) * 100;
  const bottles = y.waterL.mid * 2;
  if (y.wh.mid === 0) return { energy: 'Nothing to add up.', co2: '', water: '' };
  return {
    energy: `${charges < 1 ? 'Less than one phone charge' : `About ${about(charges)} phone charges`}, or ${homeTime} of electricity for ${cmp.home.label}.`,
    co2: `Warms the climate about as much as flying ${about(km)} km on a domestic flight. It is ${about(share)}% of an average person’s CO₂ from fossil fuels in a year.`,
    water: `About ${about(bottles)} half-litre ${bottles >= 0.95 && bottles < 1.05 ? 'bottle' : 'bottles'}, counting the water power plants use.`,
  };
}

/** "Questions: 0.65 kWh. Videos: 4.7 kWh, 88% of your year." */
export function breakdown(y: YearResult, c: Constants): string {
  const p = y.perActivityWh;
  const total = p.text + p.images + p.videos;
  if (total === 0) return 'No AI, so nothing to add up.';
  if (p.images + p.videos === 0) return `All of it is questions. One short AI video uses about as much electricity as ${about(c.values.videoClipWh.mid / c.values.textPromptWh.mid)} questions (middle figures).`;
  const e = (wh: number) => { const s = energyOf({ low: wh, mid: wh, high: wh }); return `${formatNumber(s.r.mid)} ${s.unit}`; };
  const pct = (wh: number) => Math.round((wh / total) * 100);
  const parts: string[] = [];
  if (p.text > 0) parts.push(`Questions: ${e(p.text)}${p.images + p.videos > 0 ? `, ${pct(p.text)}%` : ''}.`);
  if (p.images > 0) parts.push(`Pictures: ${e(p.images)}, ${pct(p.images)}%.`);
  if (p.videos > 0) parts.push(`Videos: ${e(p.videos)}, ${pct(p.videos)}%.`);
  const lead = p.videos > p.text + p.images ? 'Your videos are most of it. ' : '';
  return `${lead}${parts.join(' ')} (Middle figures.)`;
}

const LABEL = { energy: 'Electricity', co2: 'CO₂', water: 'Water' } as const;

/** The result card: three figures, each a range with one everyday comparison (redrawn by src/year.ts). */
export function yearCardHtml(y: YearResult, cmp: YearCompare): string {
  const cmpLines = comparisons(y, cmp);
  const line = (k: keyof typeof LABEL, s: { r: { low: number; mid: number; high: number }; unit: string }) => {
    const range = s.r.low === s.r.high ? '' : `<span class="rng">from ${formatNumber(s.r.low)} to ${formatNumber(s.r.high)} ${esc(s.unit)}</span>`;
    return `<div class="y-line"><p class="k">${LABEL[k]}</p><p class="val"><span class="mid num derived">${formatNumber(s.r.mid)}</span> ${esc(s.unit)} <span class="muted">a year</span></p>${range}${cmpLines[k] ? `<p class="cmp">${esc(cmpLines[k])}</p>` : ''}<span class="sr-only">${esc(`${LABEL[k]}: ${rangeText(s.r, s.unit)} a year`)}</span></div>`;
  };
  const u = y.usage;
  const who = `${u.questionsPerDay} ${u.questionsPerDay === 1 ? 'question' : 'questions'} a day, ${u.picturesPerWeek} ${u.picturesPerWeek === 1 ? 'picture' : 'pictures'} and ${u.videosPerWeek} short ${u.videosPerWeek === 1 ? 'video' : 'videos'} a week`;
  return `<p class="y-who">A year of ${esc(who)}, by Hum’s sums:</p>${line('energy', energyOf(y.wh))}${line('co2', co2Of(y.co2g))}${line('water', waterOf(y.waterL))}`;
}

/** What Share sends: the middle figures with their range, and a link that opens the same sliders. */
export function shareText(y: YearResult, cmp: YearCompare): string {
  const e = energyOf(y.wh), c = co2Of(y.co2g), charges = y.wh.mid / cmp.phoneWh;
  return `My year of AI, by Hum’s sums: about ${formatNumber(e.r.mid)} ${e.unit} of electricity${charges >= 1.05 ? ` (${about(charges)} phone charges)` : ''} and ${formatNumber(c.r.mid)} ${c.unit} of CO₂ (from ${formatNumber(c.r.low)} to ${formatNumber(c.r.high)} ${c.unit}). Every number is sourced. Work out yours:`;
}
/** The sliders live in the #fragment, so nobody's usage is ever sent to a server (not even to Hum's). */
export const shareHash = (u: Usage) => `#q=${u.questionsPerDay}&p=${u.picturesPerWeek}&v=${u.videosPerWeek}`;
export function usageFromHash(hash: string): Usage | null {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (!p.has('q') && !p.has('p') && !p.has('v')) return null;
  return clampUsage({ questionsPerDay: p.get('q') ?? 0, picturesPerWeek: p.get('p') ?? 0, videosPerWeek: p.get('v') ?? 0 });
}

/** The engine's inputs, without the source lists (the page embeds these; How we know has the sources). */
export function yearValues(c: Constants): Pick<Constants, 'values'> {
  return { values: Object.fromEntries(Object.entries(c.values).map(([k, v]) => [k, { label: v.label, unit: v.unit, low: v.low, mid: v.mid, high: v.high, sources: [] }])) as unknown as Constants['values'] };
}

export const YEAR_PATH = '/your-ai-year';

/** The page body (inside pageShell). */
export function yearPageHtml(c: Constants, cmp: YearCompare, homesJson: string, change: (u: Usage) => string): string {
  const start: Usage = { questionsPerDay: cmp.typicalPerDay, picturesPerWeek: 0, videosPerWeek: 0 };
  const y = yearResult(start, c);
  const ctrl = (k: keyof Usage) =>
    `<div class="ctrl"><label for="u-${k}">${esc(LIMITS[k].label)} ${esc(LIMITS[k].per)} <output class="num" aria-live="off" id="v-${k}" for="u-${k}">${start[k]}</output></label><input type="range" id="u-${k}" data-k="${k}" min="0" max="${LIMITS[k].max}" step="1" value="${start[k]}" disabled></div>`;
  const preset = (label: string, u: Usage, on = false) =>
    `<button type="button" class="btn quiet preset" data-q="${u.questionsPerDay}" data-p="${u.picturesPerWeek}" data-v="${u.videosPerWeek}" aria-pressed="${on}">${esc(label)}</button>`;
  const v = c.values;
  const per = (k: 'textPromptWh' | 'imageWh' | 'videoClipWh', what: string) => `<li>${what}: <span class="num">${esc(rangeText(v[k], 'Wh'))}</span></li>`;
  const data = JSON.stringify({ ...yearValues(c), cmp }).replace(/</g, '\\u003c');
  return `<article class="answer year" aria-labelledby="y-h">
<h1 id="y-h">Your year of AI</h1>
<p class="lede">How much electricity, CO₂ and water does your own AI use add up to in a year? Set the sliders to match how you use it. Every figure is a range. The middle is for typical questions; the high end is OpenAI’s average, which long, hard jobs pull up.</p>
<div class="presets js-only" role="group" aria-label="Start from">${preset(`About ${cmp.typicalPerDay} typical questions a day`, start, true)}${preset(`A heavy user: ${cmp.heavyPerDay} a day`, { questionsPerDay: cmp.heavyPerDay, picturesPerWeek: 0, videosPerWeek: 0 })}</div>
<div class="ctrls">${ctrl('questionsPerDay')}${ctrl('picturesPerWeek')}${ctrl('videosPerWeek')}</div>
<p class="muted">Do you use a coding agent? This leaves it out, and it can use far more than everything here: <a href="/q/coding-agents">what coding agents use</a>.</p>
<noscript><p class="muted">With scripts off this shows about ${cmp.typicalPerDay} typical questions a day: OpenAI’s paper counts about ${formatNumber(Math.round(cmp.typicalPerWeek))} messages a week for each user.</p></noscript>
<section class="y-card" id="y-card" aria-label="Your year">${yearCardHtml(y, cmp)}</section>
<p class="sr-only" id="y-live" role="status"></p>
<p class="say" id="y-say">${esc(breakdown(y, c))}</p>
<div class="share js-only" id="y-share" data-share-text="${esc(shareText(y, cmp))}" data-share-url="https://humearth.org${YEAR_PATH}${shareHash(start)}"><button type="button" class="btn solid">Share my year</button> <span class="share-done muted" aria-live="polite"></span></div>
<p class="muted">Your answers stay on this page. A shared link carries them after a #, the part of a link browsers never send to a server.</p>
<section aria-labelledby="y-c-h" class="js-only"><h2 id="y-c-h">What would change it most</h2>
<div id="y-change">${change(start)}</div></section>
<h2>How Hum adds it up</h2>
<p>Each use is counted at the data centre, then the week is multiplied by ${WEEKS}.</p>
<ul class="plain">${per('textPromptWh', 'One text answer')}${per('imageWh', 'One AI picture')}${per('videoClipWh', 'One short AI video (about 5 seconds)')}
<li>CO₂ for each kWh, from Google’s figure after its clean-power deals to China’s grid: <span class="num">${esc(rangeText(v.gridGCO2PerKWh, 'g'))}</span></li>
<li>Water for each kWh, cooling at the data centre plus water used at power plants: <span class="num">${esc(rangeText({ low: v.onsiteWaterLPerKWh.low + v.offsiteWaterLPerKWh.low, mid: v.onsiteWaterLPerKWh.mid + v.offsiteWaterLPerKWh.mid, high: v.onsiteWaterLPerKWh.high + v.offsiteWaterLPerKWh.high }, 'litres'))}</span></li></ul>
<p>The low end uses every low figure together and the high end every high one, so the truth for most people is well inside the range.</p>
<h2>What this leaves out</h2>
<ul class="plain"><li><b>“Thinking” modes, deep research and coding agents.</b> They can use far more than the high end here: <a href="/q/reasoning">thinking modes</a>, <a href="/q/coding-agents">coding agents</a>.</li><li>Training the models, making the chips and building the data centres. <a href="/q/training-vs-using">Training against everyday use</a>.</li>
<li>Your own phone or laptop, and the network in between.</li>
<li>Which grid answers your questions: companies don’t publish it, so the range runs from Google’s figure after its clean-power deals to a coal-heavy grid.</li></ul>
<p>For the world’s total, not just yours: <a href="/q/world-share">how much of the world’s electricity data centres use</a>. For what actually cuts it: <a href="/q/what-can-i-do">what you can do</a>.</p>
<p class="src">Per-use figures, grid CO₂ and water: <a href="/how-we-know#numbers">How we know</a>, with every source and the date its quote was checked. The comparisons: a phone charge (US EPA, ${formatNumber(cmp.phoneWh)} Wh, from Hum’s size ladder), <span id="y-home-src">${esc(cmp.home.label)} (${formatNumber(cmp.home.kwh)} kWh a year, ${esc(cmp.home.basis)})</span>, a domestic flight (${formatNumber(cmp.flightGPerKm)} g of CO₂e a passenger-km, counting the extra warming at altitude, Our World in Data) and an average person’s fossil CO₂ (${formatNumber(cmp.personKg / 1000)} tonnes, Global Carbon Project and UN), from <a href="/q/my-year">the “my year” answer</a>, with its sources.</p>
<script type="application/json" id="year-data">${data}</script>
${homesJson}
</article>`;
}
