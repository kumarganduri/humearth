// Where the ledger lives (data/lots.json) and which one people already have codes from.
//
//   what is published (origin/main) ──update with today's answers──> data/lots.json
//   Always worked out from the published one, never from the file itself. So ten edits before a release leave one lot, not ten.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { auditLots, update, type Answers, type Lot } from '../../src/lots/ledger';

export const LOTS = 'data/lots.json', LIVE = 'https://humearth.org/data/lots.json';
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
export const readLots = (): Lot[] => (existsSync(LOTS) ? (JSON.parse(readFileSync(LOTS, 'utf8')) as Lot[]) : []);
const write = (l: Lot[]) => writeFileSync(LOTS, `[\n${l.map((x) => JSON.stringify(x)).join(',\n')}\n]\n`);

/** The ledger on main, as far as this copy of the repository knows. Null where there is no main to look at. */
export function publishedLots(): Lot[] | null {
  try { return JSON.parse(git('show', `origin/main:${LOTS}`)) as Lot[]; } catch { return null; }
}
/** The ledger for a build. On a build server it is only checked: a number without a lot stops the release there. */
export async function lotsFor(src: Answers, today: string): Promise<Lot[]> {
  const kept = readLots();
  if (process.env.CI) return kept;
  const next = await update(publishedLots() ?? kept, src, today);
  // The same lots as in the file keep the day they were given: a rebuild tomorrow isn't a change.
  const same = next.length === kept.length && next.every((l, i) => l.code === kept[i]!.code && l.end === kept[i]!.end);
  if (!same) write(next);
  return same ? kept : next;
}

/** Every version since launch, from the history of the answers file on main: the last one of each day. */
export async function backfill(): Promise<Lot[]> {
  const last = new Map<string, string>();
  for (const l of git('log', '--first-parent', '--format=%H %cs', 'origin/main', '--', 'data/sources/answers.source.json').trim().split('\n')) { const [h, d] = l.split(' ') as [string, string]; if (!last.has(d)) last.set(d, h); }
  // Corrections are listed in today's file only, with the day of each fix.
  const now = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as Answers;
  let ledger: Lot[] = [];
  for (const d of [...last.keys()].sort()) ledger = await update(ledger, { answers: (JSON.parse(git('show', `${last.get(d)}:data/sources/answers.source.json`)) as Answers).answers, corrections: now.corrections }, d);
  write(ledger);
  return ledger;
}

/** The ledger on the live site: the codes people really have. Null when the site has none yet. */
export async function liveLots(): Promise<Lot[] | null> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(LIVE, { signal: AbortSignal.timeout(20_000) });
      if (r.status === 404 || (r.ok && !(r.headers.get('content-type') ?? '').includes('json'))) return null;
      if (r.ok) return (await r.json()) as Lot[];
      throw new Error(`HTTP ${r.status}`);
    } catch (e) { if (i === 2) throw new Error(`${LIVE}: ${e instanceof Error ? e.message : e}. Without it nobody can say whether a code would be lost`); await new Promise((k) => setTimeout(k, 3000 * (i + 1))); }
  }
}
export { auditLots };
