// /sources: "The weekly source check". Pure strings, built by build-data from the weekly check's results
// (data/freshness.json, committed by .github/workflows/freshness.yml) and the source files themselves.
//
//   data/sources/*.source.json ──collectQuotes──> every quote Hum relies on (the same list the check reads)
//   data/freshness.json ─────────────────────────> this week's status for each (found / changed / missing / down / saved)
//      joined on (where, url) ──> needs another look · couldn't be read · every page, with what uses it
//
// A quote added since the last check shows as "added since the check", never as found.

import { forecastCites, FORECASTS_PATH } from '../answers/forecasts';
import { promiseCites, PROMISES_PATH } from '../answers/promises';
import { traceCites, TRACED_PATH } from '../answers/traced';
import { europeCites, EUROPE_PATH } from '../answers/europe';
import { stateCites, STATES_PATH } from '../answers/states';
import { ARCHIVE_REFUSED, collectQuotes, DOWN_WEEKS, HAND_DAYS, handDue, refusesScript, type FreshnessFile, type Status } from '../../scripts/lib/freshness';
import { LIGHTER_CITES, LIGHTER_PATH } from '../answers/lighter';
import { MISSING_PATH, missingCites } from '../answers/missing';
import type { AnswersSource } from '../answers/types';
import { esc } from '../present/format';

export type Shown = Status | 'new';
export interface Used { href: string; label: string }
export interface QuoteRow { where: string; url: string; quote: string; status: Shown; note?: string; title: string; retrieved?: string; used: Used[] }

