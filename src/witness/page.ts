// /witness ("What the sources said, and when"): the page, and the file its browser check loads (public/data/witness.json).
// Every count and date comes from data/witness/, which only the weekly check writes.
import { esc } from '../answers/render';
import { day, type QuoteRow } from '../how/sources';
import { covered, LATE_DAYS, type Checkpoint, type Line, type Witness, type WitnessEvent } from './log';

export const WITNESS_PATH = '/witness';
const REPO = 'https://github.com/kumarganduri/humearth';
export interface Signed extends Checkpoint { signed: string | null }
export interface WitnessFile { checkpoints: Signed[]; lines: Line[]; titles: string[] }

export function witnessFile(w: Witness, signed: (string | null)[], words: Map<string, QuoteRow>): WitnessFile {
  const rows = w.lines.map((l) => words.get(`${l.url}\n${l.q}`));
  return { checkpoints: w.checkpoints.map((c, i) => ({ ...c, signed: signed[i] ?? null })), lines: w.lines, titles: rows.map((r, i) => r?.title ?? new URL(w.lines[i]!.url).hostname) };
}

const n0 = (x: number) => x.toLocaleString('en-US');
const KIND: Record<Exclude<WitnessEvent['kind'], 'first'>, string> = { changed: 'The words changed', gone: 'The words are gone', back: 'The words are back', dropped: 'Hum stopped quoting this' };

function eventHtml(e: WitnessEvent, words: Map<string, QuoteRow>): string {
  const r = words.get(`${e.url}\n${e.q}`), kind = KIND[e.kind as keyof typeof KIND];
  return `<li class="wi-event"><h3>${esc(kind)} <span class="muted">${esc(day(e.date))}</span></h3>
<p><a href="${esc(e.url)}" rel="noopener noreferrer">${esc(r?.title ?? new URL(e.url).hostname)}</a></p>
${e.was ? `<p><b>${e.kind === 'back' || e.kind === 'dropped' ? 'The words' : 'Before'}</b> <q>${esc(e.was)}</q></p>` : ''}${e.now ? `<p><b>The nearest words there now</b> <q>${esc(e.now)}</q></p>` : ''}
${r?.used.length ? `<p class="muted">Used in: ${r.used.map((u) => `<a href="${esc(u.href)}">${esc(u.label)}</a>`).join(', ')}</p>` : ''}</li>`;
}

