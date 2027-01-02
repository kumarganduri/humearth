// npm run check:europe            compares Hum's rows with the EU's two tables (src/answers/europe.ts, /europe)
// npm run check:europe -- --write  copies the tables' rows into data/sources/answers.source.json
// Eurostat revises old years too, so a difference is news, not an error in Hum: look at it, then write.
import { readFileSync, writeFileSync } from 'node:fs';
import { compareEurope, readEurope, type EuroTable } from './lib/europe';
import { EURO_TABLES } from '../src/answers/europe';
import type { AnswersSource } from '../src/answers/types';

const FILE = 'data/sources/answers.source.json';
const get = async (url: string): Promise<EuroTable> => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`); return (await r.json()) as EuroTable; };
try {
  const src = JSON.parse(readFileSync(FILE, 'utf8')) as AnswersSource, [use, total] = await Promise.all([get(EURO_TABLES.use), get(EURO_TABLES.total)]);
  const now = readEurope(use, total, src.europe);
  if (process.argv.includes('--write')) { src.europe = now; writeFileSync(FILE, `${JSON.stringify(src, null, 2)}\n`); console.log(`wrote ${Object.keys(now.rows).length} countries`); }
  else {
    const news = src.europe ? compareEurope(src.europe, now) : ['no rows yet: run with --write'];
    if (news.length) { console.error(`The EU’s tables changed:\n  - ${news.join('\n  - ')}`); process.exit(1); }
    console.log(`europe ok: ${Object.keys(now.rows).length} countries match (use updated ${now.updated}, totals ${now.totalsUpdated})`);
  }
} catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
