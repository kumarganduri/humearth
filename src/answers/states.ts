// /states ("Your US state"): each state's share of electricity used by data centres, and the computers in it, as EPRI's two
// reports have them. The rows are copied from the reports' own tables (data/sources/answers.source.json, `states`), and every
// figure here is read out of a row or worked out from one. Pure: no DOM. The browser uses the top half (src/states.ts).
import { esc } from './bits';
import type { AnswersSource } from './types';

export const STATES_PATH = '/states';

/** One state as its two rows say: `share` is "MWh in 2023, per cent", `size` is MW in 2021, 2022 and 2023, then low, middle and high for 2024 and for 2030. */
export interface StateRow { name: string; share?: string; size?: string; newer?: [now: string, by2030: string] }
export interface StatesSource { shareFrom: string; sizeFrom: string; rows: Record<string, StateRow> }

export interface StateFacts {
  code: string; slug: string; name: string;
  /** In 2023. Missing for the states the report left out. */
  pct?: number; twh?: number; rank?: number;
  mw24?: [low: number, high: number]; mw30?: [low: number, high: number];
  /** At full power all year, the computers of 2024 would use this many times the estimate for 2023. */
  times?: number;
  /** A newer study's share now, and by 2030. */
  newer?: [now: number, by2030: number];
  /** Hum's own answer about the state. */
  answer?: { slug: string; q: string; plain: string };
}
export interface StatesData { all: StateFacts[]; counted: number; us: number; world: number; homeKwh: number }

/** Where each state sits on the map of squares: [row, column]. */
const TILES: Record<string, [number, number]> = {
  AK: [0, 0], ME: [0, 10], WI: [1, 5], VT: [1, 9], NH: [1, 10], WA: [2, 0], ID: [2, 1], MT: [2, 2], ND: [2, 3], MN: [2, 4], IL: [2, 5], MI: [2, 6], NY: [2, 8], MA: [2, 9],
  OR: [3, 0], NV: [3, 1], WY: [3, 2], SD: [3, 3], IA: [3, 4], IN: [3, 5], OH: [3, 6], PA: [3, 7], NJ: [3, 8], CT: [3, 9], RI: [3, 10], CA: [4, 0], UT: [4, 1], CO: [4, 2], NE: [4, 3], MO: [4, 4], KY: [4, 5], WV: [4, 6], VA: [4, 7], MD: [4, 8], DE: [4, 9],
  AZ: [5, 1], NM: [5, 2], KS: [5, 3], AR: [5, 4], TN: [5, 5], NC: [5, 6], SC: [5, 7], OK: [6, 3], LA: [6, 4], MS: [6, 5], AL: [6, 6], GA: [6, 7], HI: [7, 0], TX: [7, 3], FL: [7, 8],
};
/** The steps of amber, by share. */
export const STEPS = [1, 3, 6, 10] as const;
export const stepOf = (pct: number) => STEPS.filter((s) => pct >= s).length;

const slugOf = (name: string) => name.toLowerCase().replace(/ /g, '-');
/** "1,530", "–" (none found), and the report's own misprint for Iowa, "1.866", which is 1,866. */
const num = (s: string) => (s === '–' ? null : Number(s.replace(/,/g, '').replace(/^(\d)\.(\d{3})$/, '$1$2')));
/** A percentage in a quote like "1.2% CURRENT USE". */
const pctIn = (q: string) => Number(/^([\d.]+)%/.exec(q)![1]);

export function stateFacts(src: AnswersSource): StateFacts[] {
  const out = Object.entries(src.states!.rows).map(([code, r]): StateFacts => {
    const f: StateFacts = { code, slug: slugOf(r.name), name: r.name };
    if (r.share) { const [mwh, pct] = r.share.split(' '); f.twh = num(mwh!)! / 1e6; f.pct = Number(pct!.slice(0, -1)); }
    const mw = r.size?.split(' ').map(num);
    if (mw && mw[3] !== null) { f.mw24 = [mw[3]!, mw[5]!]; if (f.twh) f.times = (mw[4]! * 8760) / 1e6 / f.twh; }
    if (mw && mw[6] !== null) f.mw30 = [mw[6]!, mw[8]!];
    if (r.newer) f.newer = [pctIn(src.sources[r.newer[0]]!.quote), pctIn(src.sources[r.newer[1]]!.quote)];
    const a = src.answers.find((x) => x.slug === f.slug || x.slug === ({ georgia: 'georgia-bills', arizona: 'phoenix-water' } as Record<string, string>)[f.slug]);
    if (a) f.answer = { slug: a.slug, q: a.q, plain: a.plain };
    return f;
  });
  const ranked = out.filter((f) => f.pct !== undefined).sort((a, b) => b.pct! - a.pct!);
  ranked.forEach((f) => { f.rank = ranked.findIndex((x) => x.pct === f.pct) + 1; });
  return out;
}

