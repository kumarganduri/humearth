// /europe ("Data centres in Europe, country by country"): what each country told the EU's statistics office its data centres
// use, as a share of its electricity, and who gave no figure, a zero, or one that is kept confidential. The rows are `europe`
// in data/sources/answers.source.json, copied from two Eurostat tables by `npm run check:europe -- --write`, and no figure
// is typed here. Pure: no DOM. The browser uses the top half (src/europe.ts).
import { esc } from './bits';
import type { AnswersSource } from './types';

export const EUROPE_PATH = '/europe';
const API = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
export const EURO_TABLES = { use: `${API}isoc_env_ict_nrg?format=JSON&lang=EN`, total: `${API}nrg_cb_e?format=JSON&lang=EN&nrg_bal=FC&siec=E7000&unit=GWH&sinceTimePeriod=2023` } as const;

export interface EuropeRow { name: string; /** GWh by year. */ gwh?: Record<string, number>; /** Years with a figure nobody outside may see. */ secret?: string[]; estimated?: string[]; /** All the electricity final users consumed in the newest year, GWh. */ total?: number }
export interface EuropeSource { useFrom: string; totalFrom: string; year: string; updated: string; totalsUpdated: string; rows: Record<string, EuropeRow> }

/** given: a figure above zero. zero: it reported 0. secret: marked confidential. none: nothing for the newest year. */
export type Kind = 'given' | 'zero' | 'secret' | 'none';
export interface CountryFacts {
  code: string; slug: string; name: string; kind: Kind; pct?: number; rank?: number;
  years: [year: string, gwh: number | null][]; estimated?: string[];
  answer?: { slug: string; q: string; plain: string };
}
export interface EuropeData { all: CountryFacts[]; year: string; given: number; world: number }

/** Where each country sits on the map of squares: [row, column]. */
const TILES: Record<string, [number, number]> = {
  IS: [0, 1], NO: [0, 5], SE: [0, 6], FI: [0, 7], EE: [1, 7], IE: [2, 1], UK: [2, 2], DK: [1, 5], LV: [2, 7], NL: [2, 4], DE: [2, 5], PL: [2, 6], LT: [3, 7], BE: [3, 3], LU: [3, 4], CZ: [3, 5], SK: [3, 6],
  FR: [4, 3], CH: [4, 4], AT: [4, 5], HU: [4, 6], RO: [4, 7], MD: [4, 8], PT: [5, 1], ES: [5, 2], IT: [5, 4], SI: [5, 5], HR: [5, 6], RS: [5, 7], BG: [5, 8], ME: [6, 6], MK: [6, 7], TR: [6, 9], AL: [7, 6], EL: [7, 7], MT: [7, 4], CY: [7, 9],
};
/** In the EU, as the table's codes have it. */
const EU = 'BE BG CZ DK DE EE IE EL ES FR HR IT CY LV LT LU HU MT NL AT PL PT RO SI SK FI SE'.split(' ');
/** The first year countries had to report: in the rule's own words (eu_1mw), and the build checks that it still says so. */
export const FIRST_YEAR = 2024;
export const STEPS = [0.5, 1, 2, 4] as const;
export const stepOf = (pct: number) => STEPS.filter((s) => pct >= s).length;
/** Hum's answers go by other names in two places. */
const ANSWER: Record<string, string> = { UK: 'uk' };
const slugOf = (name: string) => name.toLowerCase().replace(/ /g, '-');

