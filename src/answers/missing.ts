// /missing ("The missing numbers"): figures nobody publishes, who holds each one, and what happened when somebody asked. Pure.
//
//   answers.source.json `missing` ──validateMissing (schema.ts)──> the build stops on a card without an office, a source or a law
//      open       nobody has it yet: the request, ready to change and send, and who may send it
//      waiting    one request is out: no letter is offered, so an office isn't asked twice for the same thing
//      released · partly · refused · not-held      what came back, in the office's own terms
//
// Hum never sends a request. It takes no side: a figure that makes data centres look good counts the same as one that doesn't.

import { answerUrl, dateWords, esc } from './bits';
import type { AnswersSource, MissingAsk, MissingNumber, MissingStatus } from './types';

export const MISSING_PATH = '/missing';
export const missingUrl = (id: string) => `${MISSING_PATH}#${id}`;
const REPO = 'https://github.com/kumarganduri/humearth';

export const STATUS: Record<MissingStatus, [icon: string, word: string]> = {
  open: ['○', 'Not published'], waiting: ['…', 'Asked, waiting'], released: ['✓', 'Released'], partly: ['◐', 'Partly released'], refused: ['✕', 'Refused'], 'not-held': ['?', 'The office has no record'],
};
const list = (src: AnswersSource) => src.missing?.numbers ?? [];
export const missingWith = (src: AnswersSource, ...is: MissingStatus[]): MissingNumber[] => list(src).filter((m) => is.includes(m.status));
/** Every source the page quotes, so /sources and sources.csv can say it is used here. */
export const missingCites = (src: AnswersSource): Set<string> => new Set([...list(src).flatMap((m) => m.cites), ...Object.values(src.missing?.laws ?? {}).flatMap((l) => l.cites)]);
/** The missing numbers an answer is about, for the link on its page. */
export const missingFor = (slug: string, src: AnswersSource): MissingNumber[] => list(src).filter((m) => m.slug === slug);

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "2026-08" has no day to show. */
const when = (d: string) => (d.length === 7 ? `${MONTHS[Number(d.slice(5)) - 1]} ${d.slice(0, 4)}` : dateWords(d));

/** Release dates run newest first; a month without a day counts as its start. */
const newest = (a: MissingNumber, b: MissingNumber) => (b.date ?? '').localeCompare(a.date ?? '');
const count = (n: number, one: string, many = one) => `<li><b class="num">${n}</b> ${n === 1 ? one : many}</li>`;

function sourcesLine(cites: string[], src: AnswersSource, full = false): string {
  const seen = new Set<string>();
  const links = cites.flatMap((k) => {
    const s = src.sources[k]!;
    if (seen.has(s.url)) return [];
    seen.add(s.url);
    const people = s.publisher.split(' (')[0]!, name = full ? s.publisher : (people.includes(' & ') ? people : people.split(',')[0]!).trim(); // three sources called "UK" tell nobody which rule is which
    return [`<a href="${esc(s.url)}" rel="noopener noreferrer">${esc(name)}</a> (quote checked ${dateWords(s.retrieved)})`];
  });
  return `<p class="src">Source${links.length > 1 ? 's' : ''}: ${links.join('; ')}</p>`;
}

/** A report that a request went out or came back: public, and it can hold the link. Nothing in it names the visitor. */
export const tellUrl = (m: Pick<MissingNumber, 'id' | 'where'>) =>
  `${REPO}/issues/new?title=${encodeURIComponent(`Missing number: ${m.id}`)}&body=${encodeURIComponent(`I asked for this number (${m.where}).\n\nDay I sent it:\nLink to the public request, or the office’s reference:\nWhat came back, if anything:\n\nPlease leave out names and addresses.`)}`;

function askHtml(m: MissingNumber, a: MissingAsk, src: AnswersSource): string {
  const law = src.missing!.laws[a.law]!, id = `mi-${m.id}`;
  return `<details class="mi-ask"><summary>Ask for it: the request, ready to send</summary><div>
<dl class="mi-facts"><div><dt>Who may ask</dt><dd>${esc(a.who)}</dd></div><div><dt>The law</dt><dd>${esc(law.name)}</dd></div><div><dt>Time to answer</dt><dd>${esc(law.deadline)}</dd></div>${a.fee ? `<div><dt>Cost</dt><dd>${esc(a.fee)}</dd></div>` : ''}</dl>
${sourcesLine(law.cites, src, true)}
<label for="${id}">The request${a.language ? `, in ${esc(a.language)}` : ''}. Change any word.</label>
<textarea id="${id}" rows="12" autocomplete="off"${a.lang ? ` lang="${esc(a.lang)}"` : ''}>${esc(`${a.subject}\n\n${a.letter}`)}</textarea>
${a.english ? `<details class="mi-en"><summary>What it says, in English</summary><p class="mi-pre">${esc(a.english)}</p></details>` : ''}
<div class="mi-do"><button type="button" class="btn solid js-only" data-copy="${id}">Copy the request</button><a class="btn" href="${esc(a.page)}" rel="noopener noreferrer">Open the office’s own page</a>${a.site ? `<a class="btn quiet" href="${esc(a.site)}" rel="noopener noreferrer">Or use a public request site</a>` : ''}<span class="muted" role="status"></span></div>
${a.note ? `<p class="muted">${esc(a.note)}</p>` : ''}
${a.refusal ? `<p><b>If they say no:</b> ${esc(a.refusal)}</p>` : ''}
<p><b>Sent it?</b> <a href="${esc(tellUrl(m))}" rel="noopener noreferrer">Tell Hum on GitHub</a>, and this card will say that somebody has asked, so the office isn’t asked twice.</p>
</div></details>`;
}