/** The quotes the page rests on. */
export const stateCites = (src: AnswersSource): Set<string> => new Set(src.states ? [src.states.shareFrom, src.states.sizeFrom, 'usshare_2024', 'iea_15', ...Object.values(src.states.rows).flatMap((r) => r.newer ?? [])] : []);

/** What is wrong with the rows, for the build. */
export function validateStates(src: AnswersSource): string[] {
  if (!src.states) return [];
  const errs: string[] = [], { rows, shareFrom, sizeFrom } = src.states;
  for (const k of [shareFrom, sizeFrom]) if (!src.sources[k]) errs.push(`states: no source called ${k}`);
  for (const code of Object.keys(TILES)) if (!rows[code]) errs.push(`states: ${code} is missing`);
  for (const [code, r] of Object.entries(rows)) {
    if (!TILES[code]) errs.push(`states[${code}]: has no square on the map`);
    if (r.share && !/^[\d,]+ \d+\.\d\d%$/.test(r.share)) errs.push(`states[${code}].share: not “MWh per cent”`);
    if (r.size && !/^(?:(?:–|[\d,.]+) ){8}(?:–|[\d,.]+)$/.test(r.size)) errs.push(`states[${code}].size: not nine figures`);
    const mw = (r.size ?? '').split(' ').map(num);
    for (const i of [3, 6]) if (r.size && mw[i] !== null && !(mw[i]! <= mw[i + 1]! && mw[i + 1]! <= mw[i + 2]!)) errs.push(`states[${code}].size: low, middle and high are out of order`);
    for (const k of r.newer ?? []) if (!/^[\d.]+% /.test(src.sources[k]?.quote ?? '')) errs.push(`states[${code}].newer: ${k} is not a percentage`);
  }
  return errs;
}

export function statesData(src: AnswersSource): StatesData {
  const all = stateFacts(src);
  return { all, counted: all.filter((f) => f.pct !== undefined).length, us: numberOf(src, 'usshare_2024'), world: numberOf(src, 'iea_15'), homeKwh: src.ladder.find((r) => r.key === 'homeyear')!.wh / 1000 };
}
/** The one percentage in a quote. */
function numberOf(src: AnswersSource, key: string): number {
  const all = [...src.sources[key]!.quote.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per ?cent)/g)].map((m) => Number(m[1]));
  if (all.length !== 1) throw new Error(`states: ${key} has ${all.length} percentages, not one`);
  return all[0]!;
}

const n0 = (x: number) => x.toLocaleString('en-US');
const round2 = (x: number) => Number(x.toPrecision(2));
const homesText = (n: number) => (n >= 1e6 ? `${(round2(n) / 1e6).toLocaleString('en-US')} million US homes` : `${n0(round2(n))} US homes`);
export const twhText = (t: number) => (t >= 1 ? `${round2(t) >= 10 ? Math.round(t) : t.toFixed(1)} TWh` : t >= 0.095 ? `${t.toFixed(1)} TWh` : `${round2(t * 1000)} GWh`);
const rangeText = ([a, b]: [number, number]) => (a === b ? n0(a) : `${n0(a)} to ${n0(b)}`);
/** Far more computers than the older estimate allows for. */
export const TOO_LOW = 5;

/** The short version, for a screen reader and the page's own line under the map. */
export const stateSays = (f: StateFacts, d: StatesData) => (f.pct === undefined ? `${f.name}: EPRI gives no share for 2023.` : `${f.name}: data centres used ${f.pct}% of its electricity in 2023, by EPRI’s estimate. Number ${f.rank} of ${d.counted}.`);

