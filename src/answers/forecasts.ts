// /forecasts ("Forecasts, marked"): what people said data centres would use by a year that has now come, and what was found. Pure.
//
//   answers.source.json `forecasts` ──validateForecasts (schema.ts)──> no quote for a number, no build
//   The mark is worked out here from the numbers (markOf), never typed: a forecast with a range is right when the outcome is
//   in it; one with a single number when the outcome is within CLOSE of it.
//
// No side: too high, too low and right count the same. No score, because Hum chose the entries.

import { dateWords, esc } from './render';
import type { AnswersSource, ForecastEntry } from './types';

export const FORECASTS_PATH = '/forecasts';
export const CLOSE = 0.15;
export type Mark = 'high' | 'low' | 'right' | 'unclear';
export const MARKS: Record<Mark, [icon: string, word: string]> = { high: ['▲', 'Too high'], low: ['▼', 'Too low'], right: ['✓', 'About right'], unclear: ['?', 'Can’t be compared fairly'] };

const all = (src: Pick<AnswersSource, 'forecasts'>) => src.forecasts ?? [];
export const forecastCites = (src: AnswersSource): Set<string> => new Set(all(src).flatMap((f) => f.cites));

/** Low and high of what was said and of what came: a single number is its own low and high. */
const span = (x: { low?: number; mid?: number; value?: number; high?: number }): [number, number] => { const v = [x.low, x.mid, x.value, x.high].filter((n): n is number => typeof n === 'number'); return [Math.min(...v), Math.max(...v)]; };
export function markOf(f: ForecastEntry): Mark {
  if (f.unfair) return 'unclear';
  if (f.saidSo) return f.saidSo.mark;
  let [lo, hi] = span(f); const [a, b] = span(f.actual);
  if (lo === hi) { lo *= 1 - CLOSE; hi *= 1 + CLOSE; }
  return a > hi ? 'low' : b < lo ? 'high' : 'right';
}
const n0 = (x: number) => x.toLocaleString('en-US', { maximumFractionDigits: x >= 100 ? 0 : 2 });
const unit = (f: ForecastEntry) => (f.unit === '%' ? '%' : ` ${f.unit}`);
const say = (x: { low?: number; mid?: number; value?: number; high?: number }, u: string) => { const [a, b] = span(x), m = x.mid ?? x.value; return a === b ? `${n0(a)}${u}` : `${n0(a)} to ${n0(b)}${u}${m !== undefined && m !== a && m !== b ? `, most likely ${n0(m)}` : ''}`; };
/** How far off, in everyday words. Null when it was right, or when the two can't be compared. */
export function howFar(f: ForecastEntry): string | null {
  const m = markOf(f); if (f.saidSo || f.noRatio || (m !== 'high' && m !== 'low')) return null;
  const [lo, hi] = span(f), [a, b] = span(f.actual), r = m === 'high' ? lo / b : a / hi, near = lo === hi ? '' : m === 'high' ? 'Even its lowest figure was ' : 'Even its highest figure was ';
  const times = r >= 1.95 ? `${n0(Number(r.toFixed(r < 10 ? 1 : 0)))} times` : null;
  if (m === 'high') return `${near || 'It was '}${times ? `${times} what came` : `${Math.round((r - 1) * 100)}% above what came`}.`;
  return `${near ? 'What came was ' : 'What came was '}${times ? `${times} ${near ? 'its highest figure' : 'the forecast'}` : `${Math.round((r - 1) * 100)}% above ${near ? 'its highest figure' : 'the forecast'}`}.`;
}

/** Both on one line from zero: a band (or a line) for what was said, a diamond for what came. A range with no best figure gets
 *  its two ends and no diamond: one in the middle would be a figure nobody published. */
