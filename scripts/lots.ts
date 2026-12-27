// npm run lots:check: a release may go out when every number has its lot, and no code that is live would stop answering.
// npx tsx scripts/lots.ts --backfill: the ledger from the start, from the code's history (done once, on 27 December 2026).
import { readFileSync } from 'node:fs';
import type { Answers } from '../src/lots/ledger';
import { auditLots, backfill, liveLots, readLots } from './lib/lots';

if (process.argv.includes('--backfill')) { const l = await backfill(); console.log(`${l.length} lots, ${l.filter((x) => x.to).length} of them closed`); process.exit(); }
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as Answers, lots = readLots(), live = await liveLots(), errs = auditLots(lots, src, live ?? []);
if (errs.length) { console.error(`The ledger doesn’t hold:\n${errs.map((e) => `  - ${e}`).join('\n')}`); process.exit(1); }
console.log(`The ledger holds: ${lots.length} lots, ${lots.filter((l) => !l.to).length} open. ${live ? `All ${live.length} codes on the live site still answer.` : 'The live site has no ledger yet.'}`);