export function stateHtml(f: StateFacts, d: StatesData): string {
  const bar = (label: string, v: number, own = false) => `<li${own ? ' class="own"' : ''}><span>${esc(label)}</span><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(0.4, (v / Math.max(d.us, f.pct ?? 0)) * 100).toFixed(1)}" height="4"/></svg><b class="num">${v}%</b></li>`;
  const out = [`<h2 id="st-name" tabindex="-1">${esc(f.name)}</h2>`];
  if (f.pct !== undefined) {
    out.push(`<p class="st-big"><b class="num">${f.pct}%</b> <span>of its electricity went to data centres in 2023, by EPRI’s estimate</span></p>`,
      `<p>That is about ${twhText(f.twh!)}, as much as about ${homesText((f.twh! * 1e9) / d.homeKwh)} use in a year. By share, ${esc(f.name)} was number ${f.rank} of the ${d.counted} states EPRI covered.</p>`,
      `<ul class="st-bars" aria-label="Next to the country and the world">${bar(`${f.name}, 2023`, f.pct, true)}${bar('United States, 2024', d.us)}${bar('World, 2024', d.world)}</ul>`);
  } else out.push(`<p class="st-none">EPRI gives no share for ${esc(f.name)}. Its estimate for 2023 covers the ${d.counted} states it found significant.</p>`);
  if (f.newer) out.push(`<p><b>A newer study says ${f.newer[0]}%,</b> and expects ${f.newer[1]}% by 2030. It is by the University of Virginia, from January 2026, and worked out another way.</p>`);
  if (f.mw24) out.push(`<p><b>The computers there.</b> EPRI’s newer report puts ${rangeText(f.mw24)} MW of them in the state in 2024, crypto mining included.${f.mw30 ? ` By 2030 it expects ${rangeText(f.mw30)} MW.` : ''} That is what they could draw with every one of them busy, before cooling. It is not what they use.</p>`);
  else if (f.mw30) out.push(`<p>EPRI’s newer report finds no large computers there in 2024, and expects none by 2030.</p>`);
  else out.push(`<p>EPRI’s newer report, which counts the computers in each state, has no row for it either.</p>`);
  if (f.times && f.times >= TOO_LOW) out.push(`<p class="st-low"><b>The ${f.pct}% is probably too low for today.</b> If the computers counted for 2024 ran at full power all year, they would use about ${Math.round(f.times)} times what the older report says. They don’t, but the gap is large.</p>`);
  if (f.answer) out.push(`<p><b>Hum has looked closer.</b> <a href="/q/${f.answer.slug}">${esc(f.answer.q)}</a> ${esc(f.answer.plain)}</p>`);
  out.push(`<p class="st-next">Is one planned near you? <a href="/planned">See what its size means</a>, or <a href="/letter#place=${encodeURIComponent(f.name)}">write to the people who decide</a>.</p>`);
  return out.join('\n');
}

/** The state somebody means: "iowa", "IA", "new-york", "data centers in iowa". Null when none is named, or it isn't clear. */
export function pickState(text: string, all: StateFacts[]): StateFacts | null {
  const t = text.trim(); if (!t) return null;
  const code = all.find((f) => f.code === t.toUpperCase()); if (code) return code;
  const words = ` ${t.toLowerCase().replace(/[^a-z]+/g, ' ').trim()} `.replace(/ washington d c | washington dc /, ' ');
  // "West Virginia" before "Virginia", and "Arkansas" is not "Kansas" (the spaces see to that).
  return [...all].sort((a, b) => b.name.length - a.name.length).find((f) => words.includes(` ${f.name.toLowerCase()} `)) ?? null;
}

/* ---------- the page, built ahead of time ---------- */

