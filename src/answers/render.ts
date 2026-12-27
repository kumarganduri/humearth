// Hum v4 answers as HTML: pure string functions used at build time (answer pages, topics, the front door's
// first card, readable with scripts off) and in the browser (the card deck). No inline styles anywhere: the
// CSP is style-src 'self', so positions live in SVG attributes.
//
//   answerPage(a)        /q/{slug}: question, verdict, answer, the bigger picture, figure, folds, share, next
//   cardHtml(a)          the playable card (guess buttons, or a "See the answer" link with scripts off)
//   revealHtml(a, right) what shows after a guess
//   ladderHtml(rungs)    "How big is that?": every rung on one log axis, the jump in words
//   figureHtml(a)        published figures as points (not comparable) or one study's range against the claim

import { shown } from '../lots/code';
import { lotPath } from '../lots/words';
import { esc } from '../present/format';
import { needsClaim } from './og';
import { replySection } from './reply';
import { missingLine } from './missing';
import { placesOf, placeUrl } from './places';
import type { Answer, AnswerSource, AnswersSource, Calc, Category, Correction, Points, Range, Rung, Stamp } from './types';

export { esc };
export const SITE = 'https://humearth.org';
export const answerUrl = (slug: string) => `/q/${slug}`;
export const topicSlug = (c: Category | string) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const ICON: Record<Stamp, string> = { YES: '✓', NO: '✕', PARTLY: '◐', 'NOBODY KNOWS': '?' };
export const CLAIM_CHOICES: [Stamp, string][] = [['YES', 'True'], ['PARTLY', 'Partly true'], ['NO', 'False'], ['NOBODY KNOWS', 'Nobody knows']];
const PROV: Record<string, string> = { measured: 'Measured', estimate: 'Estimated', company_claim: 'Company says so', forecast: 'Forecast', dataset: 'Data row', rule: 'Rule or law', report: 'News report' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "18 Oct 2026" from "2026-10-18", the same everywhere (no locale or time zone involved). */
export function dateWords(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** Energy in the unit that keeps it short, without thousands separators ("28 kWh", not "28,000 Wh"). */
export function energy(wh: number): string {
  const f = (v: number) => String(v >= 20 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
  if (wh >= 1e12) return `${f(wh / 1e12)} TWh`;
  if (wh >= 1e9) return `${f(wh / 1e9)} GWh`;
  if (wh >= 1e6) return `${f(wh / 1e6)} MWh`;
  if (wh >= 1e3) return `${f(wh / 1e3)} kWh`;
  return `${f(wh)} Wh`;
}

/** How much bigger a rung is than the one above it, in words. */
export function timesWords(r: number): string {
  if (r < 1.5) return 'about the same as the line above';
  if (r < 10) return `about ${Math.round(r * 10) / 10}× the line above`;
  if (r < 1000) return `about ${Math.round(r)}× the line above`;
  for (const [n, w] of [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']] as const) {
    if (r >= n) return `about ${Math.round((r / n) * 10) / 10} ${w} times the line above`;
  }
  return '';
}

export function stampHtml(s: Stamp, tag: 'a' | 'span' = 'a'): string {
  const inner = `<span aria-hidden="true">${ICON[s]}</span> ${s} <span class="who">Hum’s verdict</span>`;
  return tag === 'a' ? `<a class="stamp" href="/how-we-know#verdicts">${inner}</a>` : `<span class="stamp">${inner}</span>`;
}

/* ---------- figures: linear axes from 0; marks in SVG, every label in HTML ---------- */

/** Chart values as stored (never rounded: they match their quotes), with thousands commas: 7,626.53 not 7626.53. */
const num = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 6 });

/** The axis ends on a round number just above the largest value ("15,000", not "14,070.3"). */
export function niceMax(v: number): number {
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((m) => m * pow >= v * 1.02)!;
  return Number((step * pow).toPrecision(3));
}

/** One row per published figure, each with its own mark on a shared axis, so close values never overlap and
 *  every label sits beside its mark (DESIGN.md: labels on the marks, no legend). */
function pointsHtml(p: Points, companies: Set<string>): string {
  const max = niceMax(Math.max(...p.items.map((i) => i.value)));
  const x = (v: number) => (6 + (v / max) * 348).toFixed(1);
  const unit = p.unit.split(' ')[0]!;
  const mark = (i: Points['items'][number]) => i.claim
    ? `<rect class="m-claim" x="${(Number(x(i.value)) - 6).toFixed(1)}" y="2" width="12" height="16" rx="2"/>`
    : `<circle class="${companies.has(i.source) ? 'm-co' : 'm-in'}" cx="${x(i.value)}" cy="10" r="6"/>`;
  const rows = p.items
    .map((i) => `<li><span><b class="num">${num(i.value)} ${esc(unit)}</b> ${esc(i.label)}: ${esc(i.how)}${companies.has(i.source) ? ' (company figure)' : ''}</span>
<svg viewBox="0 0 360 20" aria-hidden="true" focusable="false"><line class="m-axis" x1="6" y1="10" x2="354" y2="10"/>${mark(i)}</svg></li>`)
    .join('');
  const hollow = p.items.some((i) => companies.has(i.source));
  return `<figure class="fig"><figcaption class="fig-t">${esc(p.title)}</figcaption>
${hollow ? '<p class="fig-note">Each row is one published figure. A hollow dot is a company’s own number.</p>' : ''}
<ul class="fig-rows">${rows}</ul>
<div class="fig-axis num" aria-hidden="true"><span>0</span><span>${num(max)} ${esc(unit)}</span></div>
<p class="fig-note">Unit: ${esc(p.unit)}.</p></figure>`;
}

function rangeHtml(r: Range): string {
  const max = niceMax(r.claim);
  const x = (v: number) => 6 + (v / max) * 348;
  return `<figure class="fig"><figcaption class="fig-t">${esc(r.unit)} per answer</figcaption>
<svg viewBox="0 0 360 40" aria-hidden="true" focusable="false"><line class="m-axis" x1="6" y1="20" x2="354" y2="20"/>
<rect class="m-band" x="${x(r.low).toFixed(1)}" y="10" width="${Math.max(4, x(r.high) - x(r.low)).toFixed(1)}" height="20" rx="2"/>
<rect class="m-claim" x="${(x(r.claim) - 6).toFixed(1)}" y="8" width="12" height="24" rx="2"/></svg>
<div class="fig-axis num" aria-hidden="true"><span>0 ${esc(r.unit)}</span><span>${num(max)} ${esc(r.unit)}</span></div>
<ul><li><span class="sw rg" aria-hidden="true"></span><span><b class="num">${num(r.low)} to ${num(r.high)} ${esc(r.unit)}</b> ${esc(r.what)}</span></li>
<li><span class="sw cl" aria-hidden="true"></span><span><b class="num">${num(r.claim)} ${esc(r.unit)}</b> ${esc(r.claimWhat)}</span></li></ul></figure>`;
}

/** Sources whose figures are the companies' own (drawn hollow). */
export const companySources = (sources: Record<string, Pick<AnswerSource, 'kind'>>) =>
  new Set(Object.entries(sources).filter(([, s]) => s.kind === 'company_claim').map(([k]) => k));

export function figureHtml(a: Pick<Answer, 'points' | 'range'>, companies: Set<string>): string {
  if (a.points) return pointsHtml(a.points, companies);
  if (a.range) return rangeHtml(a.range);
  return '';
}

/* ---------- the ladder ---------- */

export function ladderHtml(rungs: Rung[], me: string | undefined): string {
  const lo = -1, hi = 15; // 0.1 Wh .. 1 PWh on a log axis
  const pos = (wh: number) => (((Math.log10(wh) - lo) / (hi - lo)) * 96 + 2).toFixed(1);
  const items = rungs
    .map((r, i) => `<li${r.key === me ? ' class="me"' : ''}><div class="l-row"><b>${esc(r.label)}</b><span class="num">${energy(r.wh)}</span></div>
<svg class="l-track" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><line x1="0" y1="9" x2="100" y2="9"/><circle cx="${pos(r.wh)}" cy="5" r="3.5"/></svg>
<span class="l-x">${esc(r.note)}</span>${i ? `<span class="l-x">${timesWords(r.wh / rungs[i - 1]!.wh)}</span>` : ''}</li>`)
    .join('');
  return `<ol class="ladder">${items}</ol><div class="l-ticks num" aria-hidden="true"><span>0.1 Wh</span><span>1 MWh</span><span>1 TWh</span></div>
<p class="fig-note">The dots sit on a log scale: each step to the right is ten times bigger. It’s the only way a phone charge and all the world’s data centres fit on one line.</p>`;
}

/* ---------- sources, sums, citation ---------- */

export function sourcesHtml(keys: string[], sources: Record<string, AnswerSource>): string {
  return `<ul class="sources">${keys
    .map((k) => {
      const s = sources[k]!;
      const body = s.kind === 'dataset'
        ? `<p class="data">${esc(s.quote)}</p><span class="checked">Row checked against the published file, ${dateWords(s.retrieved)}</span>`
        : `<blockquote>“${esc(s.quote)}”</blockquote><span class="checked">Quote checked on the page, ${dateWords(s.retrieved)}</span>`;
      return `<li><a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher)}</a> <span class="prov">${PROV[s.kind]}</span>${body}</li>`;
    })
    .join('')}</ul>`;
}