const REPO = 'https://github.com/kumarganduri/humearth';
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** The value at a path like `values.textPromptWh.sources[0]` or `hubs[3]`. */
function at(root: unknown, path: string): unknown {
  let x = root;
  for (const part of path.match(/[^.[\]]+/g) ?? []) x = isObj(x) || Array.isArray(x) ? (x as Record<string, unknown>)[part] : undefined;
  return x;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m! - 1]} ${y}`; };

/** Who said it, what Hum uses it for, and the date its quote was last checked on the page before it went in. */
export function describe(where: string, files: Record<string, unknown>): { title: string; retrieved?: string; used: Used[] } {
  const [file, rest = ''] = where.split(':');
  const path = rest.replace(/#\d+$/, '');
  const src = at(files[file!], path) as Record<string, unknown> | undefined;
  const retrieved = typeof src?.retrieved === 'string' ? src.retrieved : undefined;
  if (file === 'answers') {
    const a = files.answers as AnswersSource;
    const id = path.replace(/^sources\./, '');
    const used: Used[] = a.answers.filter((x) => x.cites.includes(id)).map((x) => ({ href: `/q/${x.slug}`, label: x.q }));
    if (a.ladder.some((r) => r.source === id)) used.push({ href: '/#zoom', label: 'The size ladder on the front page' });
    if (a.water && (a.water.sites.source === id || a.water.yardsticks.some((y) => y.source === id))) used.push({ href: '/convert', label: 'What does that number mean? (water)' });
    if (a.co2?.yardsticks.some((y) => y.source === id)) used.push({ href: '/convert', label: 'What does that number mean? (CO₂)' });
    if (missingCites(a).has(id)) used.push({ href: MISSING_PATH, label: 'The missing numbers' });
    if (forecastCites(a).has(id)) used.push({ href: FORECASTS_PATH, label: 'Forecasts, marked' });
    if (promiseCites(a).has(id)) used.push({ href: PROMISES_PATH, label: 'Promises, with dates' });
    if (stateCites(a).has(id)) used.push({ href: STATES_PATH, label: 'Data centres in your US state' });
    if (europeCites(a).has(id)) used.push({ href: EUROPE_PATH, label: 'Data centres in Europe, country by country' });
    if (traceCites(a).has(id)) used.push({ href: TRACED_PATH, label: 'Where did that number come from?' });
    if (LIGHTER_CITES.has(id)) used.push({ href: LIGHTER_PATH, label: 'Use AI with less energy' });
    // A home's second source (the conversion table behind its sum) is named after the first: home_ca, home_ca_2.
    if ((a.homes ?? []).some((h) => h.source === id || id.startsWith(`${h.source}_`))) used.push({ href: '/your-ai-year', label: 'Homes by country (front page, answers and Your year of AI)' });
    return { title: a.sources[id]?.publisher ?? id, retrieved, used };
  }
  // The other files: the thing the source backs is the object holding its `sources` list.
  const owner = at(files[file!], path.replace(/\.sources\[\d+\]$/, '')) as Record<string, unknown> | undefined;
  const name = String(owner?.label ?? owner?.name ?? owner?.title ?? '');
  const label = typeof src?.label === 'string' ? src.label : '';
  const title = label.split(/[:“"]/)[0]!.trim() || name;
  const HOW: Record<string, [string, string]> = {
    constants: ['/how-we-know#numbers', name],
    series: ['/how-we-know#growth', path.includes('co2') ? 'Data centres’ CO₂, year by year' : 'Data centres’ electricity, year by year'],
    grids: ['/how-we-know#grids', `Grid: ${name}`],
    hubs: ['/earth', `Data-centre hub: ${name}`],
    impacts: [path.startsWith('practices') ? '/how-we-know#claims' : '/how-we-know#cases', name],
  };
  const [href, what] = HOW[file!] ?? ['/how-we-know', name];
  return { title, retrieved, used: [{ href, label: what || 'How we know' }] };
}

/** Every quote, joined with this week's result. */
export function quoteRows(files: Record<string, unknown>, fresh: FreshnessFile | null): QuoteRow[] {
  const result = new Map((fresh?.results ?? []).map((r) => [`${r.where}\n${r.url}`, r]));
  return collectQuotes(files).map((q) => {
    const r = result.get(`${q.where}\n${q.url}`);
    return { where: q.where, url: q.url, quote: q.quote, status: r?.status ?? 'new', ...(r?.note ? { note: r.note } : {}), ...describe(q.where, files) };
  });
}

const WORD: Record<Shown, [icon: string, word: string]> = {
  found: ['✓', 'Found'],
  changed: ['~', 'Reworded'],
  missing: ['✕', 'Not found'],
  down: ['?', 'Couldn’t read'],
  new: ['+', 'Added since the check'],
  saved: ['=', 'Saved copy'],
};
const RANK: Shown[] = ['missing', 'changed', 'down', 'new', 'saved', 'found'];
const badge = (s: Shown) => `<span class="fs fs-${s}"><span aria-hidden="true">${WORD[s][0]}</span> ${WORD[s][1]}</span>`;
const host = (url: string) => new URL(url).hostname.replace(/^www\./, '');

function usedHtml(used: Used[], max = 3): string {
  const seen = new Map(used.map((u) => [u.href, u]));
  const list = [...seen.values()];
  if (!list.length) return '';
  const shown = list.slice(0, max).map((u) => `<a href="${esc(u.href)}">${esc(u.label)}</a>`).join('; ');
  return `<span class="used">Used in: ${shown}${list.length > max ? `; and ${list.length - max} more` : ''}</span>`;
}

/** Why a page couldn't be read, in plain words, from the check's own note ("HTTP 403; …"). */
export function whyDown(note = ''): string {
  const [first = '', ...rest] = note.split('; ');
  const code = first.match(/HTTP (\d{3})/)?.[1];
  const why = /bot check|consent or bot page/.test(first) ? 'The site showed the check a cookie or bot page instead of the article'
    : code === '401' || code === '403' || code === '429' ? `The site refused the automated check (HTTP ${code})`
    : code === '404' || code === '410' ? `The page wasn’t there (HTTP ${code})`
    : code ? `The site had an error (HTTP ${code})`
    : first === 'timed out' ? 'The page took too long to load'
    : 'The page didn’t load';
  return `${why}${rest.join('; ') === ARCHIVE_REFUSED ? ', and the Internet Archive isn’t letting the check in this week' : ''}.`;
}

function quoteItem(r: QuoteRow): string {
  const q = r.quote.length > 220 ? `${r.quote.slice(0, 220)}…` : r.quote;
  return `<li class="fq">${badge(r.status)}<p><a href="${esc(r.url)}" rel="noopener noreferrer">${esc(r.title)}</a> <span class="muted">(${esc(host(r.url))})</span></p><blockquote>“${esc(q)}”</blockquote>${r.status === 'down' ? `<p class="muted">${esc(whyDown(r.note))}${r.retrieved ? ` Last read on the page itself on ${esc(day(r.retrieved))}.` : ''}</p>` : r.note ? `<p class="muted">${esc(r.note)}</p>` : ''}${usedHtml(r.used)}</li>`;
}

/** The page body (inside pageShell). */
export function sourcesBody(rows: QuoteRow[], fresh: FreshnessFile | null): string {
  const n = (s: Shown) => rows.filter((r) => r.status === s).length;
  const pages = new Map<string, QuoteRow[]>();
  for (const r of rows) pages.set(r.url, [...(pages.get(r.url) ?? []), r]);
  const needs = rows.filter((r) => r.status === 'missing' || r.status === 'changed');
  const down = rows.filter((r) => r.status === 'down');
  const refused = down.filter((r) => refusesScript(r.note));
  const due = fresh ? refused.filter((r) => handDue(r.retrieved, fresh.checkedOn)) : [];
  const added = rows.filter((r) => r.status === 'new');
  const when = fresh ? day(fresh.checkedOn) : null;

  const pageRows = [...pages.entries()]
    .sort(([a], [b]) => (host(a) < host(b) ? -1 : host(a) > host(b) ? 1 : a < b ? -1 : 1))
    .map(([url, qs]) => {
      const worst = RANK.find((s) => qs.some((q) => q.status === s))!;
      const read = qs.map((q) => q.retrieved).filter(Boolean).sort().at(-1);
      return `<li class="fp">${fresh ? badge(worst) : ''}<p><a href="${esc(url)}" rel="noopener noreferrer">${esc(qs[0]!.title)}</a> <span class="muted">${esc(host(url))} · ${qs.length} ${qs.length === 1 ? 'quote' : 'quotes'}${read ? ` · added or re-checked ${esc(day(read))}` : ''}</span></p>${usedHtml(qs.flatMap((q) => q.used))}</li>`;
    })
    .join('');

  // Woken by src/sources.ts: who published it, the site, or the answer that uses it.
  const finder = '<p class="js-only sr-find"><label for="sr-q">Find a source</label> <input id="sr-q" type="search" maxlength="60" autocomplete="off" placeholder="IEA, eia.gov or Ohio" aria-controls="sr-list"></p><p class="muted" id="sr-n" role="status"></p>';
  return `<article class="answer sources-page" aria-labelledby="src-h">
