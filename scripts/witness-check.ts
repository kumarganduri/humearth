// npm run witness:check: audits the whole Witness log (src/witness/log.ts) from the files alone. Anyone can run it on a copy
// of the repository. Exits 1 when a checkpoint, the last check's root or a time stamp doesn't hold.
import { audit } from '../src/witness/log';
import { loadWitness, stampedAt } from './lib/witness-files';

const w = loadWitness(), errs = await audit(w);
for (const c of w.checkpoints) {
  const s = stampedAt(c.n, c.id);
  if (s && 'wrong' in s) errs.push(`checkpoint ${c.n}: ${s.wrong}`);
  // The clock may run later than the check (a retry), never earlier than the day it says.
  if (s && 'at' in s && s.at.slice(0, 10) < c.date) errs.push(`checkpoint ${c.n}: dated ${c.date}, but signed on ${s.at}`);
  console.log(`${String(c.n).padStart(4)}  ${c.date}  ${String(c.count).padStart(5)} quotes  ${c.root.slice(0, 16)}…  ${s ? ('at' in s ? `signed ${s.at}` : 'BAD STAMP') : 'no stamp'}`);
}
if (errs.length) { console.error(`\nThe log does not hold:\n${errs.map((e) => `  - ${e}`).join('\n')}`); process.exit(1); }
console.log(`\nThe log holds: ${w.checkpoints.length} check${w.checkpoints.length === 1 ? '' : 's'}, ${w.lines.length} quotes in the last one, ${w.events.filter((e) => e.kind !== 'first').length} changes written down.`);
