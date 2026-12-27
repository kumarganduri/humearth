// POST /mcp: Hum for AI assistants (src/mouth/server.ts has the protocol, src/mouth/tools.ts the questions).
//
//   assistant ──POST──► origin and size ──► handle() with /data/machine.json, from this same site ──► one JSON answer
//
// Nothing that is sent here is stored or logged. A person who opens /mcp in a browser is taken to the page about it.
import { handle, MAX_BODY } from '../src/mouth/server';
import type { MachineData } from '../src/mouth/data';

interface Ctx { request: Request; env: { ASSETS: { fetch(r: Request | string): Promise<Response> } } }
const HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': '*' };
const send = (status: number, body?: unknown, more: Record<string, string> = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...more } });

let data: Promise<MachineData> | null = null;
/** The site's own file, read once for as long as this copy of the server lives. A failed read isn't kept. */
function load(ctx: Ctx): Promise<MachineData> {
  data ??= ctx.env.ASSETS.fetch(new URL('/data/machine.json', ctx.request.url).href).then((r) => { if (!r.ok) throw new Error(`machine.json: HTTP ${r.status}`); return r.json() as Promise<MachineData>; });
  data.catch(() => { data = null; });
  return data;
}

/** A page that calls this from a browser says where it is from. Anything but a real https site (or this machine, for people who build) is refused, as the protocol asks. */
export function originAllowed(origin: string | null): boolean {
  if (origin === null) return true;
  try { const u = new URL(origin); return u.origin === origin && (u.protocol === 'https:' || (u.protocol === 'http:' && /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))); } catch { return false; }
}

/** The body as text, or null past the limit: the rest is never read. */
async function readBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return null;
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY) { reader.cancel().catch(() => {}); return null; }
    text += decoder.decode(value, { stream: true });
  }
}

export async function onRequest(ctx: Ctx): Promise<Response> {
  const { request } = ctx, h = request.headers;
  if (!originAllowed(h.get('origin'))) return send(403, { jsonrpc: '2.0', error: { code: -32600, message: 'Origin not allowed' } });
  if (request.method === 'OPTIONS') return send(204, undefined, { 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-method, mcp-name, mcp-session-id', 'access-control-max-age': '86400' });
  if (request.method === 'GET' && (h.get('accept') ?? '').includes('text/html')) return new Response(null, { status: 303, headers: { location: '/for-ai' } });
  if (request.method !== 'POST') return send(405, undefined, { allow: 'POST, OPTIONS' });
  if (!(h.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return send(415, { jsonrpc: '2.0', error: { code: -32600, message: 'Send application/json' } });
  const body = await readBody(request);
  if (body === null) return send(413, { jsonrpc: '2.0', error: { code: -32600, message: `At most ${MAX_BODY / 1024} KB` } });
  try {
    const r = handle({ body, header: (n) => h.get(n) }, await load(ctx));
    return send(r.status, r.body);
  } catch { return send(500, { jsonrpc: '2.0', error: { code: -32603, message: 'Something went wrong at Hum. Try again, or open https://humearth.org' } }); }
}