export function calcsHtml(keys: string[], calcs: Record<string, Calc>): string {
  if (!keys.length) return '';
  return `<h2 class="sums-h">Hum’s sums</h2><ul class="sums">${keys.map((k) => `<li class="num">${esc(calcs[k]!.text)}</li>`).join('')}</ul>`;
}

export function citeText(a: Answer, sources: Record<string, AnswerSource>, code?: string): string {
  const first = sources[a.cites[0]!]!;
  return `${first.publisher}, as quoted in Hum, “${a.q}”, ${SITE}${answerUrl(a.slug)} (quote checked ${dateWords(first.retrieved)}${code ? `; number code Hum ${shown(code)}` : ''}).`;
}

/** A sentence with one stop at its end, whether or not the text already has it. */
export const endStop = (s: string) => (/[.!?][”"’)]?$/.test(s) ? s : `${s}.`);
/** The result in words, for link previews and pictures' alt text: the claim where the question isn't it, Hum's verdict,
 *  the result. "NO. No, for ordinary chatting" says no twice, so a result that opens with its own verdict carries on from it. */
export function resultLine(a: Pick<Answer, 'q' | 'stamp' | 'result' | 'heard'>): string {
  if (!a.stamp) return endStop(a.result);
  const said = /^(Yes|No)\b/.exec(a.result)?.[1];
  const rest = said?.toUpperCase() !== a.stamp ? `. ${a.result}` : a.result.slice(said.length).replace(/^: (.)/, (_, c: string) => `. ${c.toUpperCase()}`);
  return `${needsClaim(a) ? `The claim: ${a.heard} ` : ''}Hum’s verdict: ${a.stamp}${endStop(rest)}`;
}
/** Whole sentences only, as many as fit where search results and chats cut a description (about 155 characters). */
export function fitSentences(first: string, more: string[], max = 155): string {
  let out = first;
  for (const s of more) { if (out.length + 1 + s.length > max) break; out += ` ${s}`; }
  return out;
}

/** HTML that shows an answer's card on another site: a picture and a link, nothing that runs. */
export function embedCode(a: Pick<Answer, 'slug' | 'q' | 'result' | 'stamp' | 'heard'>): string {
  const alt = `${a.q} ${resultLine(a)}`;
  return `<a href="${SITE}${answerUrl(a.slug)}"><img src="${SITE}/og/q/${a.slug}.png" alt="${esc(alt)}" width="600" height="315"></a>`;
}

/* ---------- share ---------- */

/** An answer's share card (question, verdict, one-line answer), the same image link previews use. */
export const shareImage = (url: string) => { const m = /\/q\/([a-z0-9-]+)(?:#.*)?$/.exec(url); return m ? `/og/q/${m[1]}.png` : ''; };

export const shareHtml = (text: string, url: string) =>
  `<div class="share js-only" data-share-text="${esc(text)}" data-share-url="${esc(url)}"${shareImage(url) ? ` data-share-image="${shareImage(url)}"` : ''}><button type="button" class="btn">Share</button>${shareImage(url) ? `<a class="share-img" href="${shareImage(url)}" download>Save as image</a>` : ''}<span class="share-done" aria-live="polite"></span></div>
<noscript><p class="share-plain">${esc(text)} ${esc(url)}</p></noscript>`;

/* ---------- the playable card ---------- */

export const UNITS_HTML = `<details class="units"><summary>What do Wh, kWh and TWh mean?</summary><div><p><abbr title="watt-hour">Wh</abbr> is a watt-hour: a 1-watt light left on for an hour. 1 kWh = 1,000 Wh, and 1 TWh = 1 billion kWh. Hum compares each number with something everyday so you don’t need the units.</p></div></details>`;

/** Shown on answers that use these units, right where they first appear (the fold has the longer version). */
export const UNITS_NOTE = `<p class="units-note"><abbr title="watt-hour">Wh</abbr> is a watt-hour: a 1-watt light left on for an hour. 1 kWh = 1,000 Wh. 1 TWh = 1 billion kWh.</p>`;

type CardAnswer = Pick<Answer, 'slug' | 'type' | 'heard' | 'heardFrom' | 'guess' | 'stamp'>;

/** The card before a guess. With scripts off the buttons are hidden (.js-only) and "See the answer" is the way in. */
export function cardHtml(a: CardAnswer, progress?: { at: number; of: number }): string {
  const head = a.type === 'claim'
    ? `<p class="kicker">You’ve probably heard (${esc(a.heardFrom!)}):</p><h2 class="claim" id="card-h" tabindex="-1">${esc(a.heard!)}</h2><p class="hint">True, false, or somewhere in between?</p>
<div class="choices js-only" role="group" aria-label="Your guess">${CLAIM_CHOICES.map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}</div>`
    : `<p class="kicker">Guess first</p><h2 class="claim" id="card-h" tabindex="-1">${esc(a.guess!.prompt)}</h2>
<div class="choices js-only" role="group" aria-label="Your guess">${a.guess!.options.map((o, i) => `<button type="button" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
  const prog = progress ? `<div class="progress" role="img" aria-label="Card ${progress.at + 1} of ${progress.of}">${Array.from({ length: progress.of }, (_, i) => `<span class="${i < progress.at ? 'on' : i === progress.at ? 'now' : ''}"></span>`).join('')}</div>` : '';
  return `${head}<a class="tellme" href="${answerUrl(a.slug)}"><span class="js-only">Just tell me</span><noscript>See the answer</noscript></a><div class="reveal" id="reveal" hidden></div>${prog}`;
}

export const isRightChoice = (a: CardAnswer, choice: { k?: string; i?: number }) =>
  a.type === 'claim' ? choice.k === a.stamp : choice.i === a.guess!.right;

/** Answers about what one request uses: /question shows the same figures as heat in a litre of water. */
/** Answers whose reader may want to use less: /lighter says how. */
const USE_LESS = ['coding-agents', 'what-can-i-do', 'reasoning', 'should-i-stop'];
const AS_HEAT = ['one-question', 'pictures-and-video'];
/** Answers that say speaking up counts: a link to the page that writes the letter. */
const TO_WRITE = ['what-can-i-do'];
const FOR_YOU = `<p class="foryou">What this means for you: everyday questions barely register. What weighs more is <a href="${answerUrl('reasoning')}">thinking modes</a>, video and long, hard jobs, and how many data centres are built and what powers them. <a href="/your-ai-year">Work out your own year</a>.</p>`;

type RevealAnswer = Pick<Answer, 'slug' | 'type' | 'stamp' | 'result' | 'reveal' | 'world' | 'you' | 'share' | 'points' | 'range'>;

/** After a guess: the answer in one line, Next and the full answer within reach, then the bigger picture. The
 *  figures chart and the unit detail live on the answer page (the phone test: they buried the Next button). */
export function revealHtml(a: RevealAnswer, right: boolean, next?: { label: string }): string {
  return `${a.type === 'claim' && a.stamp ? stampHtml(a.stamp) : ''}<h3 id="rv-h" tabindex="-1">${right ? 'You got it.' : 'Not quite.'} ${esc(endStop(a.result))}</h3>
<p>${esc(a.reveal)}</p>
<div class="cardnav">${next ? `<button type="button" class="btn solid" id="next-card">${esc(next.label)}</button>` : ''}<a class="btn" href="${answerUrl(a.slug)}">Read the full answer</a></div>
<p class="world"><span class="k">The bigger picture</span>${esc(a.world)}</p>
${shareHtml(a.share, SITE + answerUrl(a.slug))}`;
}

/* ---------- the answer page ---------- */

/** Corrections, newest first; ones fixed on the same day keep the file's order. */
export function correctionsSorted(src: AnswersSource): Correction[] {
  return (src.corrections ?? []).map((c, i) => [c, i] as const).sort(([a, i], [b, j]) => b.date.localeCompare(a.date) || i - j).map(([c]) => c);
}

/** On an answer's own page: its corrections, newest first ('' when it has none). */
export function correctionNote(slug: string, src: AnswersSource): string {
  const mine = correctionsSorted(src).filter((c) => c.slug === slug);
  return mine.map((c) => `<details class="corrected"><summary>Corrected ${dateWords(c.date)}: what changed</summary><p>${esc(c.text)} <a href="/corrections">All corrections</a></p></details>`).join('\n');
}

/** When an answer was added and when its quotes were read on their pages: one day, or the first and the last. */
export function datesLine(a: Answer, src: AnswersSource): string {
  const days = a.cites.map((k) => src.sources[k]!.retrieved).sort();
  const first = days[0], last = days.at(-1);
  const news = a.news ? ` Last checked for news on ${dateWords(a.news)}.` : '';
  if (!first || !last) return `Added ${dateWords(a.added)}.${news}`;
  return `Added ${dateWords(a.added)}. Its quotes were checked on their pages ${first === last ? `on ${dateWords(last)}` : `between ${dateWords(first)} and ${dateWords(last)}`}.${news}`;
}

/** Glossary words that point at this answer, as links (”” when there are none). */
export function wordsLine(a: Answer, src: AnswersSource): string {
  const words = (src.glossary ?? []).filter((g) => g.see?.includes(a.slug));
  return words.length ? `<p class="words muted">Words explained: ${words.map((g) => `<a href="/glossary#${g.id}">${esc(g.term)}</a>`).join(' · ')}</p>` : '';
}

/** Links to the pages of the places this answer is about ('' for an answer about no one place). */
export function placeLine(slug: string): string {
  return placesOf(slug).map((p) => `<p class="no-print"><a class="all-topic" href="${placeUrl(p.slug)}">Everything Hum knows about data centres ${esc(p.where)}</a></p>`).join('\n');
}

/** A text's sentences. A stop after a single capital ("D.C.", "U.S.") doesn't end one. */
export function sentencesOf(text: string): string[] {
  const sentences: string[] = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?][”")]?\s+(?=[A-Z“"(])/g)) {
    if (/(?:^|[^A-Za-z])[A-Z]$/.test(text.slice(Math.max(0, m.index - 2), m.index))) continue;
    const end = m.index + m[0].length;
    sentences.push(text.slice(from, end).trimEnd());
    from = end;
  }
  sentences.push(text.slice(from));
  return sentences;
}

/** An answer's text in paragraphs of two or three sentences. Nothing is dropped or reworded: joined with spaces it is
 *  the text again. */
export function paragraphs(text: string, max = 260): string[] {
  const out: string[] = [];
  let last = '';
  for (const s of sentencesOf(text)) {
    // A short sentence that doesn't lean on the one before opens a thought ("The second risk is sudden."), so it starts a paragraph.
    const opens = s.length <= 42 && !/^(?:It|That|This|They|These|Those|He|She|So|But|And|Some|Each|Both|Then|Not|No|Yes)\b/.test(s);
    if (last && ((last.length + s.length > max && last.length > 60) || (opens && last.length >= 90))) { out.push(last); last = s; } else last = last ? `${last} ${s}` : s;
  }
  if (last) { if (out.length && last.length < 60) out[out.length - 1] += ` ${last}`; else out.push(last); }
  return out;
}
/** The answer without a first word that the plain line above it has just said ("Partly."). */
export const afterPlain = (a: Pick<Answer, 'answer' | 'plain'>): string => {
  const m = /^(Yes|No|Partly)\. (?=[A-Z])/.exec(a.answer);
  return m && a.plain.startsWith(m[1]!) ? a.answer.slice(m[0].length) : a.answer;
};

/** The link people send. The code after the # stays in their browser; when the number has changed since, the page says so (src/answer-page.ts). */
export const sharedUrl = (slug: string, src: Pick<AnswersSource, 'codes'>): string => `${SITE}${answerUrl(slug)}${src.codes?.[slug] ? `#n-${src.codes[slug]!.toLowerCase()}` : ''}`;
/** On an answer: the code of its number. */
export function codeLine(slug: string, src: Pick<AnswersSource, 'codes'>): string {
  const c = src.codes?.[slug];
  return c ? `<p class="numcode" data-lot="${c}">Number code: <a href="${lotPath(c)}">Hum <b class="num">${shown(c)}</b></a>. <span class="muted">Copy it along with the number, and anyone can check later if it still holds.</span></p>` : '';
}

export function answerPage(a: Answer, src: AnswersSource): string {
  const bySlug = new Map(src.answers.map((x) => [x.slug, x]));
  const inTopic = src.answers.filter((x) => x.cat === a.cat).length;
  const companies = companySources(src.sources);
  const nexts = ([['Go deeper', a.next.deeper], ['Zoom out', a.next.bigger], ['Closer to home', a.next.closer]] as const)
    .map(([k, s]) => `<li><a href="${answerUrl(s)}"><span class="k">${k}</span><span>${esc(bySlug.get(s)!.q)}</span></a></li>`)
    .join('');
  const chips = a.chips.length ? `<span class="chips">${a.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</span>` : '';
  const verdict = a.stamp || chips ? `<div class="verdict-row">${a.stamp ? stampHtml(a.stamp) : ''}${chips}</div>` : '';
  return `<article class="answer">
<p class="crumb"><a href="/topics/${topicSlug(a.cat)}">${esc(a.cat)}</a></p>
<h1 id="answer-h">${esc(a.q)}</h1>
${a.type === 'claim' ? `<p class="claimline">The claim: ${esc(a.heard!)}</p>` : ''}
${verdict}
<p class="short"><span class="k">In plain words</span>${esc(a.plain)}</p>
<div class="full"><p class="k">In more detail</p>${paragraphs(afterPlain(a)).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<p class="dates muted">${datesLine(a, src)}</p>
${correctionNote(a.slug, src)}
${codeLine(a.slug, src)}
<p class="world"><span class="k">The bigger picture</span>${esc(a.world)}</p>
${a.local && src.calcs[a.local.calc] ? `<p class="local" id="local" data-kwh="${src.calcs[a.local.calc]!.result * a.local.toKwh}" data-as="${a.local.as}" data-what="${esc(a.local.what)}" hidden></p>${homesData(src)}` : ''}
${placeLine(a.slug)}
${missingLine(a.slug, src)}
${a.you ? FOR_YOU : ''}
${USE_LESS.includes(a.slug) ? `<p class="all-heat"><a href="/lighter">Use AI with less energy: habits, and settings to copy</a></p>` : ''}
${AS_HEAT.includes(a.slug) ? `<p class="all-heat"><a href="/question#w-h">See it as heat: how warm a question, a picture and a video would make a litre of water</a></p>` : ''}
${TO_WRITE.includes(a.slug) ? `<p class="no-print"><a class="all-topic" href="/letter">Write to the people who decide: a short letter in three taps</a></p>` : ''}
${/\b[kMGT]?Wh\b/.test(`${a.answer} ${a.world}`) ? UNITS_NOTE : ''}
${figureHtml(a, companies)}
<div class="folds">
${a.rung ? `<details><summary>How big is that?</summary><div>${ladderHtml(src.ladder, a.rung)}</div></details>` : ''}
${a.why ? `<details><summary>${a.stamp === 'NO' || a.stamp === 'PARTLY' ? 'Why the claim misleads' : 'Behind the answer'}</summary><div><p>${esc(a.why)}</p></div></details>` : ''}
<details><summary>What nobody knows yet</summary><div><ul class="plain">${a.dontknow.map((d) => `<li>${esc(d)}</li>`).join('')}</ul></div></details>
<details><summary>Sources (${a.cites.length})</summary><div>${sourcesHtml(a.cites, src.sources)}${calcsHtml(a.calcs, src.calcs)}</div></details>
<details><summary>Cite this</summary><div><p>${esc(citeText(a, src.sources, src.codes?.[a.slug]))}</p><p class="muted">Cite the original source first; Hum is where you found it.</p></div></details>
<details class="no-print"><summary>Put this on your site</summary><div><p>This code shows the answer’s card with a link back to its sources.</p><pre class="embed" id="embed-code" tabindex="0"><code>${esc(embedCode(a))}</code></pre><p class="js-only"><button type="button" class="btn" data-copy="embed-code">Copy the code</button> <span class="muted" id="embed-done" aria-live="polite"></span></p><p class="muted">The card is a plain picture and a link. No script from Hum runs on your page, and Hum sets no cookies.</p></div></details>
${UNITS_HTML}
</div>
${wordsLine(a, src)}
${replySection(a)}
<section aria-labelledby="send-h"><h2 id="send-h">Send this answer</h2><p class="muted">${esc(a.share)}</p>${shareHtml(a.share, sharedUrl(a.slug, src))}</section>
<section aria-labelledby="next-h"><h2 id="next-h">Next questions</h2><ul class="next">${nexts}</ul>${inTopic > 1 ? `<p class="words"><a class="all-topic" href="/topics/${topicSlug(a.cat)}">All ${inTopic} answers about “${esc(a.cat)}”</a></p>` : ''}</section>
</article>`;
}

/* ---------- lists ---------- */

export function answerRow(a: Answer): string {
  const right = a.stamp ? `<span class="s"><span aria-hidden="true">${ICON[a.stamp]}</span> ${a.stamp}</span>` : '<span></span>';
  return `<li><a href="${answerUrl(a.slug)}"><span>${esc(a.q)}</span>${right}<span class="sub">${esc(a.result)}</span></a></li>`;
}

export function topicPage(cat: Category, answers: Answer[]): string {
  const list = answers.filter((a) => a.cat === cat);
  const usNote = cat === 'Your bills and the grid' || cat === 'Near you' ? ' The evidence so far is mostly from the US.' : '';
  return `<section class="topic"><p class="crumb"><a href="/topics">All topics</a></p><h1>${esc(cat)}</h1>
<p class="muted">${list.length} reviewed ${list.length === 1 ? 'answer' : 'answers'}.${usNote} More are being checked.</p>
<ul class="rows">${list.map(answerRow).join('')}</ul></section>`;
}

/** The typical home in each country, for comparisons in the visitor's own country (a JSON data block: the CSP
 *  allows it, and it is not a script). */
export function homesData(src: AnswersSource): string {
  const homes = (src.homes ?? []).map((h) => ({ langs: h.langs, label: h.label, kwh: h.kwh, year: h.year, by: src.sources[h.source]!.publisher.split(/[,(]/)[0]!.trim() }));
  return homes.length ? `<script type="application/json" id="homes-data">${JSON.stringify(homes).replace(/</g, '\\u003c')}</script>` : '';
}