<h1 id="src-h">The weekly source check</h1>
<p class="lede">The numbers on Hum come from quotes checked on the source’s own page before they go in. Every week a script tries to open each of those pages again and looks for each quote, word for word. Some sites don’t let it in, and this page says which.${when ? ` This is what it found on ${esc(when)}.` : ' The first weekly result will appear here after the next check.'}</p>
${fresh ? `<dl class="fresh-sum">
<div><dt>${badge('found')}</dt><dd><span class="num">${n('found')}</span> quotes still on their page, word for word</dd></div>
<div><dt>${badge('changed')}</dt><dd><span class="num">${n('changed')}</span> reworded, or the numbers are there in another order</dd></div>
<div><dt>${badge('missing')}</dt><dd><span class="num">${n('missing')}</span> not found on the page</dd></div>
<div><dt>${badge('down')}</dt><dd><span class="num">${n('down')}</span> on pages that couldn’t be read this week</dd></div>
<div><dt>${badge('saved')}</dt><dd><span class="num">${n('saved')}</span> on a saved copy from a fixed date, so there’s nothing new to check</dd></div>
${added.length ? `<div><dt>${badge('new')}</dt><dd><span class="num">${added.length}</span> added since the check, each checked on its page when it went in</dd></div>` : ''}
</dl>
<p class="muted">${rows.length} quotes on ${pages.size} pages. <a href="${REPO}/blob/main/scripts/lib/freshness.ts" rel="noopener noreferrer">The check’s code</a> and <a href="${REPO}/blob/main/data/freshness.json" rel="noopener noreferrer">its raw results</a> are public.</p>

<h2>Needs another look (${needs.length})</h2>
${needs.length ? `<p>These are the pages to re-read. If the source changed its figure, Hum’s number changes too, and the answers that use it say so. If the page only moved, the link is updated. <a href="${REPO}/issues?q=label%3Afreshness" rel="noopener noreferrer">The open list is on GitHub</a>.</p><ul class="fresh-list">${needs.sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status)).map(quoteItem).join('')}</ul>` : '<p>Nothing this week: every page that could be read still has its quote.</p>'}

<h2>Couldn’t be read this week (${down.length})</h2>
<p>Some sites refuse automated checks, and some were down when it ran. The check then asks the Internet Archive for a recent copy. If the Archive refuses too, the check stops asking for the rest of that run.</p>
<ul class="plain">
<li><b>The site refused the check</b> (${refused.length} of the ${down.length}): that says nothing about the quote, so the quote is read again on the page itself instead. A quote goes on the list to re-read once it was last read more than ${HAND_DAYS} days ago. ${due.length === 0 ? 'None is due this week.' : `${due.length} ${due.length === 1 ? 'is' : 'are'} due this week.`}</li>
<li><b>The page was down, gone or too slow</b> (${down.length - refused.length}): if that lasts ${DOWN_WEEKS} weeks in a row, it goes on the list to look at again. Some pages fail only for the script and open in a browser: once the quote has been read there, it stays off the list for ${HAND_DAYS} days.</li>
</ul>
${down.length ? `<details><summary>Show the ${down.length} quotes</summary><ul class="fresh-list">${down.map(quoteItem).join('')}</ul></details>` : ''}

<h2>Every page Hum quotes (${pages.size})</h2>
<p class="muted">The worst result on each page, how many of Hum’s quotes it holds, and when they were added or last read on the page.</p>
${finder}<details class="fresh-pages"><summary>Show all ${pages.size} pages</summary><ul class="fresh-list" id="sr-list">${pageRows}</ul></details>

` : `<p>The list of every page is below; each quote’s status appears after the first weekly check.</p>
<h2>Every page Hum quotes (${pages.size})</h2>
${finder}<details class="fresh-pages"><summary>Show all ${pages.size} pages</summary><ul class="fresh-list" id="sr-list">${pageRows}</ul></details>

`}
<h2>How the check works</h2>
<ul class="plain">
<li><b>Found</b>: the quote is on the page, letter for letter (spacing, curly quotes and dashes aside).</li>
<li><b>Reworded</b>: not word for word, but most of its words are there together, or every number in it is. It gets another look before Hum calls it gone.</li>
<li><b>Not found</b>: neither. The source may have changed or removed the figure.</li>
<li><b>Couldn’t read</b>: the page was down, blocked the download, or showed a cookie or bot page instead of the article. Each of these quotes shows the day it was last read on the page.</li>
<li><b>Saved copy</b>: Hum quotes the Internet Archive’s copy of the page, captured on a fixed date. The quote was checked on it when it went in, and the script doesn’t download it again.</li>
<li>The country figures are checked a different way: every build downloads the dataset again and compares every row.</li>
</ul>
<p>More on the method: <a href="/how-we-know">How we know</a>. Found a quote that no longer says what Hum says it does? <a href="${REPO}/issues/new" rel="noopener noreferrer">Tell us on GitHub</a>.</p>
</article>`;
}
