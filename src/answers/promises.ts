// /promises ("Promises, with dates"): who said what would happen, by when, and what happened when the day came. Pure.
//
//   answers.source.json `promises` ──validatePromises (schema.ts)──> no quote, no date or no evidence: the build stops
//      open ──its day comes──> "due": the page says so by itself (the site is built every day), the weekly check lists it
//      kept · late · missed · changed · dropped      only with a source that says so
//      no-word      the day has passed and Hum found nothing either way
//
// No side and no score: Hum chose these, so a share of them kept would mean nothing.

import { answerUrl, dateWords, esc } from './render';
import type { AnswersSource, PromiseEntry, PromiseKind, PromiseStatus } from './types';

export const PROMISES_PATH = '/promises';
export const CALENDAR = '/promises.ics';
const SITE = 'https://humearth.org';
export const promiseUrl = (id: string) => `${PROMISES_PATH}#${id}`;

export const OUTCOMES: Record<PromiseStatus, [icon: string, word: string, means: string]> = {
  open: ['○', 'Still to come', ''],
  kept: ['✓', 'Done', 'a source says it happened, by the date'],
  late: ['◐', 'Done, late', 'it happened after the date'],
  missed: ['✕', 'Not done by the date', 'a source says it hadn’t happened by then'],
  changed: ['→', 'Changed, or in doubt', 'whoever said it moved the date, changed what was promised, or says it is thinking again'],
  dropped: ['–', 'Dropped', 'whoever said it says it won’t happen'],
  'no-word': ['?', 'No word', 'the date has passed, and Hum found nothing either way'],
};
export const KINDS: Record<PromiseKind, string> = { promise: 'Said it would happen', goal: 'Set as a goal', rule: 'Set by law or a rule', order: 'Ordered by an authority', forecast: 'A forecast, not a promise' };

const all = (src: AnswersSource) => src.promises ?? [];
/** Every source the page quotes, so /sources and sources.csv can say it is used here. */
export const promiseCites = (src: AnswersSource): Set<string> => new Set(all(src).flatMap((p) => p.cites));
export const promisesFor = (slug: string, src: AnswersSource): PromiseEntry[] => all(src).filter((p) => p.slug === slug);
export const isDue = (p: PromiseEntry, today: string) => p.status === 'open' && p.due < today;
/** Soonest first; the ones whose day has come and that nobody has settled are not among them. */
export const coming = (src: AnswersSource, today: string) => all(src).filter((p) => p.status === 'open' && !isDue(p, today)).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
export const due = (src: AnswersSource, today: string) => all(src).filter((p) => isDue(p, today)).sort((a, b) => a.due.localeCompare(b.due));
export const settled = (src: AnswersSource) => all(src).filter((p) => p.status !== 'open').sort((a, b) => (b.outcomeDate ?? b.due).localeCompare(a.outcomeDate ?? a.due) || a.id.localeCompare(b.id));

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = (d: string) => (d.length === 4 ? d : d.length === 7 ? `${MONTHS[Number(d.slice(5)) - 1]} ${d.slice(0, 4)}` : dateWords(d));

/** A date that moved points at its new one, and the new one back at the old. */
function follows(p: PromiseEntry, src: AnswersSource): string {
  const link = (x: PromiseEntry) => `<a href="#${x.id}">${esc(x.dueWords)}</a>`;
  const next = all(src).filter((x) => p.then?.includes(x.id)), before = all(src).filter((x) => x.then?.includes(p.id));
  return [next.length ? `<p class="pr-out"><b>${next.length > 1 ? 'The new dates' : 'The new date'}:</b> ${next.map(link).join('; ')}</p>` : '', before.length ? `<p class="pr-out"><b>The date before this one:</b> ${before.map(link).join('; ')}</p>` : ''].join('');
}

function card(p: PromiseEntry, src: AnswersSource, today: string): string {
  const late = isDue(p, today), [icon, word] = late ? ['!', 'The day has come'] : OUTCOMES[p.status], a = src.answers.find((x) => x.slug === p.slug)!;
  return `<li class="pr" id="${p.id}"><p class="pr-top"><span class="pr-st"><span aria-hidden="true">${icon}</span> ${esc(word)}</span><span>${esc(KINDS[p.kind])}</span></p>
<h3>${esc(p.who)}</h3>
<p class="pr-what">${esc(p.what)}</p>
<dl class="pr-dates"><div><dt>Said</dt><dd>${when(p.said)}</dd></div><div><dt>When</dt><dd>${esc(p.dueWords)}${p.status === 'open' && !late ? ` <span class="muted js-only" data-due="${p.due}"></span>` : ''}</dd></div>${p.outcomeDate ? `<div><dt>Known since</dt><dd>${when(p.outcomeDate)}</dd></div>` : ''}</dl>
${p.outcome ? `<p class="pr-out"><b>What happened:</b> ${esc(p.outcome)}</p>` : ''}${late ? '<p class="pr-out"><b>What happened:</b> Hum hasn’t settled this one yet. Know something? <a href="https://github.com/kumarganduri/humearth/issues/new" rel="noopener noreferrer">Tell Hum</a>.</p>' : ''}
${follows(p, src)}<details class="pr-more"><summary>Their words${p.watch && p.status === 'open' ? ', and what to look for' : ''}</summary><div>${p.cites.map((k) => { const s = src.sources[k]!; return `<blockquote><p>${esc(s.quote)}</p><footer><a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher)}</a>, read on ${dateWords(s.retrieved)}</footer></blockquote>`; }).join('')}${p.watch && p.status === 'open' ? `<p><b>What to look for:</b> ${esc(p.watch)}</p>` : ''}</div></details>
<p class="muted">Related: <a href="${answerUrl(a.slug)}">${esc(a.q)}</a></p></li>`;
}