export function witnessBody(f: WitnessFile, events: WitnessEvent[], words: Map<string, QuoteRow>, start: number, today: string): string {
  const last = f.checkpoints.at(-1)!, first = f.checkpoints[0]!, many = f.checkpoints.length > 1, told = events.filter((e) => e.kind !== 'first' && e.kind !== 'dropped').reverse(), dropped = events.filter((e) => e.kind === 'dropped').reverse(), cover = covered(f.checkpoints, f.checkpoints.map((x) => x.signed), today);
  const n = (...s: Line['seen'][]) => f.lines.filter((l) => s.includes(l.seen)).length;
  const c = (x: Signed) => `<tr><td>${x.n}</td><td>${esc(day(x.date))}</td><td>${n0(x.count)}</td><td><code>${x.id.slice(0, 16)}…</code></td><td>${((k) => (k.by ? `${esc(day(k.by.slice(0, 10)))}, ${k.by.slice(11, 16)} UTC${k.late ? ` (more than ${LATE_DAYS} days late, so it says little about that day)` : ''}` : 'Not yet'))(cover[x.n - 1]!)}</td></tr>`;
  return `<article class="answer about witness">
<h1>What the sources said, and when</h1>
<p class="lede">Web pages change, and nobody tells you. So a script opens the pages Hum quotes every week, and writes down whether the words are still there. That record only grows. Rewrite an old entry, and it no longer matches the fingerprint an outside clock signed that week.</p>
<dl class="fresh-sum">
<div><dt>${many ? 'Checks so far' : 'First check'}</dt><dd>${many ? `<span class="num">${f.checkpoints.length}</span> since ${esc(day(first.date))}` : esc(day(first.date))}</dd></div>
<div><dt>Quotes in the last check</dt><dd><span class="num">${n0(last.count)}</span></dd></div>
<div><dt>Still there, word for word</dt><dd><span class="num">${n0(n('found'))}</span></dd></div>
<div><dt>Changed or gone</dt><dd><span class="num">${n0(n('changed', 'missing'))}</span></dd></div>
<div><dt>Couldn’t be read</dt><dd><span class="num">${n0(n('down'))}</span> because the site was down or turns scripts away</dd></div>
<div><dt>Saved copies</dt><dd><span class="num">${n0(n('saved'))}</span> that never change, so they aren’t opened again</dd></div>
</dl>

<section class="wi-try" id="try" aria-labelledby="try-h">
<h2 id="try-h">Try to cheat</h2>
<p>These are the words of one source. Check them, then change a single letter or number, and check again. Your own browser does the sums. Only the shape of quote marks, dashes and spaces doesn’t count.</p>
<noscript><p>This part needs JavaScript. You can still <a href="#audit">check the whole record yourself</a>.</p></noscript>
<div class="js-only">
<p class="wi-pick"><label for="wi-find">Another source</label> <input id="wi-find" type="search" autocomplete="off" placeholder="Try Google, Ireland or water" /></p>
<ul id="wi-hits" class="wi-hits" hidden></ul>
<p id="wi-from"><a href="${esc(f.lines[start]!.url)}" rel="noopener noreferrer">${esc(f.titles[start]!)}</a></p>
<label for="wi-words" class="wi-label">The words</label>
<textarea id="wi-words" rows="4" spellcheck="false" data-line="${start}">${esc(f.lines[start]!.words)}</textarea>
<p class="wi-do"><button type="button" class="btn solid" id="wi-check">Check these words</button> <button type="button" class="btn" id="wi-reset" hidden>Put the words back</button></p>
<div id="wi-out" class="wi-out" hidden></div>
<p class="sr-only" id="wi-say" role="status"></p>
</div>
</section>

<h2>What changed (${told.length})</h2>
${told.length ? `<ul class="wi-events">${told.map((e) => eventHtml(e, words)).join('')}</ul>` : `<p>Nothing yet. ${many ? '' : 'The record has just begun. '}When a source rewords or removes something Hum quotes, the old words and the new ones will stand here side by side.</p>`}

${dropped.length ? `<details class="wi-dropped"><summary>Quotes Hum no longer uses (${dropped.length})</summary><p>Hum found a better source, or the source itself changed. The old words stay in the record.</p><ul class="wi-events">${dropped.map((e) => eventHtml(e, words)).join('')}</ul></details>` : ''}
<h2>Every check</h2>
<div class="wi-table" role="region" aria-label="Every check" tabindex="0"><table><thead><tr><th scope="col">Check</th><th scope="col">Day</th><th scope="col">Quotes</th><th scope="col">Its fingerprint</th><th scope="col">Signed by an outside clock</th></tr></thead><tbody>${[...f.checkpoints].reverse().map(c).join('')}</tbody></table></div>

<h2>How it works</h2>
<ul class="plain">
<li><b>Every quote gets a fingerprint:</b> a long number worked out from its words. Change one letter and the number is completely different.</li>
<li><b>All the fingerprints of one check are combined into one.</b> It also covers the dates, and the list of what changed.</li>
<li><b>Each check carries the fingerprint of the one before.</b> Changing an old check would break every check after it.</li>
<li><b>An outside clock signs each check.</b> <a href="https://freetsa.org/" rel="noopener noreferrer">FreeTSA</a>, which has nothing to do with Hum, signs the fingerprint and the time. So Hum can’t write a check today and say it is old. FreeTSA gets the fingerprint only.</li></ul>

<h2>What it can’t show</h2>
<ul class="plain">
<li><b>That a source is right.</b> Only what its page said.</li>
<li><b>What a page said before ${esc(day(first.date))}.</b> The record starts there. Older days are Hum’s own notes of when a quote was read.</li>
<li><b>Pages that turn scripts away.</b> Hum doesn’t trick them. Those quotes are read again by hand, and the record says they couldn’t be checked.</li>
<li><b>What other visitors saw.</b> A site can show different words to different people.</li>
<li><b>The signature itself, in your browser.</b> The box above checks the words against the record Hum sends you. To check the signatures too, use the command below.</li>
<li><b>A missing newest check.</b> If Hum quietly removed its latest one, only somebody who kept its fingerprint could tell.</li>
<li><b>That Hum’s script was honest on the day.</b> The clock proves when a check was written, not that it was true. For that, open the source’s page yourself.</li></ul>

<h2 id="audit">Check the whole record</h2>
<p>Everything is <a href="${REPO}/tree/main/data/witness" rel="noopener noreferrer">in Hum’s public code</a>, with the signed time stamps. In a copy of it, run:</p>
<pre class="wi-code" tabindex="0"><code>npm ci
npm run witness:check</code></pre>
<p>Want to hold Hum to it? Keep a copy of the newest fingerprint, <code class="wi-id">${last.id}</code>. If it ever disappears from this list, something was rewritten, and you can prove it. <a href="/sources">What the last weekly check found</a> · <a href="/data/witness.json">The record as a file</a></p>
</article>`;
}
