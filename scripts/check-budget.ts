// npm run check:budget  (after `vite build`)
// Eng review 9A: the first screen must stay small and must not contain three.js, on every kind of page.
// "First screen" = the scripts index.html loads directly (entry + modulepreloads), not lazy chunks.

import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// The heaviest page, /read, needs 18 KB. The limit was 90 until 31 December 2026, so nobody saw the front page grow to
// 41 KB: a helper imported from the page builder had brought most of the site with it (src/answers/bits.ts says more).
const LIMIT_KB = 25;
// The same files come out a little bigger on GitHub's Linux machines (24.9 here was 25.0 there, and stopped a release on
// 1 January 2027), so a run anywhere else has to leave some room.
const BUDGET_KB = process.env.CI ? LIMIT_KB : LIMIT_KB - 0.5;
// Every page in the root, and one of each kind below it (those share one script).
const PAGES = [...readdirSync('dist').filter((f) => f.endsWith('.html')), 'q/flight.html', 'topics/water.html', 'place/ireland.html'];

let failed = false;
const sizes: [number, string][] = [];
for (const page of PAGES) {
  const html = readFileSync(`dist/${page}`, 'utf8');
  const urls = [...html.matchAll(/<(?:script[^>]*src|link[^>]*rel="modulepreload"[^>]*href)="([^"]+\.js)"/g)].map((m) => m[1]!);
  if (urls.length === 0) throw new Error(`no scripts found in dist/${page}`);
  let total = 0;
  for (const u of urls) {
    const body = readFileSync(`dist${u}`);
    total += gzipSync(body).length;
    if (body.includes('WebGLRenderer')) { console.error(`three.js leaked into ${page} via ${u}`); failed = true; }
  }
  const kb = total / 1024;
  sizes.push([kb, page]);
  if (kb > BUDGET_KB) { console.error(`${page}: first-screen JS ${kb.toFixed(1)} KB gz, over the ${BUDGET_KB} KB it may have`); failed = true; }
}
sizes.sort((a, b) => b[0] - a[0]);
console.log(`${sizes.length} pages, first-screen JS at most ${BUDGET_KB} KB gz each. Heaviest: ${sizes.slice(0, 4).map(([k, p]) => `${p} ${k.toFixed(1)}`).join(', ')}.`);
if (failed) process.exit(1);
