// npm run check:quotes [-- --issue] [-- --write]
// The freshness watch: downloads every page Hum quotes (HTML, PDF or .xlsx), checks each quote is still there, and
// reports. With --issue (the weekly GitHub Action) it updates one "Freshness watch" issue and the run summary;
// with --write it saves every result to data/freshness.json, which the site's /sources page is built from.
// It never fails the build over a source: a changed page is news for a person, not a broken site.

import type { AnswersSource } from '../src/answers/types';
import { fingerprint, witness, type Look } from '../src/witness/log';
import { nearest } from './lib/nearest';
import { dueMarkdown, dueSoon, NEWS_DAYS, newsMarkdown, overdue, unsearched, unsearchedMarkdown } from './lib/news';
import { sheetText } from './lib/sheet';
import { loadWitness, saveWitness, stamp } from './lib/witness-files';
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { archiveAgeDays, ARCHIVE_MAX_DAYS, ARCHIVE_REFUSED, freshnessFile, collectQuotes, decide, HAND_DAYS, dropRunningHeaders, htmlText, isSavedCopy, issueBody, lacksArticle, looksBlocked, matchQuote, readState, summaryMarkdown, type Result, type State } from './lib/freshness';

const UA = 'Mozilla/5.0 (compatible; HumFreshnessWatch/1.0; +https://humearth.org/how-we-know)';
const TIMEOUT_MS = 45_000;
const ARCHIVE_TIMEOUT_MS = 150_000; // the Internet Archive is slow: a 10 MB PDF took about a minute
const CONCURRENCY = 4;
const today = new Date().toISOString().slice(0, 10);

const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f.replace('.source.json', ''), JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
const quotes = collectQuotes(files);
const urls = [...new Set(quotes.map((q) => q.url))];
const toRead = urls.filter((u) => !isSavedCopy(u)); // a cited Archive copy never changes: nothing to download

async function pdfText(bytes: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: bytes, useSystemFonts: false }).promise;
  const pages: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const c = await (await doc.getPage(p)).getTextContent();
    pages.push(c.items.map((i) => ('str' in i ? i.str + (i.hasEOL ? '\n' : ' ') : '')).join('').split('\n'));
  }
  return dropRunningHeaders(pages);
}

/** The page's text, or why it couldn't be read. */
async function fetchText(url: string): Promise<{ text: string } | { down: string }> {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,application/pdf,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(url.includes('web.archive.org/') ? ARCHIVE_TIMEOUT_MS : TIMEOUT_MS) });
    const bytes = new Uint8Array(await res.arrayBuffer());
    const isPdf = /pdf/i.test(res.headers.get('content-type') ?? '') || new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-';
    if (isPdf && res.ok) return { text: await pdfText(bytes) };
    if (res.ok && bytes[0] === 0x50 && bytes[1] === 0x4b && /\.xlsx(?:$|[?#])/i.test(url)) return { text: sheetText(bytes) };
    const body = new TextDecoder().decode(bytes);
    if (looksBlocked(res.status, body)) return { down: `HTTP ${res.status}${res.status < 400 ? ', bot check' : ''}` };
    return { text: htmlText(body) };
  } catch (e) {
    return { down: (e as Error).name === 'TimeoutError' ? 'timed out' : (e as Error).message.slice(0, 80) };
  }
}

/** Set when the Internet Archive refuses the script (it blocks suspected bots). We then stop asking for the rest of
 *  the run: no retries, and no posing as a browser to get around it. */
let archiveRefused = false;

/** The Internet Archive's latest copy of a page that blocked us, if it's recent enough to stand in for it. */
async function archiveCopy(url: string): Promise<{ text: string; note: string } | null> {
  if (archiveRefused) return null;
  try {
    const r = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (r.status === 429 || r.status === 403) { archiveRefused = true; return null; }
    const snap = ((await r.json()) as { archived_snapshots?: { closest?: { timestamp: string; available: boolean; status?: string } } }).archived_snapshots?.closest;
    if (!snap?.available || (snap.status && snap.status !== '200') || archiveAgeDays(snap.timestamp, today) > ARCHIVE_MAX_DAYS || archiveRefused) return null;
    const page = await fetchText(`https://web.archive.org/web/${snap.timestamp}id_/${url}`); // id_: the page as captured, no archive toolbar
    if ('down' in page && /^HTTP (?:429|403)/.test(page.down)) archiveRefused = true;
    return 'text' in page ? { text: page.text, note: `checked on the Internet Archive's copy from ${snap.timestamp.slice(0, 4)}-${snap.timestamp.slice(4, 6)}-${snap.timestamp.slice(6, 8)}` } : null;
  } catch {
    return null;
  }
}

type Page = { text: string; note?: string } | { down: string };
const pages = new Map<string, Page>();
let next = 0;
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (next < toRead.length) {
    const url = toRead[next++]!;
    let page: Page = await fetchText(url);
    // A page that blocked us, or sent a placeholder instead of the article, is read from a recent archive copy.
    const text = 'text' in page ? page.text : null;
    const placeholder = text !== null && quotes.filter((q) => q.url === url).every((q) => lacksArticle(text, q.quote));
    if ('down' in page || placeholder) {
      const why = 'down' in page ? page.down : 'the page that loaded wasn’t the article (a consent or bot page)';
      page = (await archiveCopy(url)) ?? { down: archiveRefused ? `${why}; ${ARCHIVE_REFUSED}` : why };
    }
    pages.set(url, page);
  }
}));

