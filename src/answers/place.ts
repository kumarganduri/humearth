// /place ("Your place") and /place/{slug}: everything Hum has on one country, state or county, on one page.
// Pure string rendering at build time. The list of places is in places.ts; src/place.ts wakes the filter on the index.
//
//   the opening answer's plain line ──► its share next to the world's ──► what else is about the place
//   ──► what you can do ──► what nobody has published, and what Hum hasn't checked
//
// Every figure comes from an answer (its own sentences), countries.source.json, grids.source.json, `homes`, or the
// converter's sums. Where Hum has little, the page says so and stops.

import type { CountriesFile } from '../footprint/series-types';
import type { GridsFile } from '../footprint/types';
import { placeCard } from './cards';
import { amountText, convertHash, lines, toWh } from './convert';
import { hasLocalFacts, LETTER_PATH, letterData, letterHash } from './letter';
import { pageCard } from './cards';
import { pageShell, REPO } from './pages';
import { PLANNED_PATH, START_SIZE } from './planned';
import { aboutOf, answersOf, ASKED, askMissing, labelOf, nextToWorld, PLACE_PATH, placeBySlug, PJM_STATES, PLACES, placeUrl, REGIONS, shareOf, worldShare, type Asked, type Place, type PlaceData, type Row, withThe } from './places';
import { searchHash, type LocalHome } from './pure';
import { answerUrl, dateWords, esc, fitSentences, sentencesOf, UNITS_NOTE } from './render';
import type { Answer, AnswerSource, AnswersSource } from './types';

export interface PlaceFiles { countries: Pick<CountriesFile, 'countries' | 'year' | 'dataset'>; grids: Pick<GridsFile, 'grids'> }

