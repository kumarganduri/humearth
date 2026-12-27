// More pages made only from answers.source.json. Pure strings, written by build-data.
//
//   claimsBody  /claims    every checked claim, grouped by Hum's verdict
//   briefBody   /in-brief  every answer in plain words on one page (each answer's `plain`)
//   sumsBody    /sums      every sum Hum does, with arithmetic anyone can retype; sumsCsv is the same as a file
//   kindsHtml              how many quotes are measured, estimated, a company's own claim… (on /about)
//   dataLd, glossaryLd, claimsLd   schema.org data for search engines

import { csv } from './data';
import { answerUrl, esc, ICON, SITE } from './render';
import { replyLink } from './reply';
import { CATEGORIES, type Answer, type AnswersSource, type Stamp } from './types';

/* ---------- /claims ---------- */

/** The order a reader looks for: what is wrong first. */
export const VERDICT_ORDER: [stamp: Stamp, label: string, id: string][] = [
  ['NO', 'False', 'false'],
  ['PARTLY', 'Partly true', 'partly'],
  ['YES', 'True', 'true'],
  ['NOBODY KNOWS', 'Nobody knows', 'unknown'],
];

export const checkedClaims = (src: AnswersSource) => src.answers.filter((a) => a.type === 'claim' && a.stamp && a.heard);

export function claimsBody(src: AnswersSource): string {
  const claims = checkedClaims(src);
  const groups = VERDICT_ORDER.map(([stamp, label, id]) => ({ stamp, label, id, list: claims.filter((a) => a.stamp === stamp) })).filter((g) => g.list.length);
  const row = (a: Answer) => `<li><a href="${answerUrl(a.slug)}"><span>${esc(a.heard!)}</span><span class="s"><span aria-hidden="true">${ICON[a.stamp!]}</span> ${a.stamp}</span><span class="sub">${esc(a.plain)}</span></a>${replyLink(a.slug, a.heard!, 'row-reply no-print')}</li>`;
  return `<article class="answer about">
<h1>Claims, checked</h1>
<p class="lede">${claims.length} things people say about the electricity, water and CO₂ of AI and data centres, and what the sources say about each.</p>
<p class="jump">${groups.map((g) => `<a href="#${g.id}">${g.label} (${g.list.length})</a>`).join('')}</p>
${groups.map((g) => `<h2 id="${g.id}">${g.label} (${g.list.length})</h2>
<ul class="rows">${g.list.map(row).join('')}</ul>`).join('\n')}
<p class="muted">Each verdict links to its page, with every quote it rests on. Heard one that isn’t here? <a href="/">Look it up or send it in</a>.</p>
</article>`;
}

const RATING: Record<Stamp, string> = { YES: 'True', PARTLY: 'Partly true', NO: 'False', 'NOBODY KNOWS': 'Nobody knows' };

export function claimsLd(src: AnswersSource): object {
  return {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Claims about AI’s electricity, water and CO₂, checked',
    itemListElement: checkedClaims(src).map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + answerUrl(a.slug), name: `${a.heard} ${RATING[a.stamp!]}.` })),
  };
}

/* ---------- /in-brief ---------- */

export function briefBody(src: AnswersSource): string {
  const used = CATEGORIES.filter((c) => src.answers.some((a) => a.cat === c));
  return `<article class="answer about">
<h1>Every answer, in plain words</h1>
<p class="lede">All ${src.answers.length} of Hum’s answers on one page, a line or two each, with no units to decode. Follow a question for its numbers and sources.</p>
<p class="jump">${used.map((c, i) => `<a href="#t${i + 1}">${esc(c)}</a>`).join('')}</p>
${used.map((c, i) => `<h2 id="t${i + 1}">${esc(c)}</h2>
<dl class="gloss brief">
${src.answers.filter((a) => a.cat === c).map((a) => `<div><dt><a href="${answerUrl(a.slug)}">${esc(a.q)}</a></dt><dd><p>${esc(a.plain)}</p></dd></div>`).join('\n')}
</dl>`).join('\n')}
<p class="muted">These lines are the short version. The ranges, the sums and what nobody knows yet are on each answer’s page.</p>
</article>`;
}

/* ---------- /sums ---------- */

/** A sum's arithmetic, written so it can be typed into a calculator or a spreadsheet. */
export const sumCheck = (c: { expr: string; result: number }) => `${c.expr.replace(/\s+/g, '')} ≈ ${c.result.toLocaleString('en-US', { maximumFractionDigits: 10 })}`;

function sumItem(key: string, src: AnswersSource): string {
  const c = src.calcs[key]!;
  const assumed = Object.values(c.assume ?? {});
  return `<li><span class="num">${esc(c.text)}</span><span class="check num">${esc(sumCheck(c))}</span>${assumed.length ? `<span class="check">Assumes ${esc(assumed.join('; '))}.</span>` : ''}</li>`;
}

/** Sums no answer uses: the size ladder's and the country homes'. */
export const otherSums = (src: AnswersSource) => { const used = new Set(src.answers.flatMap((a) => a.calcs)); return Object.keys(src.calcs).filter((k) => !used.has(k)); };