function card(m: MissingNumber, src: AnswersSource): string {
  const [icon, word] = STATUS[m.status], back = m.status !== 'open' && m.status !== 'waiting';
  return `<li class="mi s-${m.status}" id="${m.id}"><p class="mi-top"><span>${esc(m.where)}</span><span class="mi-st"><span aria-hidden="true">${icon}</span> ${word}${m.date ? `, ${when(m.date)}` : ''}</span></p>
<h3>${esc(m.what)}</h3>
${m.figure ? `<p class="mi-fig num">${esc(m.figure)}</p>` : ''}${m.happened ? `<p>${esc(m.happened)}</p>` : ''}
<p><b>${back ? 'The office' : 'Who to ask'}:</b> ${esc(m.holder)}</p>
<p><b>${m.status === 'released' ? 'What it doesn’t tell you' : 'What is known today'}:</b> ${esc(m.known)}${m.status === 'open' && m.searched ? ` <span class="muted">Hum last looked for it on ${dateWords(m.searched)}.</span>` : ''}</p>
${m.status === 'waiting' ? `<p><b>The law gives them until ${dateWords(m.due!)}.</b> <a href="${esc(m.url!)}" rel="noopener noreferrer">Read the request</a></p>` : ''}
${sourcesLine(m.cites, src)}
<p class="mi-more">Related: <a href="${answerUrl(m.slug)}">${esc(src.answers.find((x) => x.slug === m.slug)!.q)}</a></p>
${m.ask ? askHtml(m, m.ask, src) : ''}</li>`;
}

export function missingBody(src: AnswersSource): string {
  const open = missingWith(src, 'open'), waiting = missingWith(src, 'waiting'), out = missingWith(src, 'released', 'partly').sort(newest), no = missingWith(src, 'refused', 'not-held').sort(newest);
  const part = (id: string, h: string, lead: string, of: MissingNumber[]) => (of.length ? `<h2 id="${id}">${h}</h2>\n<p>${lead}</p>\n<ol class="mi-list">${of.map((m) => card(m, src)).join('\n')}</ol>` : '');
  return `<article class="answer about missing">
<h1>The missing numbers</h1>
<p class="lede">Nobody publishes these figures. But an office somewhere often has them, and in many places the law says you may ask.</p>
<ul class="mi-count">${count(open.length, 'to ask for')}${waiting.length ? count(waiting.length, 'asked, waiting') : ''}${count(out.length, 'came out, because somebody asked')}${count(no.length, 'refused, or no record')}</ul>
<p class="jump"><a href="#open">Ask for one</a><a href="#out">What came out</a><a href="#no">Refused</a><a href="#how">How it works</a></p>
${part('open', 'Ask for one', 'Pick one, read the request, change what you like, and send it yourself. Hum sends nothing.', open)}
${part('waiting', 'Asked, waiting', 'Somebody has asked. Please don’t ask again until the answer comes.', waiting)}
${part('out', 'What came out, because somebody asked', 'These figures were in an office’s files until a person asked for them. Some are large, some are tiny. Hum takes them as they come.', out)}
${part('no', 'Refused, or no record', 'A refusal is an answer too. So is “we don’t keep that”.', no)}
<h2 id="how">How it works</h2>
<ul class="plain">
<li><b>One request for each number.</b> When somebody has asked, the letter goes away until the answer comes. Offices have few people, and ten copies of one question help nobody.</li>
<li><b>You send it, in your own name.</b> Most laws ask for a real name. On a public request site, your name is usually public too. If you don’t want that, write to the office directly.</li>
<li><b>What counts as an answer:</b> a document on the office’s own site, or the request on a public request site. A picture of a letter is not enough.</li>
<li><b>Hum takes no side.</b> A figure that makes data centres look good counts the same as one that doesn’t.</li>
<li><b>Hum is not a lawyer.</b> The rules here were read on official pages on the dates shown. Rules change.</li></ul>
<h2>Do you work for one of these offices, or for a data centre?</h2>
<p>If the figure is already public, or you can publish it, <a href="${REPO}/issues/new" rel="noopener noreferrer">tell Hum where it is</a>. It goes up with your own explanation next to it.</p>
</article>`;
}

/** On an answer's page: the figure it is missing, and the way to ask. '' when there is none. */
export function missingLine(slug: string, src: AnswersSource): string {
  const m = missingFor(slug, src).find((x) => x.status === 'open' || x.status === 'waiting');
  return m ? `<p class="mi-line"><a href="${missingUrl(m.id)}">${m.status === 'open' ? 'You can ask for a number that is missing here' : 'Somebody has asked for a number that is missing here'}</a></p>` : '';
}
