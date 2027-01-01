// /planned ("A data centre is planned near you"): one sheet for a site of a given size, to read, quote or print.
// Pure (no DOM): the build prebuilds it for START_SIZE and src/planned.ts redraws the parts that follow the number.
//
//   size (MW or GW) ──► the converter's own sums (src/answers/convert.ts) ──► homes, and a share of all data centres
//   what is known   ──► the `plain` line of answers Hum already has, so nothing is said here that isn't sourced there
//
// The size alone says nothing about water, jobs or noise, and the page says so: those parts don't follow the number.

import { amountFromHash, amountText, an, convertCardHtml, convertHash, energyText, lines, POWER_NOTE, readAmount, toWh, type Amount, type Unit } from './convert';
import type { LocalHome } from './pure';
import { answerUrl, esc, homesData, SITE } from './bits';
import type { Answer, AnswerSource, AnswersSource, Rung } from './types';

export const PLANNED_PATH = '/planned';
/** What the page shows before anyone types, and with scripts off. */
export const START_SIZE: Amount = { n: 300, u: 'MW' };
/** Round sizes for the buttons. They claim nothing about any site. */
export const SIZE_EXAMPLES: Amount[] = [{ n: 100, u: 'MW' }, START_SIZE, { n: 1, u: 'GW' }];
export const SIZE_UNITS: Unit[] = ['MW', 'GW'];

/** What neighbours ask, each from an answer Hum already has. */
export const KNOWN = ['jobs', 'drinking-water', 'data-centre-noise', 'bills', 'home-values', 'backup-generators', 'air-pollution', 'new-gas-plants'];
/** Places with an answer of their own, under a name short enough for a row of links. */
export const PLACES: [slug: string, name: string][] = [
  ['loudoun', 'Loudoun County'], ['virginia', 'Virginia'], ['texas', 'Texas'], ['oregon', 'Oregon'], ['georgia-bills', 'Georgia: bills'], ['phoenix-water', 'Phoenix: water'],
  ['queretaro', 'Querétaro'], ['ireland', 'Ireland'], ['ireland-bills', 'Ireland: bills'], ['uk', 'Great Britain'], ['uk-bills', 'Great Britain: bills'],
  ['germany', 'Germany'], ['spain', 'Spain'], ['canada', 'Canada'], ['india', 'India'], ['singapore', 'Singapore'], ['australia', 'Australia'], ['brazil', 'Brazil'], ['africa', 'Africa'], ['uae', 'The Gulf'],
];

/** Questions, not claims: they hold no figures. */
export const QUESTIONS = [
  'How much electricity do you expect to use in a year, not only at full power?',
  'Where will that electricity come from? Does it need a new power plant, and where?',
  'Who pays for new power lines and substations? Who pays if the project shrinks or leaves?',
  'Where will the cooling water come from? How much will you take on the hottest day?',
  'What is the noise limit at night, at the nearest home? Who checks it?',
  'How often will the backup generators be tested, and at what time of day? What fuel do they burn?',
  'How many permanent jobs will there be, and how much local tax will you pay? Is that in writing?',
  'Will you publish your electricity and water use every year, so people can check?',
];

/** A typed size, or null. Takes "300 MW" pasted whole, and "1,5" as people write one and a half in much of Europe. */
export function readSize(raw: unknown, unit: unknown): Amount | null {
  const m = /^(?:an?\s)?([\d.,\s]+?)[\s-]*(mw|gw|kw|megawatts?|gigawatts?|kilowatts?)?(?:\s+(?:ai\s+)?(?:data[ -]?cent(?:re|er)|campus|site|facility|project))?$/i.exec(digits(raw));
  if (!m) return null;
  const k = /^k/i.test(m[2] ?? ''), u = (m[2] && !k ? `${m[2][0]!.toUpperCase()}W` : k ? 'MW' : unit) as Unit;
  if (!SIZE_UNITS.includes(u)) return null;
  const a = readAmount(m[1], u); return a && k ? readAmount(a.n / 1000, 'MW') : a;
}
/** Arabic, Persian, Hindi and full-width digits as 0 to 9. */
const digits = (raw: unknown) => String(raw ?? '').normalize('NFKC').replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]/g, (c) => String((c.charCodeAt(0) - (c < '\u0670' ? 0x660 : c < '\u0900' ? 0x6f0 : 0x966)))).trim();
/** Why what was typed isn't a size, when it is nearly one. */
function sizeSlip(typed: string): string {
  const t = digits(typed);
  if (/\d\s*(?:-|–|to|or)\s*\d/i.test(t)) return 'That is a range. Type one number, such as the bigger one.';
  if (/\d\s*[kmgt]?wh\b/i.test(t)) return 'That is an amount of electricity, not a size. A size is in MW or GW, without the h.';
  if (/\d\s*[mg]va\b/i.test(t)) return 'MVA is the size of the grid connection. It is close to MW: type the number and choose MW for a rough sheet.';
  return 'Type a number above zero, such as 300.';
}
/** "1.200" is twelve hundred in much of Europe, and one and a fifth here: say how it was read. */
const dotNote = (typed: string) => { const m = /^(\d{1,3})\.(\d{3})(?!\d)/.exec(digits(typed)); return m ? `<p class="say">Hum read that as ${Number(`${m[1]}.${m[2]}`)}. If you meant ${Number(m[1]).toLocaleString('en-US')},${m[2]}, type it without the dot.</p>` : ''; };

