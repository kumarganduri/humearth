// npm run live:check  (after a deploy; CI runs it as the deploy's last step)
// Asks the real site for the things only Cloudflare runs, which no test before a deploy can reach: the small server files
// in functions/, the redirects and the headers. On 31 December 2026 functions/n/ was missing from git and went out
// missing, with every check green. It only reads. Plain JavaScript, because the deploy job installs nothing.
//
//   wait until the site serves this build's data ──> each CHECK ──> any that fails turns the deploy red
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const SITE = 'https://humearth.org';
const rpc = (id, method, params = {}) => ({ method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });

/** `file` is the functions/ file a check stands for: a test fails when one has no check. */
export const CHECKS = [
  { name: 'a number code typed as it is printed goes to its page', file: 'functions/n/[code].ts', async run(get, { code }) {
    const typed = `${code.slice(0, 3)}-${code.slice(3)}`, r = await get(`/n/${typed}`), to = r.headers.get('location') ?? '';
    return r.status === 302 && new URL(to, SITE).href === `${SITE}/n/${code.toLowerCase()}` ? null : `/n/${typed} answered ${r.status} ${to}`;
  } },
  { name: 'a code’s page and picture are there', async run(get, { code }) {
    const c = code.toLowerCase(), [page, svg] = await Promise.all([get(`/n/${c}`), get(`/n/${c}.svg`)]);
    return page.status === 200 && svg.status === 200 && /svg/.test(svg.headers.get('content-type') ?? '') ? null : `/n/${c} answered ${page.status}, its picture ${svg.status}`;
  } },
  { name: 'an AI assistant can connect and sees the tools', file: 'functions/mcp.ts', async run(get) {
    const r = await get('/mcp', rpc(1, 'tools/list')), names = r.status === 200 ? ((await r.json()).result?.tools ?? []).map((t) => t.name) : [];
    return ['search', 'fetch', 'check_text', 'check_codes'].every((n) => names.includes(n)) ? null : `/mcp answered ${r.status} with ${names.length} tools`;
  } },
  { name: 'a shared /2030 link has a preview of its own', file: 'functions/2030.ts', async run(get) {
    const r = await get('/2030?mix=world:100'), t = await r.text();
    return /property="og:title" content="My 2030: \d/.test(t) ? null : `/2030?mix=world:100 answered ${r.status} without its own title`;
  } },
  { name: 'the live grid numbers answer', file: 'functions/api/grid.ts', async run(get) {
    const r = await get('/api/grid'), j = r.status === 200 ? await r.json() : null;
    return Array.isArray(j?.regions) && j.regions.length ? null : `/api/grid answered ${r.status}`;
  } },
  { name: 'the question box is awake, and takes nothing by accident', file: 'functions/api/ask.ts', async run(get) {
    const r = await get('/api/ask'); return r.status === 405 ? null : `/api/ask answered ${r.status} to a plain look, not 405`;
  } },
  { name: 'Share to Hum: the phone’s own file is there, and the safety net sends nobody astray', file: 'functions/share.ts', async run(get) {
    const [sw, net] = await Promise.all([get('/sw.js'), get('/share', { method: 'POST', body: '' })]);
    return sw.status === 200 && /javascript/.test(sw.headers.get('content-type') ?? '') && net.status === 303 && /\/read#again$/.test(net.headers.get('location') ?? '') ? null : `/sw.js answered ${sw.status}, /share ${net.status} ${net.headers.get('location')}`;
  } },
  { name: 'an address that doesn’t exist says so, and the front page is guarded', async run(get) {
    const [no, home] = await Promise.all([get('/no-such-page-here'), get('/')]);
    return no.status === 404 && home.status === 200 && /default-src|script-src/.test(home.headers.get('content-security-policy') ?? '') ? null : `missing page ${no.status}, front page ${home.status}, content policy ${home.headers.get('content-security-policy') ? 'there' : 'missing'}`;
  } },
];

/** One line for each check that failed. */
export async function liveErrors(get, facts, checks = CHECKS) {
  const said = await Promise.all(checks.map(async (c) => { try { return [c, await c.run(get, facts)]; } catch (e) { return [c, String(e?.message ?? e).slice(0, 120)]; } }));
  return said.filter(([, e]) => e).map(([c, e]) => `${c.name}: ${e}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const get = (path, init = {}) => fetch(SITE + path, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...init, headers: { 'user-agent': 'HumLiveCheck/1.0 (+https://humearth.org/about)', ...init.headers } });
  const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)), mine = 'dist/data/answers.json';
  if (process.argv.includes('--after-deploy') && existsSync(mine)) {
    const want = readFileSync(mine, 'utf8'); let same = false;
    for (let i = 0; i < 20 && !same; i++) { same = await get('/data/answers.json').then((r) => r.text()).then((t) => t === want, () => false); if (!same) await wait(10); }
    if (!same) { console.error('The site still serves an older build three minutes after the deploy.'); process.exit(1); }
  }
  const lots = await (await get('/data/lots.json')).json(), code = lots.find((l) => !l.to).code;
  let errs = await liveErrors(get, { code });
  if (errs.length) { await wait(20); errs = await liveErrors(get, { code }); } // one slow answer is not a broken site
  if (errs.length) { console.error(`On the live site:\n${errs.map((e) => `  - ${e}`).join('\n')}`); process.exit(1); }
  console.log(`The live site answers: ${CHECKS.length} checks.`);
}
