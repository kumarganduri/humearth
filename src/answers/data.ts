// /open-data ("Use Hum's data") with its two downloads, and /corrections. Pure strings, written by build-data.
//
//   answers.source.json ──answersCsv──> public/data/answers.csv   (one row for each answer)
//   every *.source.json ──quoteRows (src/how/sources.ts)──sourcesCsv──> public/data/sources.csv   (one row for each quote)
//   answers.source.json corrections ──correctionsBody──> /corrections, and correctionNote on the answer it names

import type { QuoteRow } from '../how/sources';
import { correctionsSorted, dateWords, esc, SITE } from './render';
import type { Answer, AnswersSource, Correction } from './types';

/** One CSV file (RFC 4180): every cell quoted when it needs it, quotes doubled, lines ended with CRLF. */
export function csv(rows: string[][]): string {
  const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const VERDICT: Record<string, string> = { YES: 'True', PARTLY: 'Partly true', NO: 'False', 'NOBODY KNOWS': 'Nobody knows' };
const lastChecked = (a: Answer, src: AnswersSource) => a.cites.map((k) => src.sources[k]!.retrieved).sort().at(-1) ?? '';

export const ANSWERS_CSV_HEAD = ['url', 'question', 'verdict', 'short_answer', 'in_plain_words', 'topic', 'added', 'sources_last_checked'];

/** Every answer, one row each, in the file's order. `verdict` is empty for a how-much question. */
export function answersCsv(src: AnswersSource): string {
  return csv([ANSWERS_CSV_HEAD, ...src.answers.map((a) => [`${SITE}/q/${a.slug}`, a.q, a.stamp ? VERDICT[a.stamp]! : '', a.result, a.plain, a.cat, a.added, lastChecked(a, src)])]);
}

export const SOURCES_CSV_HEAD = ['publisher', 'url', 'quote', 'last_checked', 'used_in'];

/** Every quote Hum cites, one row each: who published it, the link, the words, the day they were checked, where Hum uses them. */
export function sourcesCsv(rows: QuoteRow[]): string {
  const abs = (href: string) => (href.startsWith('/') ? SITE + href : href);
  return csv([SOURCES_CSV_HEAD, ...rows.map((r) => [r.title, r.url, r.quote, r.retrieved ?? '', [...new Set(r.used.map((u) => abs(u.href)))].join(' ')])]);
}

/** /open-data: what there is to download, what you may do with it, and what to keep in mind. */
export function dataBody(src: AnswersSource, n: { quotes: number; pages: number }, repo: string): string {
  const file = (href: string, name: string, kind: string, sub: string) => `<li><a href="${href}"${kind === 'CSV' ? ' download' : ''}><span>${esc(name)}</span><span class="s">${kind}</span><span class="sub">${esc(sub)}</span></a></li>`;
  return `<article class="answer about">
<h1>Use Hum’s data</h1>
<p class="lede">Everything behind Hum is open: the answers, every quote and where it came from. Take it, check it, build on it.</p>
<h2>Download</h2>
<ul class="rows">
${file('/data/answers.csv', `Every answer (${src.answers.length})`, 'CSV', 'The question, Hum’s verdict, the short answer, the day it was added and the day its sources were last checked. Opens in any spreadsheet.')}
${file('/data/sources.csv', `Every quote (${n.quotes.toLocaleString('en-US')}, from ${n.pages.toLocaleString('en-US')} pages)`, 'CSV', 'Who published it, the link, the words quoted, the day they were checked, and where Hum uses them.')}
${file('/data/sums.csv', `Every sum (${Object.keys(src.calcs).length})`, 'CSV', 'Each sum Hum does, its arithmetic and result, anything it assumes, and the answers that use it.')}
${file('/data/answers.json', 'The answers in full', 'JSON', 'What the site itself loads: each answer with its text, its figures and when the file was built.')}
${file('/data/constants.json', 'What one use takes', 'JSON', 'One question, picture and short video; water and CO₂ for each kWh. Each with a low, a middle and a high.')}
${file('/data/series.json', 'Data centres year by year', 'JSON', 'Electricity and CO₂ as published, with the years in between marked as worked out by Hum.')}
${file('/data/countries.json', 'Countries to compare with', 'JSON', 'Each country’s electricity use, copied from a named dataset.')}
${file('/data/hubs.json', 'The biggest data-centre hubs', 'JSON', 'Where they are and how big, with each source.')}
</ul>
<h2>What you may do with it</h2>
<p>Hum’s own work (the code, the answers and the sums) is under the <a href="${repo}/blob/main/LICENSE" rel="noopener noreferrer">MIT licence</a>: use it, copy it and change it, and keep the licence notice. The quotes are other people’s words. Each one stays with its publisher and its link.</p>
<h2>How to credit it</h2>
<p>For a number, name the original source first; Hum is where you found it. For Hum’s own verdict or sum, link the answer’s page. Every answer has the wording under “Cite this”.</p>
<h2>Before you rely on a number</h2>
<ul class="plain">
<li>Most figures are a range. Use the low and the high, not only the middle.</li>
<li>A company’s figure about itself is labelled as such on the answer’s page. Nobody outside has checked it.</li>
<li>The files change when a source does. Note the day you downloaded them; <a href="/new">What’s new</a> and <a href="/corrections">Corrections</a> say what has changed.</li>
<li>The weekly script can’t open every page. <a href="/sources">The weekly source check</a> shows which quotes it found and which pages refused it.</li>
</ul>
<p>The source files, with their full history: <a href="${repo}/tree/main/data/sources" rel="noopener noreferrer">data/sources on GitHub</a>.</p>
</article>`;
}

function whereHtml(c: Correction, src: AnswersSource): string {
  if (c.slug) return `<a href="/q/${c.slug}">${esc(src.answers.find((a) => a.slug === c.slug)?.q ?? c.slug)}</a>`;
  return `<a href="${esc(c.page!)}">${esc(c.pageName!)}</a>`;
}

/** /corrections: what counts as a correction, and the list. */
export function correctionsBody(src: AnswersSource, repo: string): string {
  const list = correctionsSorted(src);
  const items = list.map((c) => `<li><p class="when"><span class="num">${dateWords(c.date)}</span> · ${whereHtml(c, src)}</p><p>${esc(c.text)}</p></li>`).join('');
  return `<article class="answer about">
<h1>Corrections</h1>
<p class="lede">When Hum gets something wrong, it is fixed and listed here: the day, what was wrong, and what the site says now.</p>
<h2>What goes on this list</h2>
<ul class="plain">
<li><b>Listed here:</b> a wrong number, verdict or statement that was on the site.</li>
<li><b>Listed on How we know:</b> a figure that changed because its source published a new one. <a href="/how-we-know.html#changes">We changed our numbers</a>.</li>
<li><b>Not listed:</b> spelling, layout, and a link that moved while its quote stayed the same. Those are in <a href="${repo}/commits/main" rel="noopener noreferrer">the public history on GitHub</a>.</li>
</ul>
<h2>The list</h2>
${list.length ? `<ol class="corrections">${items}</ol>
<p class="muted">The list begins on ${dateWords(list.at(-1)!.date)}. Anything changed before that is in the public history on GitHub.</p>` : '<p>Nothing is on the list yet.</p>'}
<h2>Seen a mistake?</h2>
<p><a href="${repo}/issues/new" rel="noopener noreferrer">Report it on GitHub</a>, with the page and what looks wrong.</p>
</article>`;
}