export function statesBody(src: AnswersSource): string {
  const d = statesData(src), s = src.states!, share = src.sources[s.shareFrom]!, size = src.sources[s.sizeFrom]!;
  const by = [...d.all].sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || a.name.localeCompare(b.name)), top = by[0]!, least = by.filter((f) => f.pct !== undefined).at(-1)!, over = by.filter((f) => (f.pct ?? 0) >= 10);
  const tile = (f: StateFacts) => { const [r, c] = TILES[f.code]!; return `<a class="st-t r${r} c${c} s${f.pct === undefined ? 'x' : stepOf(f.pct)}" href="#${f.slug}" data-st="${f.code}" aria-label="${esc(`${f.name}, ${f.pct === undefined ? 'no estimate' : `${f.pct}%`}`)}"><b>${f.code}</b><span>${f.pct === undefined ? '' : `${f.pct < 1 ? '&lt;1' : f.pct.toFixed(1)}%`}</span></a>`; };
  const key = [`under ${STEPS[0]}%`, ...STEPS.slice(0, -1).map((x, i) => `${x} to ${STEPS[i + 1]}%`), `${STEPS.at(-1)}% or more`];
  return `<article class="answer about states">
<h1>Data centres in your US state</h1>
<p class="lede">In 2023 data centres used ${top.pct}% of ${esc(top.name)}’s electricity and ${least.pct}% of ${esc(least.name)}’s. In ${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][over.length] ?? over.length} states it was 10% or more. These are estimates by EPRI, a US electricity research institute: nobody measures it. Find your state.</p>
<p class="st-pick js-only"><label for="st-pick">Your state</label> <select id="st-pick"><option value="">Choose a state</option>${[...d.all].sort((a, b) => a.name.localeCompare(b.name)).map((f) => `<option value="${f.code}">${esc(f.name)}</option>`).join('')}</select></p>
<nav class="st-map" aria-label="The states, as a map of squares">${[...d.all].sort((a, b) => a.name.localeCompare(b.name)).map(tile).join('')}</nav>
<p class="st-key" aria-hidden="true">${key.map((k, i) => `<span><i class="s${i}"></i>${k}</span>`).join('')}<span><i class="sx"></i>no estimate</span></p>
<section id="st-card" class="st-card" aria-labelledby="st-name" hidden></section>
<p class="sr-only" id="st-say" role="status"></p>
<h2>Every state, biggest share first</h2>
<div class="st-wrap" tabindex="0" role="region" aria-label="Table of every state"><table class="st-table"><thead><tr><th scope="col">State</th><th scope="col">Share of its electricity, 2023</th><th scope="col">Electricity, 2023</th><th scope="col">Computers in 2024, MW</th><th scope="col">Expected by 2030, MW</th></tr></thead>
<tbody>${by.map((f) => `<tr id="${f.slug}"><th scope="row">${f.answer ? `<a href="/q/${f.answer.slug}">${esc(f.name)}</a>` : esc(f.name)}</th><td class="num">${f.pct === undefined ? '–' : `${f.pct}%`}</td><td class="num">${f.twh === undefined ? '–' : twhText(f.twh)}</td><td class="num">${f.mw24 ? rangeText(f.mw24) : '–'}</td><td class="num">${f.mw30 ? rangeText(f.mw30) : '–'}</td></tr>`).join('\n')}</tbody></table></div>
<p class="muted">A dash means EPRI gives no figure. A linked name has an answer of its own on Hum.</p>
<h2>What to keep in mind</h2>
<ul class="plain">
<li><b>The shares are for 2023.</b> Much has been built since, so for many states they are too low now. A state’s card says so when the newer count of computers is far higher.</li>
<li><b>The two reports don’t match.</b> The first estimates electricity, in 2023. The second counts computers by the power they could draw, crypto mining included, and takes 2024’s from several lists that disagree. So each is a range.</li>
<li><b>2030 is a forecast.</b> EPRI works it out from announced projects, and many of those are never built.</li>
<li><b>A share can be high because a state is small.</b> ${esc(by[1]!.name)} came second in 2023 with ${twhText(by[1]!.twh!)}. Texas, with ${twhText(d.all.find((f) => f.code === 'TX')!.twh!)}, came far lower.</li></ul>
<h2>Where the figures come from</h2>
<p><a href="${esc(share.url)}" rel="noopener noreferrer">EPRI, Powering Intelligence, May 2024</a>, Table A1, for the shares and the electricity. <a href="${esc(size.url)}" rel="noopener noreferrer">EPRI, Powering Intelligence, 2026 update</a>, Table 2, for the computers. Hum copied both tables on ${share.retrieved === size.retrieved ? '' : 'or before '}${esc(new Date(`${share.retrieved}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))}. The newer study is the <a href="${esc(src.sources[s.rows.MN!.newer![0]]!.url)}" rel="noopener noreferrer">University of Virginia’s</a>, for eight states around the Great Lakes. The bars use <a href="/q/us-share">the US share</a> and <a href="/q/world-share">the world’s</a>. Homes are average US homes, ${n0(d.homeKwh)} kWh a year.</p>
<p>Somewhere else? <a href="/place">Find your country</a>. Want it measured? <a href="/missing">See who has the numbers</a>.</p>
<script type="application/json" id="st-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
</article>`;
}