export function countryFacts(src: AnswersSource): CountryFacts[] {
  const e = src.europe!, y = e.year;
  const out = Object.entries(e.rows).map(([code, r]): CountryFacts => {
    const v = r.gwh?.[y], kind: Kind = r.secret?.includes(y) ? 'secret' : v === undefined ? 'none' : v === 0 ? 'zero' : 'given';
    const years = [...new Set([...Object.keys(r.gwh ?? {}), ...(r.secret ?? [])])].sort().map((k): [string, number | null] => [k, r.gwh?.[k] ?? null]);
    const f: CountryFacts = { code, slug: slugOf(r.name), name: r.name, kind, years, ...(r.estimated ? { estimated: r.estimated } : {}) };
    if (kind === 'given' && r.total) f.pct = (v! / r.total) * 100;
    const a = src.answers.find((x) => x.slug === (ANSWER[code] ?? f.slug)); if (a) f.answer = { slug: a.slug, q: a.q, plain: a.plain };
    return f;
  });
  const ranked = out.filter((f) => f.pct !== undefined).sort((a, b) => b.pct! - a.pct!);
  ranked.forEach((f, i) => { f.rank = i + 1; });
  return out;
}

export const europeCites = (src: AnswersSource): Set<string> => new Set(src.europe ? [src.europe.useFrom, src.europe.totalFrom, 'eu_secret', 'eu_68', 'eu_1mw', 'iea_15'] : []);

/** What is wrong with the rows, for the build. */
export function validateEurope(src: AnswersSource): string[] {
  if (!src.europe) return [];
  const errs: string[] = [], e = src.europe;
  for (const k of europeCites(src)) if (!src.sources[k]) errs.push(`europe: no source called ${k}`);
  if (!src.sources.eu_1mw?.quote.includes(`reference year ${FIRST_YEAR}`) || !src.sources.eu_1mw.quote.includes('1 MW or more')) errs.push('europe: the rule no longer says from which year, or from what size');
  for (const code of Object.keys(TILES)) if (!e.rows[code]) errs.push(`europe: ${code} is missing`);
  for (const [code, r] of Object.entries(e.rows)) {
    if (!TILES[code]) errs.push(`europe[${code}]: has no square on the map`);
    const v = r.gwh?.[e.year];
    if (v && !r.total) errs.push(`europe[${code}]: no total to make a share of`);
    if (v && r.total && v / r.total > 0.5) errs.push(`europe[${code}]: over half of the country’s electricity: check the units`);
    for (const s of r.secret ?? []) if (r.gwh?.[s] !== undefined) errs.push(`europe[${code}]: ${s} is both confidential and given`);
  }
  return errs;
}

export function europeData(src: AnswersSource): EuropeData {
  const all = countryFacts(src), world = /(\d+(?:\.\d+)?)\s?(?:%|per ?cent)/.exec(src.sources.iea_15!.quote);
  if (!world) throw new Error('europe: iea_15 has no percentage');
  return { all, year: src.europe!.year, given: all.filter((f) => f.kind === 'given').length, world: Number(world[1]) };
}

export const pctText = (p: number) => (p < 0.1 ? 'under 0.1%' : `${p < 10 ? Number(p.toFixed(1)) : Math.round(p)}%`);
export const useText = (gwh: number) => (gwh >= 1000 ? `${(gwh / 1000).toFixed(gwh >= 10000 ? 0 : 1)} TWh` : `${gwh >= 10 ? Math.round(gwh) : Number(gwh.toFixed(1))} GWh`);
const the = (name: string) => (/^(?:Netherlands|United)/.test(name) ? `the ${name}` : name);
const The = (name: string) => the(name).replace(/^t/, 'T');
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** The first line of a card, and what a screen reader hears. */
export function countrySays(f: CountryFacts, d: EuropeData): string {
  if (f.kind === 'given') return `Data centres used ${pctText(f.pct!)} of ${the(f.name)}’s electricity in ${d.year}, by the figure it gave the EU.`;
  if (f.kind === 'secret') return `${The(f.name)} has a figure for ${d.year}, and it is confidential.`;
  if (f.kind === 'zero') return `${The(f.name)} told the EU its data centres used nothing in ${d.year}.`;
  if (f.code === 'UK' || f.code === 'CH') return `${The(f.name)} isn’t in the EU, and isn’t in this table.`;
  return `${The(f.name)} has no figure in the EU’s table for ${d.year}.`;
}

