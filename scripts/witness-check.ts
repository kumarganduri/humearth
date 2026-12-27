// npm run witness:check: audits the whole Witness log (src/witness/log.ts) from the files alone. Anyone can run it on a copy
// of the repository. Exits 1 when a checkpoint, the last check's root or a time stamp doesn't hold, or when no outside
// signature covers a check within LATE_DAYS of its day (that is how a rewritten log looks). `--late-ok` only warns about
// those: the weekly run uses it, so weeks without the clock service can't stop the log itself.
import { audit, covered, LATE_DAYS } from '../src/witness/log';
import { loadWitness, stampedAt } from './lib/witness-files';

const w = loadWitness(), errs = await audit(w), late: string[] = [];
const stamps = w.checkpoints.map((c) => stampedAt(c.n, c.id));
const cover = covered(w.checkpoints, stamps.map((s) => (s && 'at' in s ? s.at : null)), new Date().toISOString().slice(0, 10));
for (const [i, c] of w.checkpoints.entries()) {
  const s = stamps[i]!, k = cover[i]!;
  if (s && 'wrong' in s) errs.push(`checkpoint ${c.n}: ${s.wrong}`);
  // The clock may run later than the check (a retry), never earlier than the day it says.
  if (s && 'at' in s && s.at.slice(0, 10) < c.date) errs.push(`checkpoint ${c.n}: dated ${c.date}, but signed on ${s.at}`);
  if (k.late) late.push(`checkpoint ${c.n}: dated ${c.date}, first covered by an outside signature ${k.by ? `on ${k.by.slice(0, 10)}` : 'never'}`);
  console.log(`${String(c.n).padStart(4)}  ${c.date}  ${String(c.count).padStart(5)} quotes  ${c.id.slice(0, 16)}…  ${s ? ('at' in s ? `signed ${s.at}` : 'BAD STAMP') : 'no stamp of its own'}`);
}
if (late.length) (process.argv.includes('--late-ok') ? console.log : errs.push.bind(errs))(`No outside signature within ${LATE_DAYS} days, so nothing shows these weren’t written later:\n    ${late.join('\n    ')}`);
if (errs.length) { console.error(`\nThe log does not hold:\n${errs.map((e) => `  - ${e}`).join('\n')}`); process.exit(1); }
console.log(`\nThe log holds: ${w.checkpoints.length} check${w.checkpoints.length === 1 ? '' : 's'}, ${w.lines.length} quotes in the last one, ${w.events.filter((e) => e.kind !== 'first').length} changes written down.`);