export function lineHtml(f: ForecastEntry): string {
  const W = 600, y = 34, [lo, hi] = span(f), [a, b] = span(f.actual), max = Math.max(hi, b) * 1.06, x = (v: number) => Number(((v / max) * (W - 20) + 10).toFixed(1)), mid = f.mid ?? (lo === hi ? lo : undefined), av = f.actual.value ?? (a === b ? a : undefined);
  return `<svg class="fc-line" viewBox="0 0 ${W} 60" role="img" aria-label="${esc(`Said: ${say(f, unit(f))}. Came: ${say(f.actual, unit(f))}.`)}"><line class="axis" x1="10" x2="${W - 10}" y1="${y}" y2="${y}"/>${lo === hi ? '' : `<rect class="said" x="${x(lo)}" y="${y - 11}" width="${Math.max(3, x(hi) - x(lo)).toFixed(1)}" height="22" rx="3"/>`}${mid === undefined ? '' : `<line class="mid" x1="${x(mid)}" x2="${x(mid)}" y1="${y - 16}" y2="${y + 16}"/>`}${a === b ? '' : `<line class="came-range" x1="${x(a)}" x2="${x(b)}" y1="${y}" y2="${y}"/>`}${av === undefined ? [a, b].map((v) => `<line class="came-end" x1="${x(v)}" x2="${x(v)}" y1="${y - 9}" y2="${y + 9}"/>`).join('') : `<path class="came" d="M${x(av)} ${y - 10}l10 10-10 10-10-10z"/>`}</svg>`;
}

const when = (d: string) => (d.length === 4 ? d : d.length === 7 ? new Date(`${d}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : dateWords(d));
function card(f: ForecastEntry, src: AnswersSource): string {
  const [icon, word] = MARKS[markOf(f)], far = howFar(f);
  return `<li class="fc" id="${f.id}"><p class="fc-top"><span class="fc-mark"><span aria-hidden="true">${icon}</span> ${word}</span><span>${esc(f.place[0]!.toUpperCase() + f.place.slice(1))}, for ${f.for}</span></p>
<h3>${esc(f.who)}, ${when(f.said)}</h3>
<p>${esc(f.what)}</p>
${lineHtml(f)}
<dl class="fc-two"><div><dt><i class="fc-key said" aria-hidden="true"></i>Said</dt><dd class="num">${esc(say(f, unit(f)))}</dd></div><div><dt><i class="fc-key came" aria-hidden="true"></i>Came</dt><dd><span class="num">${esc(say(f.actual, unit(f)))}</span> <span class="muted">${esc(f.actual.by)}</span></dd></div></dl>
${far ? `<p>${esc(far)}</p>` : ''}${f.why ? `<p><b>Why:</b> ${esc(f.why)}</p>` : ''}${f.scope ? `<p class="muted"><b>Not quite the same thing:</b> ${esc(f.scope)}</p>` : ''}
<details><summary>The words and the sources</summary><div>${f.cites.map((k) => { const s = src.sources[k]!; return `<blockquote><p>${esc(s.quote)}</p><footer><a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher)}</a>, read on ${dateWords(s.retrieved)}</footer></blockquote>`; }).join('')}</div></details></li>`;
}

export function forecastsBody(src: AnswersSource): string {
  const list = [...all(src)].sort((a, b) => a.said.localeCompare(b.said) || a.for - b.for || a.id.localeCompare(b.id)) /* oldest first: read down, it is a history */, n = (m: Mark) => list.filter((f) => markOf(f) === m).length;
  return `<article class="answer about forecasts">
<h1>Forecasts, marked</h1>
<p class="lede">You keep hearing what data centres will use by 2030. Power plants are planned on those numbers. But people have made such forecasts for more than 25 years, and for many the year has come. This is what they said, next to what came.</p>
<ul class="fc-count"><li><b class="num">${n('high')}</b> too high</li><li><b class="num">${n('low')}</b> too low</li><li><b class="num">${n('right')}</b> about right</li>${n('unclear') ? `<li><b class="num">${n('unclear')}</b> can’t be compared fairly</li>` : ''}</ul>
<ol class="fc-list">${list.map((f) => card(f, src)).join('\n')}</ol>
<h2>How Hum marks them</h2>
<ul class="plain">
<li><b>A forecast with a range</b> was right if what came is inside it. <b>One with a single number</b> was right within ${CLOSE * 100}%.</li>
<li><b>“What came” is often an estimate too.</b> Few countries meter data centres. Each card says who worked it out.</li>
<li><b>A wrong forecast is not a lie.</b> Many come with “if nothing changes”, and then something did. Some were written to make it change.</li></ul>
<h2>Please don’t count them up</h2>
<p>Hum chose these, and famous misses are easier to find than quiet hits. So this doesn’t say how good forecasts are in general, or whether today’s are too high or too low. It shows how far off careful people can be, in both directions.</p>
<p>For the next one: <a href="/2030">what 2030 could look like</a>, and <a href="/promises">promises, with dates</a>. Know a forecast that belongs here? <a href="https://github.com/kumarganduri/humearth/issues/new" rel="noopener noreferrer">Tell Hum on GitHub</a>.</p>
</article>`;
}