export function sumsBody(src: AnswersSource): string {
  const withSums = src.answers.filter((a) => a.calcs.length);
  const rest = otherSums(src);
  const n = Object.keys(src.calcs).length;
  return `<article class="answer about">
<h1>Check Hum’s sums</h1>
<p class="lede">When Hum works a number out, the sum is written down. Here are all ${n}, each with arithmetic you can type into a calculator.</p>
<ul class="plain">
<li>The site won’t build unless every sum adds up.</li>
<li>Every number in a sum must come from a quote, from another sum or from a unit conversion. Anything Hum assumes is named in the sum.</li>
<li>In the arithmetic, <span class="num">*</span> is times, <span class="num">/</span> is divided by, and <span class="num">18e9</span> is 18 followed by nine zeros.</li>
</ul>
<p><a href="/data/sums.csv" download>Download all ${n} as a spreadsheet (CSV)</a></p>
${withSums.map((a) => `<h2><a href="${answerUrl(a.slug)}">${esc(a.q)}</a></h2>
<ul class="sums all">${a.calcs.map((k) => sumItem(k, src)).join('')}</ul>`).join('\n')}
${rest.length ? `<h2>Behind the size ladder and the homes in other countries</h2>
<ul class="sums all">${rest.map((k) => sumItem(k, src)).join('')}</ul>` : ''}
<p class="muted">A sum that looks wrong? <a href="/about">Say so</a>. Fixed mistakes are listed under <a href="/corrections">Corrections</a>.</p>
</article>`;
}

export const SUMS_CSV_HEAD = ['id', 'sum', 'arithmetic', 'result', 'assumptions', 'used_in'];

/** Every sum, one row each, in the file's order. */
export function sumsCsv(src: AnswersSource): string {
  return csv([SUMS_CSV_HEAD, ...Object.entries(src.calcs).map(([k, c]) => [
    k, c.text, c.expr, String(c.result), Object.values(c.assume ?? {}).join('; '),
    src.answers.filter((a) => a.calcs.includes(k)).map((a) => SITE + answerUrl(a.slug)).join(' '),
  ])]);
}

/* ---------- what kind of quotes (on /about) ---------- */

const KIND_WORDS: [kind: string, one: string, many: string][] = [
  ['measured', 'is a measurement', 'are measurements'],
  ['estimate', 'is an estimate', 'are estimates'],
  ['forecast', 'is a forecast', 'are forecasts'],
  ['rule', 'is a rule or a law', 'are rules or laws'],
  ['report', 'is a news report', 'are news reports'],
  ['company_claim', 'is a company’s figure about itself, labelled as such', 'are a company’s figures about itself, labelled as such'],
  ['dataset', 'is a row of a published data file', 'are rows of published data files'],
];

export function kindsHtml(src: AnswersSource): string {
  const all = Object.values(src.sources);
  const items = KIND_WORDS.map(([kind, one, many]) => { const n = all.filter((s) => s.kind === kind).length; return n ? `<li><span class="num">${n.toLocaleString('en-US')}</span> ${n === 1 ? one : many}</li>` : ''; }).join('');
  return `<p>The answers rest on ${all.length.toLocaleString('en-US')} quotes and ${Object.keys(src.calcs).length} sums of Hum’s own (<a href="/sums">check the sums</a>). Of the quotes:</p>
<ul class="plain">${items}</ul>`;
}

/* ---------- schema.org ---------- */

const HUM = { '@type': 'Organization', name: 'Hum', url: SITE };

export function dataLd(src: AnswersSource, repo: string): object {
  const file = (name: string, path: string, format: string) => ({ '@type': 'DataDownload', name, contentUrl: SITE + path, encodingFormat: format });
  return {
    '@context': 'https://schema.org', '@type': 'Dataset', name: 'Hum: sourced answers about the electricity, water and CO₂ of AI and data centres',
    description: `${src.answers.length} reviewed answers about the electricity, water and CO₂ of AI and data centres, every quote they rest on with its link and the day it was checked, and the sums made from them.`,
    url: `${SITE}/open-data`, isAccessibleForFree: true, license: `${repo}/blob/main/LICENSE`, creator: HUM,
    keywords: ['artificial intelligence', 'data centres', 'electricity', 'water', 'carbon dioxide'],
    distribution: [file('Every answer', '/data/answers.csv', 'text/csv'), file('Every quote', '/data/sources.csv', 'text/csv'), file('Every sum', '/data/sums.csv', 'text/csv'), file('The answers in full', '/data/answers.json', 'application/json')],
  };
}

export function glossaryLd(src: AnswersSource): object {
  return {
    '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Words and units, in plain words', url: `${SITE}/glossary`,
    hasDefinedTerm: (src.glossary ?? []).map((g) => ({ '@type': 'DefinedTerm', name: g.term, description: g.plain, url: `${SITE}/glossary#${g.id}` })),
  };
}