const get = (slug: string, src: AnswersSource): Answer => { const a = src.answers.find((x) => x.slug === slug); if (!a) throw new Error(`/place: no answer "${slug}"`); return a; };
/** "Central Statistics Office" from "Central Statistics Office (Ireland), Data Centres Metered …" */
const shortName = (s: AnswerSource) => s.publisher.split(/[,(]/)[0]!.trim() + (/^Eurostat.* in a table by Statistics Netherlands/.test(s.publisher) ? ', in a table by Statistics Netherlands' : '');
const out = (s: Pick<AnswerSource, 'url'>, text: string) => `<a href="${esc(s.url)}" rel="noopener noreferrer">${esc(text)}</a>`;
const checked = (s: AnswerSource) => `${out(s, shortName(s))}, checked ${dateWords(s.retrieved)}`;

/** An answer's own sentences, by how they begin. The build stops when one is gone. */
export function say(a: Answer, starts: string[]): string {
  const all = [a.plain, a.answer, a.world, a.why ?? '', ...a.dontknow].flatMap(sentencesOf);
  return starts.map((s) => {
    const hit = all.find((x) => x.startsWith(s));
    if (!hit) throw new Error(`/place: "${a.slug}" no longer has a sentence that begins "${s}"`);
    return hit;
  }).join(' ');
}

/** Where the headline figure comes from: one of the opening answer's own sources. */
export function sourceOf(p: Place, src: AnswersSource): AnswerSource {
  const { cites, lead } = get(p.main, src), k = p.source ?? lead[0]!;
  if (!cites.includes(k)) throw new Error(`/place/${p.slug}: "${p.main}" doesn’t cite "${k}"`);
  return src.sources[k]!;
}

/* ---------- next to the world ---------- */

/** Two bars, each a share of a whole bar: all the electricity used there. */
function shareFigure(p: Place, src: AnswersSource): string {
  const s = shareOf(p, src);
  if (!s) return '';
  const w = worldShare(src), from = sourceOf(p, src), iea = src.sources.iea_15!;
  const row = (name: string, x: { pct: number; text: string; year: string }) =>
    `<li><span class="pc-row"><span>${esc(name)}, ${esc(x.year)}</span><b class="num">${esc(x.text)}</b></span><svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="pc-all" width="100" height="4"/><rect class="pc-dc" width="${x.pct}" height="4"/></svg></li>`;
  return `<figure class="fig pc-fig"><figcaption class="fig-t">Data centres’ share of all electricity</figcaption>
<ul>${row(p.of ? `${p.name} (${p.of})` : p.name, s)}${row('The world', w)}</ul>
<p class="fig-note">A whole bar is all the electricity used. The two are counted in different ways, so read them as a rough comparison. Sources: ${out(from, shortName(from))}; the world, ${out(iea, shortName(iea))}.</p></figure>`;
}

function worldHtml(p: Place, src: AnswersSource, f: PlaceFiles): string {
  const a = get(p.main, src), c = f.countries.countries.find((x) => x.name === p.country), all = src.ladder.find((r) => r.key === 'all')!;
  const own = p.share || p.lead === 'Electricity' || p.slug === 'africa' ? `<p>${esc(a.world)}</p>`
    : `<p>Hum has no figure for data centres’ share of the electricity ${esc(p.where)}. Worldwide: ${esc(get('world-share', src).plain.replace(/^./, (x) => x.toLowerCase()))}</p>`;
  const total = c ? `<p>${esc(nextToWorld({ name: c.name, twh: c.demandTWh }, all.wh / 1e12, f.countries.year))} <span class="muted">Sources: ${esc(withThe(c.name))}, <a href="${esc(f.countries.dataset.page)}" rel="noopener noreferrer">Ember</a>; data centres, ${out(src.sources[all.source]!, shortName(src.sources[all.source]!))}.</span></p>` : '';
  return `<section aria-labelledby="w-h"><h2 id="w-h">Next to the rest of the world</h2>${shareFigure(p, src)}${own}${total}</section>`;
}

/* ---------- what else is about it ---------- */

function gridText(key: string, name: string, f: PlaceFiles): { text: string; from: string } {
  const g = f.grids.grids.find((x) => x.key === key)!, w = f.grids.grids.find((x) => x.key === 'world')!;
  if (!g || g.year !== w.year) throw new Error(`/place: no grid "${key}" for the world's year`);
  return { text: `Making 1 kWh of electricity ${name} gave off about ${g.gCO2PerKWh} grams of CO₂ in ${g.year}. The world average was ${w.gCO2PerKWh} grams.`, from: `Source: <a href="${esc(g.sources[0]!.url)}" rel="noopener noreferrer">${esc(g.sources[0]!.label.split(/[,:]/)[0]!)}</a>` };
}

function rowHtml(p: Place, [about, from, ...starts]: Row, src: AnswersSource, f: PlaceFiles): string {
  const a = get(from, src), grid = aboutOf(about) === 'clean' && p.grid ? gridText(p.grid, p.where, f) : null;
  const link = `<a href="${answerUrl(a.slug)}">${a.slug === p.main ? 'The full answer and its sources' : esc(a.q)}</a>`;
  // A whole answer: its question, then its plain line. A part of one: what it is about, its sentences, and where they are from.
  if (!starts.length && !grid) return `<div><dt><a href="${answerUrl(a.slug)}">${esc(a.q)}</a></dt><dd><p>${esc(a.plain)}</p></dd></div>`;
  const text = [grid?.text, starts.length ? say(a, starts) : ''].filter(Boolean).join(' ');
  return `<div><dt>${esc(labelOf(about))}</dt><dd><p>${esc(text)}</p><p class="see">${[grid?.from, starts.length ? link : ''].filter(Boolean).join(' · ')}</p></dd></div>`;
}

/** A typical home there, and one data centre in such homes: the converter's own sum. */
function homeRow(p: Place, src: AnswersSource): string {
  const h = (src.homes ?? []).find((x) => x.country === p.country), us = src.ladder.find((r) => r.key === 'homeyear')!;
  if (!h && p.slug !== 'united-states') return '';
  const s = src.sources[h ? h.source : us.source]!;
  const home: LocalHome | null = h ? { langs: h.langs, label: h.label, kwh: h.kwh, year: h.year, by: shortName(s) } : null;
  const n = lines(toWh(START_SIZE), src.ladder, home).find((l) => l.key === 'home')!;
  const label = h ? h.label.replace(/^./, (c) => c.toUpperCase()) : 'A US home';
  return `<div><dt>A home there</dt><dd><p>${esc(`${label} uses about ${(h ? h.kwh : us.wh / 1000).toLocaleString('en-US')} kWh of electricity a year${h ? ` (${h.year})` : ''}. A ${amountText(START_SIZE)} data centre, at full power all year, would use as much as about ${n.big} ${n.rest.replace(/ for a year$/, '')}. Real use is lower.`)}</p><p class="see">Source: ${out(s, shortName(s))} · <a href="${PLANNED_PATH}${convertHash(START_SIZE)}">Hum’s sum, for any size</a></p></dd></div>`;
}

/* ---------- gaps ---------- */

const NOT_PUBLISHED = /\b(?:nobody|no (?:city|agency|water agency|data centre|official body|agreed|official|published|detailed|measured)|(?:isn|aren)’t published|not disclose\w*|hasn’t (?:found|sourced)|has not found|found no|could ?n[o’]t find|haven’t|have published no|no count|doesn’t show|capacity, not yearly|gives no electricity figure|not from meters|non-disclosure)\b/i;
export const GAPS_SHOWN = 6;

/** What nobody has published about the place, or Hum couldn't find: lines from its answers' "What nobody knows yet". */
export function gapsOf(p: Place, src: AnswersSource): string[] {
  const own = p.gapsOnly ? [] : answersOf(p).flatMap((s) => get(s, src).dontknow.filter((d) => NOT_PUBLISHED.test(d)));
  return [...new Set([...(p.gaps ?? []).map(([from, start]) => { const d = get(from, src).dontknow.find((x) => x.startsWith(start)); if (!d) throw new Error(`/place/${p.slug}: "${from}" no longer says "${start}"`); return d; }), ...own])];
}

/** Which of the usual questions Hum has nothing on here: no answer, and no note that it looked. */
export function notChecked(p: Place, src: AnswersSource): Asked[] {
  const has = new Set<string>([...p.rows.map((r) => aboutOf(r[0])), ...(p.grid ? ['clean'] : []), ...(p.lead === 'Bills' ? ['bills'] : []), ...(p.lead === 'Water' ? ['water'] : [])]);
  const looked: Partial<Record<Asked, RegExp>> = { water: /\bhow much (?:city )?water\b|\bwater use\b|\bfor the water\b/i, bills: /\bbills?\b/i, noise: /\bnoise\b/i };
  const gaps = gapsOf(p, src).join(' ');
  return (Object.keys(ASKED) as Asked[]).filter((k) => !has.has(k) && !looked[k]?.test(gaps));
}

const small = (s: string) => s.replace(/^./, (c) => c.toLowerCase());
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${xs.length > 2 ? ',' : ''} and ${xs.at(-1)}`);

function gapsHtml(p: Place, src: AnswersSource): string {
  const gaps = gapsOf(p, src), missing = notChecked(p, src), n = new Set([p.main, ...p.rows.map((r) => r[1])]).size;
  return `<section aria-labelledby="g-h"><h2 id="g-h">What is missing</h2>
${gaps.length ? `<h3>Nobody has published it, or Hum couldn’t find it</h3><ul class="plain pc-gaps">${gaps.slice(0, GAPS_SHOWN).map((g) => `<li>${esc(g)}</li>`).join('')}</ul>${gaps.length > GAPS_SHOWN ? `<p class="muted">There is more on this under “What nobody knows yet” on the <a href="${answerUrl(p.main)}">full answer’s page</a>.</p>` : ''}` : ''}
${missing.length ? '<h3>Hum hasn’t checked it yet</h3>\n' : ''}<p>${missing.length ? `Hum has nothing on these ${esc(p.where)}: ${esc(list(missing.map((k) => small(ASKED[k]))))}. ` : ''}${n === 1 ? 'This page draws on one of Hum’s answers.' : `This page draws on ${n} of Hum’s answers.`}</p></section>`;
}

/* ---------- something to do ---------- */

function doHtml(p: Place, src: AnswersSource): string {
  const local = !!p.letter && hasLocalFacts(p.letter, letterData(src));
  return `<section aria-labelledby="d-h"><h2 id="d-h">What you can do here</h2><ul class="rows pc-do">
<li><a href="${LETTER_PATH}${p.letter ? letterHash(p.letter) : ''}"><span>Write to the people who decide</span><span class="sub">${local ? `A short, polite letter with questions and facts about ${esc(p.letter!)}. You change it and send it yourself.` : 'A short, polite letter with questions and sourced facts. You add your place, and send it yourself.'}</span></a></li>
<li><a href="${PLANNED_PATH}"><span>Is a data centre planned near you?</span><span class="sub">Type its size and get one sheet to print, with questions for the meeting.</span></a></li>
<li><a href="/${esc(searchHash(askMissing(p.name)))}"><span>Tell Hum what’s missing</span><span class="sub">Opens the question box on the front page. Nothing is sent until you press the button.</span></a></li></ul>
<p class="muted">You can also <a href="${REPO}/issues/new" rel="noopener noreferrer">tell Hum on GitHub</a>.</p></section>`;
}

/* ---------- the pages ---------- */

/** Where a place inside the US sits on the map of states (/states). */
function onMap(p: Place, src: AnswersSource): string {
  if (src.europe && p.region === 'Europe') { const c = Object.values(src.europe.rows).find((r) => r.name === (p.country ?? p.name)); return `\n<p><a href="/europe${c ? `#${c.name.toLowerCase().replace(/ /g, '-')}` : ''}">Next to the rest of Europe, on a map</a></p>`; }
  if (!src.states || (p.region !== 'Inside the United States' && p.slug !== 'united-states')) return '';
  const inState: Record<string, string> = { phoenix: 'arizona', 'loudoun-county': 'virginia', memphis: 'tennessee' }, state = inState[p.slug] ?? p.slug, one = Object.values(src.states.rows).some((r) => r.name.toLowerCase().replace(/ /g, '-') === state);
  return `\n<p><a href="/states${one ? `#${state}` : ''}">${one ? 'The state next to all the others, on a map' : 'Every US state’s share, on a map'}</a></p>`;
}

export function placeBody(p: Place, src: AnswersSource, f: PlaceFiles, spanish: ReadonlySet<string> = new Set()): string {
  const a = get(p.main, src), first = sourceOf(p, src);
  const pjm = p.slug === 'pjm' ? `<p>These states share one power grid, run by a company called PJM. ${esc(pjmLine(src))} ${list(PLACES.filter((x) => PJM_STATES.includes(x.name)).map((x) => `<a href="${placeUrl(x.slug)}">${esc(x.name)}</a>`))} have pages of their own.</p>` : '';
  return `<article class="answer place" aria-labelledby="pc-h">
<p class="crumb"><a href="${PLACE_PATH}">All places</a>${spanish.has(p.main) ? ` <a class="other-lang" href="/es/q/${p.main}" hreflang="es" lang="es">Léelo en español</a>` : ''}</p>
<h1 id="pc-h">Data centres ${esc(p.where)}</h1>
<p class="short"><span class="k">${esc(a.q)}</span>${esc(a.plain)}</p>
<p class="src">Main source: ${checked(first)}. <a href="${answerUrl(a.slug)}">The full answer, with ${a.cites.length === 1 ? 'its source' : `all ${a.cites.length} sources`}</a></p>
${pjm}${onMap(p, src)}
${worldHtml(p, src, f)}
<section aria-labelledby="m-h"><h2 id="m-h">More about this place</h2><dl class="gloss">
${p.rows.map((r) => rowHtml(p, r, src, f)).join('\n')}
${homeRow(p, src)}
</dl>${UNITS_NOTE}<p class="units-note">MW and GW say how much electricity something can draw at one moment. <a href="/glossary">More words explained</a></p></section>
${doHtml(p, src)}
${gapsHtml(p, src)}
${p.see ? `<section aria-labelledby="s-h"><h2 id="s-h">Nearby pages</h2><p class="jump">${p.see.map((s) => `<a href="${placeUrl(s)}">${esc(placeBySlug(s).name)}</a>`).join('')}</p></section>` : ''}
<p class="muted">Hum is neither for nor against data centres.</p>
</article>`;
}

/** The states, as PJM itself lists them. */
export function pjmLine(src: AnswersSource): string {
  const m = /in (all or parts of .+)$/.exec(src.sources.bd_pjm_states!.quote);
  if (!m) throw new Error('/place/pjm: the quote no longer lists the states');
  return `It covers ${m[1]}.`;
}

/** What /place's script needs. */
export function placeData(src: AnswersSource, f: PlaceFiles): PlaceData {
  const covered = new Set(PLACES.map((p) => p.country));
  return {
    places: PLACES.map((p) => ({ slug: p.slug, names: p.names.includes(p.name) ? p.names : [p.name, ...p.names], near: p.near ?? [], langs: (p.regions ?? []).map((r) => `x-${r}`) })),
    countries: f.countries.countries.filter((c) => !covered.has(c.name)).map((c) => ({ name: c.name, twh: c.demandTWh })),
    europe: Object.values(src.europe?.rows ?? {}).map((r) => r.name),
    year: f.countries.year, world: src.ladder.find((r) => r.key === 'all')!.wh / 1e12,
  };
}

export function placesBody(src: AnswersSource, f: PlaceFiles): string {
  const all = src.sources[src.ladder.find((r) => r.key === 'all')!.source]!;
  const row = (p: Place) => `<li data-place="${p.slug}"><a href="${placeUrl(p.slug)}"><span>${esc(p.name)}</span><span class="sub">${p.lead ? `${esc(p.lead)}: ${esc(small(get(p.main, src).result))}` : esc(get(p.main, src).result)}</span></a></li>`;
  return `<section class="topic places"><h1>Your place</h1>
<p class="lede">Pick a country, a US state or a county. You get everything Hum knows about data centres there on one page, and what you can do.</p>
<p><a class="all-topic" href="${answerUrl('biggest-share')}">Which country’s data centres use the biggest share of its electricity?</a></p>
<p><a class="all-topic" href="/states">Every US state’s share, on a map</a></p>
<p><a class="all-topic" href="/europe">Europe, country by country, on a map</a></p>
<div class="js-only pf" role="search"><label for="pf">Find your place</label><input id="pf" type="search" maxlength="60" autocomplete="off" placeholder="e.g. India, Ohio, Dublin" aria-controls="pf-list"></div>
<div class="js-only pf-own" id="pf-own"><p class="muted">Type a place, or choose one below. What you type stays on this page.</p></div>
<p class="sr-only" id="pf-say" role="status"></p>
<div class="pf-note" id="pf-note" hidden></div>
<p class="muted" id="pf-key">Unless a line says otherwise, its figure is data centres’ share of the electricity there.</p>
<div id="pf-list" class="pf-list">${REGIONS.map((r) => `<div data-region><h2>${esc(r)}</h2><ul class="rows">${PLACES.filter((p) => p.region === r).map(row).join('')}</ul></div>`).join('\n')}</div>
<h2>Your place isn’t here?</h2>
<p>Hum has answers about ${PLACES.length} places so far. That is where someone has published a figure, or where Hum looked and found none. <a href="/">Ask on the front page</a>, or <a href="${REPO}/issues/new" rel="noopener noreferrer">tell Hum on GitHub</a>.</p>
<p class="src">Countries’ electricity, in the filter: <a href="${esc(f.countries.dataset.page)}" rel="noopener noreferrer">Ember</a>, ${f.countries.year}. The world’s data centres: ${out(all, shortName(all))}.</p>
<script type="application/json" id="place-data">${JSON.stringify(placeData(src, f)).replace(/</g, '\\u003c')}</script></section>`;
}

/** Every page, by file name. */
export function placePages(src: AnswersSource, f: PlaceFiles, spanish: ReadonlySet<string> = new Set()): Record<string, string> {
  const pages: Record<string, string> = {
    'place.html': pageShell({
      title: 'Data centres in your country or state · Hum', description: 'Pick a country, a US state or a county, and see what is known about data centres there on one page: electricity, bills, water, and what nobody has published.',
      path: PLACE_PATH, ...pageCard('place', src), body: placesBody(src, f), nav: '/topics', script: '/src/place.ts',
    }),
  };
  for (const p of PLACES) {
    pages[`place/${p.slug}.html`] = pageShell({
      title: `Data centres ${p.where}: what is known · Hum`, description: fitSentences(`Data centres ${p.where}, on one page.`, sentencesOf(get(p.main, src).plain)),
      path: placeUrl(p.slug), ...placeCard(p, src), body: placeBody(p, src, f, spanish), nav: '/topics', script: '/src/place.ts',
    });
  }
  return pages;
}
