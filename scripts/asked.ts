// npm run asked: the questions visitors sent from the front page's search ("Send this question"), most asked
// first. Reads the ASKED KV namespace through Cloudflare's API; questions delete themselves after 90 days.
//
// Needs, in your shell (never committed): CLOUDFLARE_API_TOKEN (a token with "Workers KV Storage: Read"),
// CLOUDFLARE_ACCOUNT_ID, and ASKED_NAMESPACE_ID (the namespace's ID from the Cloudflare dashboard).

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account, ASKED_NAMESPACE_ID: ns } = process.env;
if (!token || !account || !ns) {
  console.error('Set CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID and ASKED_NAMESPACE_ID first (see scripts/asked.ts).');
  process.exit(1);
}

interface Key { name: string; metadata?: { text?: string; day?: string } }
const keys: Key[] = [];
let cursor = '';
do {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces/${ns}/keys?limit=1000${cursor ? `&cursor=${cursor}` : ''}`, { headers: { authorization: `Bearer ${token}` } });
  const j = (await r.json()) as { success: boolean; result: Key[]; result_info?: { cursor?: string }; errors?: { message: string }[] };
  if (!j.success) { console.error(j.errors?.map((e) => e.message).join('; ')); process.exit(1); }
  keys.push(...j.result);
  cursor = j.result_info?.cursor ?? '';
} while (cursor);

const count = new Map<string, { n: number; last: string }>();
for (const k of keys) {
  const text = (k.metadata?.text ?? '').toLowerCase().replace(/[?!.]+$/, '').trim();
  if (!text) continue;
  const c = count.get(text) ?? { n: 0, last: '' };
  count.set(text, { n: c.n + 1, last: [c.last, k.metadata?.day ?? k.name.slice(0, 10)].sort().at(-1)! });
}
console.log(`${keys.length} questions in the last 90 days, ${count.size} different\n`);
for (const [text, { n, last }] of [...count].sort((a, b) => b[1].n - a[1].n || (a[1].last < b[1].last ? 1 : -1))) console.log(`${String(n).padStart(4)}  ${last}  ${text}`);

export {};