/** The size a shared link carries, or null when it carries none this page can use. */
export function sizeFromHash(hash: string): Amount | null {
  const a = amountFromHash(hash);
  return a && SIZE_UNITS.includes(a.u) ? a : null;
}

const rungOf = (rungs: Rung[], key: string) => rungs.find((r) => r.key === key)!;
const homeLine = (a: Amount, rungs: Rung[], home?: LocalHome | null) => lines(toWh(a), rungs, home).find((l) => l.key === 'home')!;

/** Why a size gets no sheet: nothing typed, smaller than one home, or as big as every data centre there is. Else ''. */
export function sizeProblem(a: Amount | null, rungs: Rung[], home?: LocalHome | null, typed = ''): string {
  if (!a) return sizeSlip(typed);
  const wh = toWh(a);
  if (wh < (home ? home.kwh * 1000 : rungOf(rungs, 'homeyear').wh)) return 'That is less than one home uses. Check the number and the unit.';
  if (wh >= rungOf(rungs, 'all').wh * 0.95) return 'That is as much as every data centre in the world uses, or more. Check the number and the unit.';
  return '';
}

export const sizeUrl = (a: Amount) => `${SITE}${PLANNED_PATH}${convertHash(a)}`;
export const sheetTitle = (a: Amount) => `${an(a)} ${amountText(a)} data centre`;

/** The size in homes and as a share: the converter's own card, with only those two lines. */
export function sizeCardHtml(a: Amount | null, rungs: Rung[], home?: LocalHome | null, typed = ''): string {
  const problem = sizeProblem(a, rungs, home, typed);
  return problem ? `<p class="y-who">${esc(problem)}</p>` : convertCardHtml(a, rungs.filter((r) => r.key === 'homeyear' || r.key === 'all'), home) + dotNote(typed);
}

/** "Copy for my story": three sentences a reporter can print. The link goes after them. */
export function storyText(a: Amount, rungs: Rung[], home?: LocalHome | null): string {
  const h = homeLine(a, rungs, home), all = lines(toWh(a), rungs).find((l) => l.key === 'all');
  return `${sheetTitle(a)} running at full power every hour of the year would use ${energyText(toWh(a))} of electricity. That is as much as about ${h.big} ${h.rest.replace(/ for a year$/, '')} ${/\bhomes\b/.test(h.rest) ? 'use' : 'uses'} in a year${all ? `, or ${all.big} ${all.rest.replace(/ in a year$/, '')}` : ''}. It is a rough upper size, not a forecast: real data centres run below full power for much of the year.`;
}
export const storyCredit = 'Sums and sources, by Hum:';
/** What Share sends. The link follows it, so it ends by saying what the link is. */
export const sheetShare = (a: Amount, rungs: Rung[], home?: LocalHome | null) => `${storyText(a, rungs, home)} ${storyCredit}`;

/** Where the two yardsticks come from: `homes` by the home's label, for the visitor's own country. */
export interface PlannedData { rungs: Rung[]; from: { us: Link; all: Link; homes: Record<string, Link> } }
type Link = [name: string, url: string];