const results: Result[] = quotes.map((q) => {
  if (isSavedCopy(q.url)) return { ...q, status: 'saved' };
  const page = pages.get(q.url)!;
  if ('down' in page) return { ...q, status: 'down', note: page.down };
  const status = matchQuote(page.text, q.quote);
  return { ...q, status, ...(page.note ? { note: page.note } : {}) };
});

// Last week's state lives in the issue itself (a hidden comment), so the watch needs no storage of its own.
// The Witness (src/witness/log.ts): what each page said today, added to a log that only grows.
// Written before anything is asked of GitHub, so an error there can't lose the week.
if (process.argv.includes('--write') || process.argv.includes('--witness')) {
  const lines: Look[] = [];
  for (const r of results) lines.push({ where: r.where, url: r.url, q: await fingerprint(r.quote), words: r.quote, seen: r.status });
  const textNow = (l: Look) => { const p = pages.get(l.url); return p && 'text' in p ? nearest(p.text, l.words) ?? undefined : undefined; };
  const before = loadWitness();
  if (before.checkpoints.at(-1)?.date === today) console.log('witness: already written today');
  else { const w = await witness(before, lines, today, textNow); saveWitness(w); console.log(`witness: checkpoint ${w.checkpoints.length}, root ${w.checkpoints.at(-1)!.root.slice(0, 16)}…`); }
  for (const c of loadWitness().checkpoints) if (!(await stamp(c.n, c.id))) { console.log(`witness: no time stamp yet for checkpoint ${c.n}; the next run asks again`); break; } // the service is down: one wait is enough
}

const repo = process.env.GITHUB_REPOSITORY, token = process.env.GITHUB_TOKEN;
const withIssue = process.argv.includes('--issue') && repo && token;
const api = (path: string, init: RequestInit = {}) =>
  fetch(`https://api.github.com/repos/${repo}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', ...(init.headers ?? {}) } });
const TITLE = 'Freshness watch: quotes to re-check';

let issue: { number: number; body: string; state: string } | undefined;
if (withIssue) {
  const r = await api(`/issues?labels=freshness&state=all&per_page=10`);
  issue = ((await r.json()) as { number: number; body: string; state: string; title: string }[]).find((i) => i.title === TITLE);
}
const previous: State = readState(issue?.body);
const d = decide(results, previous, today);

console.log(`quotes: ${quotes.length} on ${urls.length} pages · found ${d.counts.found} · changed ${d.counts.changed} · missing ${d.counts.missing} · saved copies ${d.counts.saved} · down ${d.counts.down}`);
if (d.byHand.length) console.log(`  ${d.byHand.length} of the down quotes were read by hand on their pages in the last ${HAND_DAYS} days`);
for (const r of [...d.problems, ...d.downNotYet]) console.log(`  ${r.status.padEnd(7)} ${r.where}\n          ${r.url}${r.note ? ` (${r.note})` : ''}`);

if (process.argv.includes('--write')) {
  writeFileSync('data/freshness.json', `${JSON.stringify(freshnessFile(results, today), null, 1)}\n`);
  console.log('wrote data/freshness.json');
}
const old = overdue(files.answers as AnswersSource, today), dates = dueMarkdown(dueSoon(files.answers as AnswersSource, today)), absent = unsearchedMarkdown(unsearched(files.answers as AnswersSource, today));
if (old.length) console.log(`not checked for news in ${NEWS_DAYS} days: ${old.map((a) => a.slug).join(', ')}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summaryMarkdown(d, today) + dates + newsMarkdown(old) + absent);
if (withIssue) {
  const body = issueBody(d, today).replace('\n\n<!-- freshness-state', `\n${dates}${newsMarkdown(old)}${absent}\n<!-- freshness-state`);
  const state = d.problems.length || old.length || absent ? 'open' : 'closed';
  if (issue) await api(`/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ body, state }) });
  else {
    // First run: the issue is created even when all is well, because it also holds the state the next run reads.
    const created = (await (await api('/issues', { method: 'POST', body: JSON.stringify({ title: TITLE, body, labels: ['freshness'] }) })).json()) as { number: number };
    if (state === 'closed') await api(`/issues/${created.number}`, { method: 'PATCH', body: JSON.stringify({ state }) });
  }
  console.log(`issue ${issue ? `#${issue.number} updated` : 'created'} (${state})`);
}
