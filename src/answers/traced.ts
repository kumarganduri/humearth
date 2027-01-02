// /traced ("Where did that number come from?"): numbers people repeat, followed back to where they first appeared. Pure.
//
//   answers.source.json `traces` ──validateTraces (schema.ts)──> a step without a quote, or a number that isn't in one: no build
//      start     the earliest place Hum found it
//      second    another beginning, which joins the first one later
//      proven    this step names the one before it, or quotes it; `from` says so when it names an earlier one instead
//      likely    the words or the numbers match, and nothing says so
//      unknown   Hum can't tell where this step got it
//
// Nobody is accused: numbers drift by themselves. What changed at a step is said in a few words, never why.

import { answerUrl, dateWords, esc } from './bits';
import type { AnswersSource, TraceEntry, TraceLink, TraceStep } from './types';

export const TRACED_PATH = '/traced';
export const LINKS: Record<TraceLink, [word: string, means: string]> = {
  start: ['The earliest place Hum found it', ''],
  second: ['A second beginning', 'it doesn’t come from the step before, and joins it further down'],
  proven: ['Names the step before', 'this one names or quotes the one before it'],
  likely: ['Very likely from the step before', 'the words or the numbers match, and nothing says so'],
  unknown: ['Hum can’t tell where from', 'there is no source, or Hum couldn’t read it'],
};
const all = (src: AnswersSource): TraceEntry[] => src.traces ?? [];
export const traceCites = (src: AnswersSource): Set<string> => new Set(all(src).flatMap((t) => [...t.steps.flatMap((s) => s.cites), ...(t.nowCites ?? [])]));
export const tracesFor = (slug: string, src: AnswersSource): TraceEntry[] => all(src).filter((t) => t.slug === slug);
export const traceUrl = (id: string) => `${TRACED_PATH}#${id}`;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = (d: string) => (d.length === 4 ? d : d.length === 7 ? `${MONTHS[Number(d.slice(5)) - 1]} ${d.slice(0, 4)}` : dateWords(d));

function stepHtml(s: TraceStep, i: number, src: AnswersSource): string {
  const earlier = s.from !== undefined && s.from !== i - 1, tie = !earlier ? LINKS[s.link][0] : s.link === 'proven' ? 'Names an earlier step, not the one before' : 'Very likely from an earlier step';
  const words = s.cites.map((k) => { const q = src.sources[k]!; return `<blockquote><p>${esc(q.quote)}</p><footer><a href="${esc(q.url)}" rel="noopener noreferrer">${esc(q.publisher)}</a>, checked ${dateWords(q.retrieved)}</footer></blockquote>`; }).join('');
  return `<li class="tr-step ${earlier ? 'unknown' : s.link}"><p class="tr-when"><span class="num">${when(s.date)}</span> <span>${esc(tie)}</span></p>
<h3>${esc(s.who)}</h3>
<p>${esc(s.said)}</p>${s.change ? `\n<p class="tr-change"><b>What changed:</b> ${esc(s.change)}</p>` : ''}
<details><summary>Their words</summary><div>${words}</div></details></li>`;
}

export function traceHtml(t: TraceEntry, src: AnswersSource): string {
  const a = src.answers.find((x) => x.slug === t.slug)!;
  return `<section class="tr" id="${t.id}" aria-labelledby="${t.id}-h"><h2 id="${t.id}-h">${esc(t.heard)}</h2>
<p class="tr-short">${esc(t.short)}</p>
<ol class="tr-chain">${t.steps.map((s, i) => stepHtml(s, i, src)).join('\n')}</ol>
<p><b>What is known now:</b> ${esc(t.now)} <a href="${answerUrl(a.slug)}">${esc(a.q)}</a></p></section>`;
}

export function tracedBody(src: AnswersSource): string {
  const list = all(src);
  return `<article class="answer about traced">
<h1>Where did that number come from?</h1>
<p class="lede">You keep hearing the same few numbers about AI. Hum followed ${list.length} of them back, document by document, to the earliest place it could find. On the way, a guess became a fact, or one thing became another.</p>
<nav class="tr-toc" aria-label="The numbers"><ul>${list.map((t) => `<li><a href="#${t.id}">${esc(t.heard)}</a></li>`).join('')}</ul></nav>
${list.map((t) => traceHtml(t, src)).join('\n')}
<h2>How Hum follows a number</h2>
<ul class="plain">
<li><b>${esc(LINKS.proven[0])}:</b> ${esc(LINKS.proven[1])}. The line to it is solid.</li>
<li><b>${esc(LINKS.likely[0])}:</b> ${esc(LINKS.likely[1])}. The line is dashed, and Hum could be wrong.</li>
<li><b>Dotted</b> means that the step isn’t tied to the one before it. It may name an earlier one, and then it says so.</li>
<li><b>${esc(LINKS.start[0])}</b> may not be the first. If you know an older one, <a href="https://github.com/kumarganduri/humearth/issues/new" rel="noopener noreferrer">tell Hum on GitHub</a>.</li>
<li><b>Nobody is being blamed.</b> Most of these writers named their source. Numbers lose their “about” and their “could” a little each time they are passed on.</li></ul>
<p>Heard another one? <a href="/read">Paste the story into Hum</a>, or see <a href="/claims">every claim Hum has checked</a>.</p>
</article>`;
}