/** Zeros, then suddenly a lot. */
const jumped = (f: CountryFacts): [zeros: string[], first: [string, number]] | null => {
  const i = f.years.findIndex(([, v]) => v !== null && v > 20); if (i < 1) return null;
  const before = f.years.slice(0, i); return before.every(([, v]) => v === 0) ? [before.map(([y]) => y), f.years[i] as [string, number]] : null;
};

export function countryHtml(f: CountryFacts, d: EuropeData): string {
  const ie = d.all.find((x) => x.rank === 1)!, top = Math.max(ie.pct!, d.world);
  const bar = (label: string, v: number, own = false) => `<li${own ? ' class="own"' : ''}><span>${esc(label)}</span><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true"><rect width="${Math.max(0.4, (v / top) * 100).toFixed(1)}" height="4"/></svg><b class="num">${pctText(v).replace('under ', '<')}</b></li>`;
  const out = [`<h2 id="eu-name" tabindex="-1">${esc(f.name)}</h2>`];
  if (f.kind === 'given') {
    const now = f.years.find(([y]) => y === d.year)![1]!;
    out.push(`<p class="st-big"><b class="num">${pctText(f.pct!)}</b> <span>of its electricity went to data centres in ${d.year}, by the figure it gave the EU</span></p>`,
      `<p>That is ${useText(now)}${f.estimated?.includes(d.year) ? ', marked as an estimate' : ''}, number ${f.rank} by share of the ${d.given} countries that gave one.</p>`,
      `<ul class="st-bars" aria-label="Next to the highest and the world">${bar(f.name, f.pct!, true)}${f.rank === 1 ? '' : bar(`${ie.name}, the highest`, ie.pct!)}${bar('World', d.world)}</ul>`);
  } else out.push(`<p class="st-none">${esc(countrySays(f, d))}</p>`);
  if (f.kind === 'secret') out.push('<p>An office may hide a figure when it could tell you about one company. So somebody has counted, and the public can’t see it.</p>');
  if (f.kind === 'zero') out.push('<p>Only sites of 1 MW or more have to be counted. So a zero doesn’t mean there are no data centres.</p>');
  const told = f.years.filter(([, v]) => v !== null), j = jumped(f);
  if (f.kind === 'none' && EU.includes(f.code)) out.push(`<p>EU countries had to report from ${FIRST_YEAR}. The table doesn’t say why this one is missing.</p>`);
  if (told.length > 1 && told.some(([, v]) => v! > 0)) out.push(`<p><b>Year by year:</b> ${f.years.map(([y, v]) => `${y}: ${v === null ? 'confidential' : v === 0 ? 'zero' : useText(v)}`).join('; ')}.</p>`);
  if (j) out.push(`<p class="st-low">The zero${j[0].length > 1 ? 's' : ''} before ${j[1][0]} say little. Countries only had to report from ${FIRST_YEAR}, so the jump is most likely in the counting.</p>`);
  if (f.answer) out.push(`<p><b>More on Hum:</b> <a href="/q/${f.answer.slug}">${esc(f.answer.q)}</a> ${esc(f.answer.plain)}</p>`);
  out.push(`<p class="st-next">Is one planned near you? <a href="/planned">See what its size means</a>, or <a href="/letter#place=${encodeURIComponent(f.name)}">write to the people who decide</a>.</p>`);
  return out.join('\n');
}

const CODES: Record<string, string> = { gr: 'EL', gb: 'UK' };
/** The country somebody means: "italy", "IT", "data centres in Poland". Null when none is named. */
export function pickCountry(text: string, all: CountryFacts[]): CountryFacts | null {
  const t = text.trim(); if (!t) return null;
  if (/^[a-z]{2}$/i.test(t)) { const c = CODES[t.toLowerCase()] ?? t.toUpperCase(), f = all.find((x) => x.code === c); if (f) return f; }
  const fold = (s: string) => ` ${s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim()} `;
  const words = fold(t).replace(/ great britain | britain | england | scotland | wales /, ' united kingdom ').replace(' turkiye ', ' turkey ').replace(' czech republic ', ' czechia ').replace(' northern ireland ', ' united kingdom ');
  return [...all].sort((a, b) => b.name.length - a.name.length).find((f) => words.includes(fold(f.name))) ?? null;
}

