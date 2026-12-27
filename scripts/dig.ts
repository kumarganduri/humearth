// npm run dig [-- --issue]: reads the disclosure logs in data/disclosure-logs.json (see scripts/lib/dig.ts).
// With --issue (the weekly GitHub Action) new entries go in one "The dig" issue. It sends no requests for information to anyone.
import { appendFileSync, readFileSync } from 'node:fs';
import { digBody, EMPTY, entriesIn, leftOver, newOnes, readDig, type Entry, type Log } from './lib/dig';
import { looksBlocked } from './lib/freshness';

const UA = 'Mozilla/5.0 (compatible; HumFreshnessWatch/1.0; +https://humearth.org/how-we-know)';
const logs = JSON.parse(readFileSync('data/disclosure-logs.json', 'utf8')) as Log[];
const today = new Date().toISOString().slice(0, 10);
const entries: Entry[] = [], read: string[] = [], down: { name: string; why: string }[] = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < logs.length) {
    const log = logs[next++]!;
    try {
      const res = await fetch(log.url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(45_000) });
      const html = await res.text();
      if (looksBlocked(res.status, html)) { down.push({ name: log.name, why: `HTTP ${res.status}` }); continue; } // it refused: leave it alone
      entries.push(...entriesIn(html, log));
      read.push(log.name);
    } catch (e) { down.push({ name: log.name, why: (e as Error).name === 'TimeoutError' ? 'timed out' : 'couldn’t connect' }); }
  }
}));

const repo = process.env.GITHUB_REPOSITORY, token = process.env.GITHUB_TOKEN, withIssue = process.argv.includes('--issue') && repo && token;
const api = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`https://api.github.com/repos/${repo}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' } });
  if (!r.ok) throw new Error(`GitHub: HTTP ${r.status} for ${path}`);
  return r.json();
};
const TITLE = 'The dig: new in the disclosure logs';
const issue = withIssue ? ((await api('/issues?labels=dig&state=all&per_page=10')) as { number: number; title: string; body: string }[]).find((i) => i.title === TITLE) : undefined;
const d = newOnes(entries, read, issue ? readDig(issue.body) : EMPTY, today);
console.log(`logs read ${read.length} of ${logs.length} · entries about data centres ${entries.length} · new ${d.fresh.length}`);
for (const e of d.fresh) console.log(`  ${e.log}: ${e.text}\n    ${e.url}`);
for (const x of down) console.log(`  couldn’t read ${x.name}: ${x.why}`);
if (withIssue) {
  const left = leftOver(issue?.body), body = digBody(d, down, today, left);
  if (!issue) await api('/issues', { method: 'POST', body: JSON.stringify({ title: TITLE, body, labels: ['dig'] }) });
  else await api(`/issues/${issue.number}`, { method: 'PATCH', body: JSON.stringify({ body, state: d.fresh.length || left.length ? 'open' : 'closed' }) });
}
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, digBody(d, down, today));
