// /states ("Your US state"): each state's share of electricity used by data centres, as EPRI's two reports have it. The
// newer one draws the shares for 2024 and 2030 in a chart and prints no values: Hum measured the dots (`chart`). The other
// rows are copied from the reports' own tables (data/sources/answers.source.json, `states`). Every figure here is read out
// of a row. Pure: no DOM. The browser uses the top half (src/states.ts).
import { esc } from './bits';
import type { AnswersSource } from './types';

export const STATES_PATH = '/states';

/** One state as its rows say: `chart` is the share in % for 2024, low and high, then for 2030, low and high. `share` is "MWh in 2023, per cent" in the
 *  older report. `size` is MW in 2021, 2022 and 2023, then low, middle and high for 2024 and for 2030. */
export interface StateRow { name: string; chart?: string; share?: string; size?: string; newer?: [now: string, by2030: string] }
export interface StatesSource { chartFrom: string; shareFrom: string; sizeFrom: string; us: number[]; rows: Record<string, StateRow> }

type Range = [low: number, high: number];
export interface StateFacts {
  code: string; slug: string; name: string;
  /** Share of its electricity in 2024, the middle of it, and the share expected by 2030. Missing for the two states the chart leaves out. */
  now?: Range; mid?: number; by30?: Range;
  /** By share in 2024, for those at 1% or more: under that the chart is too coarse to rank. */
  rank?: number;
  /** The older report's share, for 2023. */
  pct23?: number;
  mw24?: Range; mw30?: Range;
  /** Another study's share, and by 2030. */
  other?: [now: number, by2030: number];
  /** Hum's own answer about the state, or a place in it. */
  answer?: { slug: string; q: string; plain: string };
}
export interface StatesData { all: StateFacts[]; counted: number; us: number; world: number }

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
    if (r.chart) { const [a, b, c, e] = r.chart.split(' ').map(Number) as [number, number, number, number]; f.now = [a, b]; f.mid = (a + b) / 2; f.by30 = [c, e]; }
    if (r.share) f.pct23 = Number(r.share.split(' ')[1]!.slice(0, -1));
    const mw = r.size?.split(' ').map(num);
    if (mw && mw[3] !== null) f.mw24 = [mw[3]!, mw[5]!];
    if (mw && mw[6] !== null) f.mw30 = [mw[6]!, mw[8]!];
    if (r.newer) f.other = [pctIn(src.sources[r.newer[0]]!.quote), pctIn(src.sources[r.newer[1]]!.quote)];
    const a = src.answers.find((x) => x.slug === f.slug || x.slug === ({ georgia: 'georgia-bills', arizona: 'phoenix-water', tennessee: 'memphis' } as Record<string, string>)[f.slug]);
    if (a) f.answer = { slug: a.slug, q: a.q, plain: a.plain };
    return f;
  });
  const ranked = out.filter((f) => (f.mid ?? 0) >= 1).sort((a, b) => b.mid! - a.mid!);
  ranked.forEach((f) => { f.rank = ranked.findIndex((x) => x.mid === f.mid) + 1; });
  return out;
}

/** The quotes the page rests on. */
export const stateCites = (src: AnswersSource): Set<string> => new Set(src.states ? [src.states.chartFrom, 'st_va', src.states.shareFrom, src.states.sizeFrom, 'usshare_2024', 'iea_15', ...Object.values(src.states.rows).flatMap((r) => r.newer ?? [])] : []);