export function plannedData(src: AnswersSource): PlannedData {
  const link = (key: string): Link => { const s: AnswerSource = src.sources[key]!; return [s.publisher.split(/[,(]/)[0]!.trim(), s.url]; };
  const us = rungOf(src.ladder, 'homeyear'), all = rungOf(src.ladder, 'all');
  return {
    rungs: [us, all].map(({ key, wh, label, note, source }) => ({ key, wh, label, note, source })),
    from: { us: link(us.source), all: link(all.source), homes: Object.fromEntries((src.homes ?? []).map((h) => [h.label, link(h.source)])) },
  };
}

export function yardstickLine(from: PlannedData['from'], home?: LocalHome | null): string {
  const a = ([name, url]: Link) => `<a href="${esc(url)}" rel="noopener noreferrer">${esc(name)}</a>`;
  return `Sources: homes, ${a((home && from.homes[home.label]) || from.us)}; the world’s data centres, ${a(from.all)}.`;
}

/** The page body (inside pageShell). */
export function plannedBody(src: AnswersSource, inSpanish = false): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  const get = (slug: string): Answer => { const a = bySlug.get(slug); if (!a) throw new Error(`/planned: no answer "${slug}"`); return a; };
  const data = plannedData(src), a = START_SIZE;
  const preset = (x: Amount) => `<button type="button" class="btn quiet preset" data-n="${x.n}" data-u="${x.u}" aria-pressed="${x === a}">${esc(amountText(x))}</button>`;
  return `<article class="answer year convert planned" aria-labelledby="pl-h">
<h1 id="pl-h">A data centre is planned near you</h1>
<p class="lede no-print">Type its size. You get one sheet: how big that is, what is known about living near one, and questions to ask. Print it, or quote it.</p>
${inSpanish ? '<p class="no-print"><a href="/es/cerca" hreflang="es" lang="es">Las ocho preguntas para la reunión, en español</a></p>\n' : ''}<div class="cv-in js-only" role="group" aria-label="How big is it?"><div><label for="pl-n">How big is it?</label><input id="pl-n" type="text" inputmode="decimal" autocomplete="off" value="${a.n}" aria-describedby="pl-card" disabled></div><div><label for="pl-u">Unit</label><select id="pl-u" disabled>${SIZE_UNITS.map((u) => `<option value="${u}"${u === a.u ? ' selected' : ''}>${u}</option>`).join('')}</select></div></div>
<div class="presets js-only" role="group" aria-label="Try a size">${SIZE_EXAMPLES.map(preset).join('')}</div>
<p class="muted no-print js-only">News stories give the size in MW or GW. Hum doesn’t send the number you type anywhere: it stays on this page.</p>
<noscript><p class="muted no-print">With scripts off this sheet is for one size: ${esc(amountText(a))}. The rest is the same for any size.</p></noscript>
<p class="jump no-print" id="pl-jump"><a href="#ask">Questions to ask</a><a href="#known">What is known</a><a href="#take">Copy or print</a></p>

<h2 id="pl-title">${esc(sheetTitle(a))}</h2>
<section class="y-card" id="pl-card" aria-label="How big that is">${sizeCardHtml(a, data.rungs)}</section>
<p class="sr-only" id="pl-say" role="status"></p>
<div id="pl-notes"><p class="say">${esc(POWER_NOTE)}</p>
<p class="src"><span id="pl-from">${yardstickLine(data.from)}</span> <span class="no-print">How that compares with other sites: <a href="${answerUrl('big-data-centre')}">${esc(get('big-data-centre').q)}</a></span></p></div>

<h2 id="ask">Questions to ask at the meeting</h2>
<ol class="pl-ask">${QUESTIONS.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
<p class="no-print"><a class="all-topic" id="pl-letter" href="/letter">Can’t go to the meeting? Put your questions in a letter</a></p>

<h2>What the size can’t tell you</h2>
<ul class="plain">
<li><b>How much electricity it will really use.</b> The size is the most it can draw at one moment. Its use in a year depends on how many hours it runs, and how hard.</li>
<li><b>How much water it will use.</b> That depends on how it is cooled, on the weather, and on whether you count water taken or <a href="/glossary#water-use">water that doesn’t come back</a>.</li>
<li><b>Who pays for the grid it needs.</b> That depends on local rules and on its deal with the power company.</li>
</ul>
<h2 id="known">What is known</h2>
<p>From data centres already running or being built. Yours may be different.</p>
<dl class="gloss brief">
${KNOWN.map(get).map((x) => `<div><dt><a href="${answerUrl(x.slug)}">${esc(x.q)}</a></dt><dd><p>${esc(x.plain)}</p></dd></div>`).join('\n')}
<div><dt><a href="${answerUrl('loudoun')}">How much tax could it pay?</a></dt><dd><p>It depends on local rules and on the deal. One example, from a county with about half of Virginia’s data-centre industry: ${esc(get('loudoun').plain)}</p></dd></div>
</dl>
<div class="pl-places no-print"><h3>Is it in one of these places?</h3>
<p class="jump">${PLACES.map(([slug, name]) => `<a href="${answerUrl(get(slug).slug)}">${esc(name)}</a>`).join('')}<a href="/place">Every place Hum has a page on</a></p></div>
<section class="pl-take" id="pl-take" aria-labelledby="take"><h2 id="take">Copy it, send it, print it</h2>
<p class="pl-story" id="pl-story">${storyHtml(a, data.rungs)}</p>
<div class="pl-do js-only"><button type="button" class="btn solid" id="pl-copy">Copy for my story</button><div class="share" id="pl-share" data-share-text="${esc(sheetShare(a, data.rungs))}" data-share-url="${esc(sizeUrl(a))}"><button type="button" class="btn">Share</button> <span class="share-done muted" aria-live="polite"></span></div><button type="button" class="btn" id="pl-print">Print this sheet</button><span class="muted" id="pl-done" aria-live="polite"></span></div>
<p class="muted no-print">A shared link carries the number after a #, the part of a link browsers never send to a server.</p></section>
<p class="src no-print">More: <a href="/near-a-data-centre">Living near a data centre</a>, <a href="/convert">any other number</a>, <a href="/press">for journalists</a>.</p>
<p class="pl-paper">This sheet, with links: <b id="pl-url">${esc(sizeUrl(a))}</b>. Every answer’s sources are on its page, and single places have pages of their own: humearth.org/place. Hum is independent, and no company funds it.</p>
<script type="application/json" id="planned-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
${homesData(src)}
</article>`;
}

/** The quotable text with its link, as the page shows it. */
export function storyHtml(a: Amount, rungs: Rung[], home?: LocalHome | null): string {
  return `${esc(storyText(a, rungs, home))} ${storyCredit} <span class="pl-url">${esc(sizeUrl(a))}</span>`;
}
