// npm run lighthouse [-- 2/4]     (after a build)
// Lighthouse on every page in lighthouserc.json, with its runs and limits. With "2/4" it checks only that quarter:
// CI gives each group its own machine. Without one it runs three groups at once on this computer, which can only
// make a page measure slower, so a pass is a pass; run a page that fails on its own before believing it.
//
// Reports go to .lighthouseci/group-N/. Lighthouse's Chrome runs in a process group of its own and lives on when
// Lighthouse is stopped (one once used most of a Mac's processor for two hours). So every Chrome this script starts
// carries a flag of its own, which Chrome ignores, and at the end or when stopped any still carrying it are closed.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { groupOf, readGroup } from './lib/lighthouse';

const arg = process.argv[2];
const one = readGroup(arg);
if (arg && !one) throw new Error(`"${arg}" is not a group: use one like 2/4`);
const groups: [number, number][] = one ? [one] : [[1, 3], [2, 3], [3, 3]];
const config = JSON.parse(readFileSync('lighthouserc.json', 'utf8')) as { ci: { collect: { url: string[]; staticDistDir: string; settings: { chromeFlags: string } } } };
const MARK = `--hum-lighthouse=${process.pid}-${Date.now()}`;

const running = new Set<ChildProcess>();
function stopAll() {
  // Lighthouse first (each npx leads a group with everything it started), so it can't open another Chrome.
  for (const p of running) try { process.kill(-p.pid!, 'SIGKILL'); } catch { /* already gone */ }
  spawnSync('pkill', ['-f', '--', MARK]);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => { stopAll(); process.exit(130); });

const started = Date.now();
const run = ([i, n]: [number, number]) => new Promise<boolean>((done) => {
  const dir = resolve(`.lighthouseci/group-${i}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const pages = groupOf(config.ci.collect.url, i, n);
  if (!pages.length) return done(true);
  const c = structuredClone(config);
  c.ci.collect.url = pages;
  c.ci.collect.staticDistDir = resolve(config.ci.collect.staticDistDir);
  c.ci.collect.settings.chromeFlags += ` ${MARK}`;
  writeFileSync(join(dir, 'lighthouserc.json'), JSON.stringify(c, null, 1));
  let log = '';
  const p = spawn('npx', ['--yes', '@lhci/cli@0.15', 'autorun'], { cwd: dir, detached: true });
  running.add(p);
  for (const s of [p.stdout, p.stderr]) s.on('data', (b: Buffer) => { log += b; if (one) process.stdout.write(b); });
  p.on('close', (code) => {
    running.delete(p);
    if (!one && code) console.log(log);
    console.log(`group ${i}/${n}: ${code ? 'FAILED' : 'passed'} (${pages.join(' ')})`);
    done(!code);
  });
});

const ok = (await Promise.all(groups.map(run))).every(Boolean);
stopAll();
console.log(`${ok ? 'passed' : 'FAILED'} in ${Math.round((Date.now() - started) / 1000)}s`);
process.exit(ok ? 0 : 1);
