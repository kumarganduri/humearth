// Where the Witness lives on disk (data/witness/), and the outside clock.
//   checkpoints.json   one line a check, each holding the id of the one before
//   events.json        what changed, in order
//   latest.json        every quote with what the last check saw: enough to rebuild that check's root
//   stamps/{n}.tsr     a signed time stamp (RFC 3161) on checkpoint n's id, from a time-stamp authority that isn't Hum
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Witness } from '../../src/witness/log';

const DIR = 'data/witness';
const read = <T>(f: string, none: T): T => (existsSync(join(DIR, f)) ? (JSON.parse(readFileSync(join(DIR, f), 'utf8')) as T) : none);
/** One record a line, so a week's change reads as a change. */
const list = (x: unknown[]) => (x.length ? `[\n${x.map((r) => JSON.stringify(r)).join(',\n')}\n]\n` : '[]\n');

export const loadWitness = (): Witness => ({ checkpoints: read('checkpoints.json', []), events: read('events.json', []), lines: read('latest.json', []) });
export function saveWitness(w: Witness): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(join(DIR, 'checkpoints.json'), list(w.checkpoints));
  writeFileSync(join(DIR, 'events.json'), list(w.events));
  writeFileSync(join(DIR, 'latest.json'), list(w.lines));
}

export const TSA = 'https://freetsa.org/tsr';
/** The authority's certificate as it was on 27 December 2026. It sits in the same folder as the log, so it is pinned here: swap the file, and nothing verifies. */
const CA_SHA256 = '2151b61137ffa86bf664691ba67e7da0b19f98c758e3d228d5d8ebf27e044438';
const stampFile = (n: number) => join(DIR, 'stamps', `${n}.tsr`);
const ssl = (...a: string[]) => execFileSync('openssl', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** When the authority signed this id, or why the stamp doesn't hold. Null when there is no stamp. */
export function stampedAt(n: number, id: string): { at: string } | { wrong: string } | null {
  const f = stampFile(n);
  if (!existsSync(f)) return null;
  if (createHash('sha256').update(readFileSync(join(DIR, 'freetsa-ca.pem'))).digest('hex') !== CA_SHA256) return { wrong: 'the authority’s certificate isn’t the one Hum started with' };
  try { ssl('ts', '-verify', '-digest', id, '-in', f, '-CAfile', join(DIR, 'freetsa-ca.pem'), '-untrusted', join(DIR, 'freetsa-tsa.crt')); } catch { return { wrong: 'the signature doesn’t match this checkpoint' }; }
  const t = /Time stamp:\s*(.+)/.exec(ssl('ts', '-reply', '-in', f, '-text'))?.[1];
  return t && !Number.isNaN(Date.parse(t)) ? { at: new Date(t).toISOString() } : { wrong: 'no time in it' };
}
/** Ask the authority to sign a checkpoint's id. Only that fingerprint is sent. False when it couldn't: the next run tries again. */
export async function stamp(n: number, id: string): Promise<boolean> {
  if (existsSync(stampFile(n))) return true;
  const q = join(mkdtempSync(join(tmpdir(), 'hum-ts-')), 'q.tsq');
  try {
    ssl('ts', '-query', '-digest', id, '-sha256', '-cert', '-out', q);
    const r = await fetch(TSA, { method: 'POST', headers: { 'content-type': 'application/timestamp-query' }, body: readFileSync(q), signal: AbortSignal.timeout(30_000) });
    if (!r.ok) return false;
    mkdirSync(join(DIR, 'stamps'), { recursive: true });
    writeFileSync(stampFile(n), new Uint8Array(await r.arrayBuffer()));
    const s = stampedAt(n, id);
    if (s && 'at' in s) return true;
    rmSync(stampFile(n)); // never keep a stamp that doesn't verify
  } catch { /* no network, no openssl: no stamp */ }
  return false;
}