export function promisesBody(src: AnswersSource, today: string): string {
  const next = coming(src, today), now = due(src, today), past = settled(src);
  const years = [...new Set(next.map((p) => p.due.slice(0, 4)))];
  const used = (Object.keys(OUTCOMES) as PromiseStatus[]).filter((s) => s !== 'open' && past.some((p) => p.status === s));
  return `<article class="answer about promises">
<h1>Promises, with dates</h1>
<p class="lede">Companies, power companies and governments say what will happen, and by when. The day comes, and often nobody looks. Hum writes down the words and the date, then what happened.</p>
<ul class="pr-count"><li><a href="#next"><b class="num">${next.length}</b> still to come</a></li>${now.length ? `<li><b class="num">${now.length}</b> whose day has come</li>` : ''}<li><a href="#past"><b class="num">${past.length}</b> settled, changed, or past their date</a></li></ul>
<h2>The next five dates</h2>
<ol class="pr-soon">${next.slice(0, 5).map((p) => `<li><a href="#${p.id}"><span class="num">${p.about ? 'about ' : ''}${dateWords(p.due)}</span> <b>${esc(p.who)}</b> <span>${esc(p.what)}</span></a></li>`).join('')}</ol>
<p><a class="btn solid" href="${CALENDAR}" download>Put the dates in your calendar</a></p>
<p class="muted">Or subscribe, and new dates arrive by themselves: give your calendar app this address: <span class="pr-url">${SITE}${CALENDAR}</span></p>
${now.length ? `<h2>The day has come (${now.length})</h2><ul class="pr-list">${now.map((p) => card(p, src, today)).join('')}</ul>` : ''}
<h2 id="past">Settled, changed, or past their date (${past.length})</h2>
<ul class="pr-list">${past.map((p) => card(p, src, today)).join('\n')}</ul>
<h2 id="next">Still to come (${next.length})</h2>
${years.map((y) => `<h3 class="pr-year">${y}</h3><ul class="pr-list">${next.filter((p) => p.due.startsWith(y)).map((p) => card(p, src, today)).join('\n')}</ul>`).join('\n')}
<h2>How Hum decides</h2>
<ul class="plain">
${used.map((s) => `<li><b>${OUTCOMES[s][1]}</b>: ${OUTCOMES[s][2]}.</li>`).join('\n')}
<li><b>A date with only a month, a quarter or a year</b> counts from its last day.</li>
<li><b>Hum never guesses why.</b> Plans change for good and bad reasons, and a date that moved is not a lie.</li></ul>
<h2>Please don’t count them up</h2>
<p>Hum chose these, mostly from its own answers. They are not a fair sample, so “how many were kept” says nothing about companies or governments as a whole. A promise that was kept belongs here as much as one that wasn’t.</p>
<p>Know one that is missing, or how one turned out? <a href="https://github.com/kumarganduri/humearth/issues/new" rel="noopener noreferrer">Tell Hum on GitHub</a>, with a link. See also <a href="/missing">the missing numbers</a> and <a href="/witness">what the sources said, and when</a>.</p>
</article>`;
}

// The calendar (RFC 5545): one whole-day event a date. Lines end in CRLF and hold at most 75 bytes.
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line: string): string {
  const enc = new TextEncoder(); let out = '', n = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (n + b > 75) { out += '\r\n '; n = 1; } out += ch; n += b; }
  return out;
}
const compact = (d: string) => d.replaceAll('-', '');
const nextDay = (d: string) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
export function calendarIcs(src: AnswersSource, today: string): string {
  const events = coming(src, today).flatMap((p) => ['BEGIN:VEVENT', `UID:${p.id}@humearth.org`, `DTSTAMP:${compact(today)}T000000Z`, `DTSTART;VALUE=DATE:${compact(p.due)}`, `DTEND;VALUE=DATE:${compact(nextDay(p.due))}`,
    `SUMMARY:${icsText(`${p.kind === 'forecast' ? 'Forecast due' : 'Due'}${p.about ? ' about now' : ''}: ${p.who}. ${p.what}`)}`, `DESCRIPTION:${icsText(`${p.what}\nBy: ${p.dueWords}.${p.watch ? `\nWhat to look for: ${p.watch}` : ''}\n${SITE}${promiseUrl(p.id)}`)}`, `URL:${SITE}${promiseUrl(p.id)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']);
  return `${['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hum//Promises with dates//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'NAME:Hum: promises with dates', 'X-WR-CALNAME:Hum: promises with dates', 'REFRESH-INTERVAL;VALUE=DURATION:P1D', ...events, 'END:VCALENDAR'].map(fold).join('\r\n')}\r\n`;
}