/* ---------- the page, built ahead of time ---------- */

export function europeSums(src: AnswersSource): { told: number; n: number; eu: number; missing: number } {
  const e = src.europe!, v = EU.flatMap((c) => e.rows[c]!.gwh?.[e.year] ?? []), told = v.reduce((a, b) => a + b, 0) / 1000;
  const eu = Number(/consumed (\d+) TWh/.exec(src.sources.eu_68!.quote)![1]);
  return { told, n: v.length, eu, missing: (1 - told / eu) * 100 };
}

export function europeBody(src: AnswersSource): string {
  const d = europeData(src), e = src.europe!, use = src.sources[e.useFrom]!, total = src.sources[e.totalFrom]!, sum = europeSums(src);
  const by = [...d.all].sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || a.name.localeCompare(b.name)), names = [...d.all].sort((a, b) => a.name.localeCompare(b.name)), of = (k: Kind) => names.filter((f) => f.kind === k);
  const jumps = names.flatMap((f) => { const j = jumped(f); return j ? [{ f, j }] : []; }).sort((a, b) => b.j[1][1] - a.j[1][1]), big = jumps[0];
  const WORD: Record<Exclude<Kind, 'given'>, string> = { secret: 'secret', zero: '0', none: '' }, SAID: Record<Exclude<Kind, 'given'>, string> = { secret: 'confidential', zero: 'reported zero', none: 'no figure' };
  const say = (f: CountryFacts) => (f.kind === 'given' ? pctText(f.pct!) : SAID[f.kind]);
  const tile = (f: CountryFacts) => { const [r, c] = TILES[f.code]!; return `<a class="st-t r${r} c${c} ${f.kind === 'given' ? `s${stepOf(f.pct!)}` : f.kind === 'secret' ? 'sx eu-secret' : 'sx'}" href="#row-${f.slug}" data-eu="${f.code}" aria-label="${esc(`${f.name}, ${say(f)}`)}"><b>${f.code === 'EL' ? 'GR' : f.code}</b><span>${f.kind === 'given' ? pctText(f.pct!).replace('under ', '&lt;') : WORD[f.kind]}</span></a>`; };
  const key = [`under ${STEPS[0]}%`, ...STEPS.slice(0, -1).map((x, i) => `${x} to ${STEPS[i + 1]}%`), `${STEPS.at(-1)}% or more`];
  const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `<article class="answer about states europe">
<h1>Data centres in Europe, country by country</h1>
<p class="lede">Countries tell the EU’s statistics office how much electricity their data centres use. In ${d.year}, ${esc(by[0]!.name)}’s used ${pctText(by[0]!.pct!)} of the country’s electricity, more than ${Math.floor(by[0]!.pct! / by[1]!.pct!)} times the share of any other that answered. But the figures for ${list(of('secret').map((f) => esc(f.name)))} are confidential, and ${of('none').length} places have none.</p>
<p class="st-pick js-only"><label for="eu-pick">Your country</label> <select id="eu-pick"><option value="">Choose a country</option>${names.map((f) => `<option value="${f.code}">${esc(f.name)}</option>`).join('')}</select></p>
<nav class="st-map" aria-label="The countries, as a map of squares">${names.map(tile).join('')}</nav>
<p class="st-key" aria-hidden="true">${key.map((k, i) => `<span><i class="s${i}"></i>${k}</span>`).join('')}<span><i class="sx eu-secret"></i>confidential</span><span><i class="sx"></i>zero, or no figure</span></p>
<section id="eu-card" class="st-card" aria-labelledby="eu-name" hidden></section>
<p class="sr-only" id="eu-say" role="status"></p>
<h2>The countries’ figures come to less than the EU’s own</h2>
<p>Add up what ${sum.n} EU countries gave for ${d.year}, and you get about ${Math.round(sum.told)} TWh. The European Commission says data centres in the whole EU used ${sum.eu} TWh that year. Part of the gap is easy to explain: the other ${EU.length - sum.n} EU countries have no public figure, and sites under 1 MW don’t have to be counted. The two are also worked out in different ways, so nobody can say how much is really missing.</p>
${big ? `<p><b>Zeros from before ${FIRST_YEAR} say little.</b> ${esc(The(big.f.name))} reported zero up to ${big.j[0].at(-1)}, and then ${useText(big.j[1][1])} for ${big.j[1][0]}. ${jumps.length > 1 ? `${list(jumps.slice(1, 4).map((x) => esc(x.f.name)))} jumped in the same way. ` : ''}That was the first year countries had to report, so the jump is most likely in the counting.</p>` : ''}
<h2>Every country, biggest share first</h2>
<div class="st-wrap" tabindex="0" role="region" aria-label="Table of every country"><table class="st-table"><thead><tr><th scope="col">Country</th><th scope="col">Share of its electricity, ${d.year}</th><th scope="col">Data centres’ electricity</th></tr></thead>
<tbody>${by.map((f) => `<tr id="row-${f.slug}"><th scope="row">${f.answer ? `<a href="/q/${f.answer.slug}">${esc(f.name)}</a>` : esc(f.name)}</th><td>${say(f)}</td><td>${f.kind === 'given' ? useText(f.years.find(([y]) => y === d.year)![1]!) : '–'}</td></tr>`).join('\n')}</tbody></table></div>
<p class="muted">A linked name has an answer on Hum.</p>
<h2>What to keep in mind</h2>
<ul class="plain">
<li><b>These are the countries’ own figures,</b> and only for sites of 1 MW or more. Countries had to report from ${FIRST_YEAR}. The table doesn’t say who read meters and who estimated.</li>
<li><b>Other estimates can be far higher.</b> They may count smaller sites, or a later year. Where Hum has an answer, it gives both.</li>
<li><b>“Confidential” follows a rule.</b> Statistics offices must hide a figure that could tell you about one company. The public still can’t know it.</li>
<li><b>The share is Hum’s arithmetic:</b> the data centres’ electricity, divided by all that the country’s final users consumed. Both get revised, so another table of the same figures can differ by a tenth of a point.</li></ul>
<h2>Where the figures come from</h2>
<p><a href="https://ec.europa.eu/eurostat/databrowser/view/isoc_env_ict_nrg/default/table?lang=en" rel="noopener noreferrer">Eurostat, electricity used by data centres</a>, updated on ${day(e.updated)}, and <a href="https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_e/default/table?lang=en" rel="noopener noreferrer">Eurostat, electricity consumption</a>, updated on ${day(e.totalsUpdated)}. Hum copied both on ${day(use.retrieved > total.retrieved ? use.retrieved : total.retrieved)}. The EU’s total is from <a href="${esc(src.sources.eu_68!.url)}" rel="noopener noreferrer">a Commission document of 2026</a>, the rule on who must report is in <a href="${esc(src.sources.eu_1mw!.url)}" rel="noopener noreferrer">EU Regulation 2024/264</a>, and the one on confidential figures is <a href="${esc(src.sources.eu_secret!.url)}" rel="noopener noreferrer">Eurostat’s</a>.</p>
<p>In the US? <a href="/states">Find your state</a>. Anywhere else, <a href="/place">find your place</a>. Want a figure made public? <a href="/missing">See how to ask</a>.</p>
<script type="application/json" id="eu-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
</article>`;
}