/** What is wrong with the rows, for the build. */
export function validateStates(src: AnswersSource): string[] {
  if (!src.states) return [];
  const errs: string[] = [], { rows, chartFrom, shareFrom, sizeFrom } = src.states;
  for (const k of [chartFrom, shareFrom, sizeFrom]) if (!src.sources[k]) errs.push(`states: no source called ${k}`);
  for (const code of Object.keys(TILES)) if (!rows[code]) errs.push(`states: ${code} is missing`);
  for (const [code, r] of Object.entries(rows)) {
    if (!TILES[code]) errs.push(`states[${code}]: has no square on the map`);
    const c = (r.chart ?? '0 0 0 0').split(' ').map(Number); if (c.length !== 4 || c.some((x) => !(x >= 0 && x <= 100)) || c[0]! > c[1]! || c[2]! > c[3]!) errs.push(`states[${code}].chart: not “low high low high”`);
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
  return { all, counted: all.filter((f) => f.now).length, us: numberOf(src, 'usshare_2024'), world: numberOf(src, 'iea_15') };
}
/** The one percentage in a quote. */
function numberOf(src: AnswersSource, key: string): number {
  const all = [...src.sources[key]!.quote.matchAll(/(\d+(?:\.\d+)?)\s?(?:%|per ?cent)/g)].map((m) => Number(m[1]));
  if (all.length !== 1) throw new Error(`states: ${key} has ${all.length} percentages, not one`);
  return all[0]!;
}

const n0 = (x: number) => x.toLocaleString('en-US');
/** "about 6.5%", "about 25%", "under 1%": the dots were measured, so never more than one decimal. */
export const about = (mid: number) => (mid < 1 ? 'under 1%' : `about ${mid < 10 ? Number(mid.toFixed(1)) : Math.round(mid)}%`);
const whole = (x: number) => (x < 1 ? 'under 1%' : `${Math.round(x)}%`);
const by30Text = ([a, b]: Range) => (whole(a) === whole(b) ? (b < 1 ? 'under 1%' : `about ${whole(b)}`) : `${whole(a)} to ${whole(b)}`);
const rangeText = ([a, b]: Range) => (a === b ? n0(a) : `${n0(a)} to ${n0(b)}`);

/** The short version, for a screen reader. */
export const stateSays = (f: StateFacts) => (f.mid === undefined ? `${f.name}: EPRI’s chart leaves it out.` : `${f.name}: data centres used ${about(f.mid)} of its electricity in 2024, by EPRI’s estimate, and could use ${by30Text(f.by30!)} by 2030.`);

export function stateHtml(f: StateFacts, d: StatesData): string {
  const bar = (label: string, v: number, text: string, own = false) => `<li${own ? ' class="own"' : ''}><span>${esc(label)}</span><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(0.4, (v / Math.max(d.us, f.mid ?? 0)) * 100).toFixed(1)}" height="4"/></svg><b class="num">${text}</b></li>`;
  const out = [`<h2 id="st-name" tabindex="-1">${esc(f.name)}</h2>`];
  if (f.mid !== undefined) {
    out.push(`<p class="st-big"><b class="num">${about(f.mid)}</b> <span>of its electricity went to data centres in 2024, by EPRI’s estimate</span></p>`,
      f.mid >= 1 ? `<p>EPRI’s own range is ${f.now![0]}% to ${f.now![1]}%. By share, ${esc(f.name)} is number ${f.rank} of the ${d.counted} states on its chart.</p>` : '',
      `<ul class="st-bars" aria-label="In 2024, next to the country and the world">${bar(f.name, f.mid, f.mid < 1 ? '<1%' : `${f.mid < 10 ? Number(f.mid.toFixed(1)) : Math.round(f.mid)}%`, true)}${bar('United States', d.us, `${d.us}%`)}${bar('World', d.world, `${d.world}%`)}</ul>`,
      `<p><b>By 2030:</b> ${by30Text(f.by30!)}, EPRI expects, depending on how much of what is planned gets built.</p>`);
  } else out.push(`<p class="st-none">EPRI’s chart of shares leaves out ${esc(f.name)}.</p>`);
  if (f.other) out.push(`<p><b>Another study says ${f.other[0]}% now,</b> and ${f.other[1]}% by 2030. It is by the University of Virginia, from January 2026, and worked out in another way.</p>`);
  if (f.mw24) out.push(`<p><b>The computers there:</b> ${rangeText(f.mw24)} MW in 2024, by EPRI’s count${f.mw30 ? `, and ${rangeText(f.mw30)} MW by 2030` : ''}. That is what they could draw with every one of them busy, before cooling. It is not what they use.</p>`);
  if (f.pct23 !== undefined) out.push(`<p class="st-low">You may see <b>${f.pct23}%</b> quoted. That is for 2023, from an older EPRI report. It counted in another way and left out crypto mining, so don’t read a rise or a fall between the two.</p>`);
  if (f.answer) out.push(`<p><b>More on Hum:</b> <a href="/q/${f.answer.slug}">${esc(f.answer.q)}</a> ${esc(f.answer.plain)}</p>`);
  out.push(`<p class="st-next">Is one planned near you? <a href="/planned">See what its size means</a>, or <a href="/letter#place=${encodeURIComponent(f.name)}">write to the people who decide</a>.</p>`);
  return out.filter(Boolean).join('\n');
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
  const d = statesData(src), s = src.states!, chart = src.sources[s.chartFrom]!, share = src.sources[s.shareFrom]!;
  const by = [...d.all].sort((a, b) => (b.mid ?? -1) - (a.mid ?? -1) || (b.by30?.[1] ?? -1) - (a.by30?.[1] ?? -1) || a.name.localeCompare(b.name)), names = [...d.all].sort((a, b) => a.name.localeCompare(b.name));
  const top = by[0]!, over = by.filter((f) => (f.mid ?? 0) >= 10), under = by.filter((f) => f.mid !== undefined && f.mid < 1), leap = [...by].filter((f) => f.mid !== undefined && f.mid < 1).sort((a, b) => b.by30![1] - a.by30![1])[0]!;
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], inWords = (n: number) => words[n] ?? String(n);
  const tile = (f: StateFacts) => { const [r, c] = TILES[f.code]!; return `<a class="st-t r${r} c${c} s${f.mid === undefined ? 'x' : stepOf(f.mid)}" href="#row-${f.slug}" data-st="${f.code}" aria-label="${esc(`${f.name}, ${f.mid === undefined ? 'no figure' : about(f.mid)}`)}"><b>${f.code}</b><span>${f.mid === undefined ? '' : f.mid < 1 ? '&lt;1%' : `${f.mid < 10 ? f.mid.toFixed(1) : Math.round(f.mid)}%`}</span></a>`; };
  const key = [`under ${STEPS[0]}%`, ...STEPS.slice(0, -1).map((x, i) => `${x} to ${STEPS[i + 1]}%`), `${STEPS.at(-1)}% or more`];
  return `<article class="answer about states">
<h1>Data centres in your US state</h1>
<p class="lede">In 2024 data centres used ${about(top.mid!)} of ${esc(top.name)}’s electricity, and more than 10% in ${inWords(over.length - 1)} other states. In ${under.length} states it was under 1%. These are estimates by EPRI, a US electricity research institute. Nobody measures it. Find your state.</p>
<p class="st-pick js-only"><label for="st-pick">Your state</label> <select id="st-pick"><option value="">Choose a state</option>${names.map((f) => `<option value="${f.code}">${esc(f.name)}</option>`).join('')}</select></p>
<nav class="st-map" aria-label="The states, as a map of squares">${names.map(tile).join('')}</nav>
<p class="st-key" aria-hidden="true">${key.map((k, i) => `<span><i class="s${i}"></i>${k}</span>`).join('')}<span><i class="sx"></i>no figure</span></p>
<section id="st-card" class="st-card" aria-labelledby="st-name" hidden></section>
<p class="sr-only" id="st-say" role="status"></p>
<h2>Every state, biggest share first</h2>
<div class="st-wrap" tabindex="0" role="region" aria-label="Table of every state"><table class="st-table"><thead><tr><th scope="col">State</th><th scope="col">Share of its electricity, 2024</th><th scope="col">EPRI expects by 2030</th></tr></thead>
<tbody>${by.map((f) => `<tr id="row-${f.slug}"><th scope="row">${f.answer ? `<a href="/q/${f.answer.slug}">${esc(f.name)}</a>` : esc(f.name)}</th><td>${f.mid === undefined ? 'no figure' : about(f.mid)}</td><td>${f.by30 ? by30Text(f.by30) : 'no figure'}</td></tr>`).join('\n')}</tbody></table></div>
<p class="muted">A linked name has an answer on Hum.</p>
<h2>What to keep in mind</h2>
<ul class="plain">
<li><b>Hum read these figures off a chart.</b> EPRI draws the shares and doesn’t print them. Hum measured the dots, to within about 0.2 points, and checked the result against the few figures EPRI gives in words.</li>
<li><b>Crypto mining is counted too.</b> That matters most where there is a lot of it. Other estimates, like the 4.7% for the US, leave it out.</li>
<li><b>2030 is a forecast.</b> It rests on announced projects, and many of those are never built. ${esc(leap.name)} shows how far apart the cases can be: ${about(leap.mid!)} now, and ${by30Text(leap.by30!)} by 2030.</li>
<li><b>A share can be high because a state is small.</b> In 2024 Texas had more computers in data centres than any other state, yet ${esc(by[1]!.name)}’s share is far higher, because Texas uses so much electricity for everything else.</li></ul>
<h2>Where the figures come from</h2>
<p><a href="${esc(chart.url)}" rel="noopener noreferrer">EPRI, Powering Intelligence, 2026 update</a>: Figure 10 for the shares, Table 2 for the computers. <a href="${esc(share.url)}" rel="noopener noreferrer">EPRI’s report of May 2024</a>, Table A1, for the older figure for 2023. The other study is the <a href="${esc(src.sources[s.rows.MN!.newer![0]]!.url)}" rel="noopener noreferrer">University of Virginia’s</a>, for eight states around the Great Lakes. The bars also use <a href="/q/us-share">the US share</a> and <a href="/q/world-share">the world’s</a>. Hum read both EPRI reports on ${esc(new Date(`${chart.retrieved}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }))}.</p>
<p>Somewhere else? <a href="/place">Find your country</a>. Want it measured? <a href="/missing">See who has the numbers</a>.</p>
<script type="application/json" id="st-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
</article>`;
}
