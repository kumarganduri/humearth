// POST /api/ask: a question the search on the front page couldn't answer, sent only when the visitor presses
// "Send this question" after seeing exactly what goes. It tells Hum which answers to check next.
//
//   { text } ──► same-origin only, small JSON only ──► cleanAsk (again: never trust the browser)
//            ──► KV "ASKED": key day:random, the text as value and metadata, deleted after 90 days
//
// Stored: the cleaned text and the day. Not stored: IP address, country, browser, referrer or time of day.
// Reading them: `npm run asked` (scripts/asked.ts). Rate limiting is a Cloudflare WAF rule on this path.

import { ASK_TTL_DAYS, cleanAsk } from '../../src/ask/clean';

interface KV { put(key: string, value: string, opts: { expirationTtl: number; metadata?: unknown }): Promise<void> }
interface Env { ASKED?: KV }
interface Ctx { request: Request; env: Env }

const MAX_BODY = 2048;
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const notKept = () => reply(503, { ok: false, error: 'not set up' });

/** The body as text, or null once it is past the limit: the rest is never read. */
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY) {
      reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export async function onRequest({ request, env }: Ctx): Promise<Response> {
  if (request.method !== 'POST') return reply(405, { ok: false, error: 'POST only' });
  const origin = request.headers.get('origin');
  if (origin !== new URL(request.url).origin) return reply(403, { ok: false, error: 'same site only' });
  if (!(request.headers.get('content-type') ?? '').startsWith('application/json')) return reply(415, { ok: false, error: 'JSON only' });
  const raw = await readBody(request);
  if (raw === null) return reply(413, { ok: false, error: 'too long' });
  let text = '';
  try { text = cleanAsk((JSON.parse(raw) as { text?: unknown }).text); } catch { return reply(400, { ok: false, error: 'not JSON' }); }
  if (!text) return reply(400, { ok: false, error: 'nothing to keep' });
  if (!env.ASKED) return notKept();
  const day = new Date().toISOString().slice(0, 10);
  try {
    await env.ASKED.put(`${day}:${crypto.randomUUID()}`, text, { expirationTtl: ASK_TTL_DAYS * 86400, metadata: { text, day } });
  } catch { return notKept(); }
  return reply(200, { ok: true });
}
