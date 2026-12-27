// "Try to cheat" on /witness: does the record hold these words, for this page? Pure, and tested. Runs in the visitor's browser.
import { checkpointId, lineText, START } from './log';
import { inTree, merkleProof, sha256 } from './merkle';
import type { WitnessFile } from './page';
import { normalise } from './words';

export interface Proof { ok: boolean; print: string; wants: string; steps: number; why?: 'words' | 'list' | 'chain' }

export async function prove(f: WitnessFile, i: number, typed: string): Promise<Proof> {
  const l = f.lines[i]!, c = f.checkpoints.at(-1)!, print = await sha256(normalise(typed)), out = { print, wants: l.q, steps: 0 };
  if (print !== l.q) return { ...out, ok: false, why: 'words' };
  const path = await merkleProof(f.lines.map(lineText), i);
  if (!(await inTree(lineText({ ...l, q: print }), i, c.count, path, c.root))) return { ...out, steps: path.length, ok: false, why: 'list' };
  let prev = START;
  for (const x of f.checkpoints) { if (x.prev !== prev || (await checkpointId(x)) !== x.id) return { ...out, steps: path.length, ok: false, why: 'chain' }; prev = x.id; }
  return { ...out, steps: path.length, ok: true };
}

/** Which quotes a search finds: every word typed is in the source's name, address or words. At most `max`. */
export function findQuotes(f: WitnessFile, q: string, max = 6): number[] {
  const words = normalise(q).split(' ').filter(Boolean), out: number[] = [];
  if (!words.length) return out;
  for (let i = 0; i < f.lines.length && out.length < max; i++) {
    if (!f.quotes[i]) continue;
    const t = normalise(`${f.titles[i]} ${f.lines[i]!.url} ${f.quotes[i]}`);
    if (words.every((w) => t.includes(w))) out.push(i);
  }
  return out;
}
