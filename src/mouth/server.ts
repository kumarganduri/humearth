// Hum's server for AI assistants: the Model Context Protocol over plain HTTP POST, at /mcp.
//
//   2026-07-28 (current): no handshake. Every request says its version in _meta and in a header, and the two must agree.
//   2025-11-25, 2025-06-18, 2025-03-26 (before it): an `initialize` first. Served without a session, which those versions allow.
//
//   HTTP POST ──► shape and size ──► which era? ──► discover · initialize · ping · tools/list · tools/call ──► one JSON answer
//
// Read-only and stateless: nobody signs in, nothing a person or an assistant sends is stored or logged, and no answer
// needs a stream. Rate limits belong to Cloudflare, in front of this.

import type { MachineData } from './data';
import { INSTRUCTIONS, TOOLS } from './tools';

export const MODERN = ['2026-07-28'] as const;
export const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'] as const;
const ALL: readonly string[] = [...MODERN, ...LEGACY];
export const MAX_BODY = 64 * 1024;
const INFO = { name: 'hum', title: 'Hum: what AI and data centres use, with sources', version: '1.0.0', websiteUrl: 'https://humearth.org' };
const P = 'io.modelcontextprotocol/';
const CODE = { parse: -32700, invalid: -32600, method: -32601, params: -32602, internal: -32603, header: -32020, version: -32022 } as const;
const DAY = 24 * 3600_000;

export interface Reply { status: number; body?: unknown }
type Id = string | number | null;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const fail = (status: number, id: Id, code: number, message: string, data?: unknown): Reply => ({ status, body: { jsonrpc: '2.0', ...(id === null ? {} : { id }), error: { code, message, ...(data === undefined ? {} : { data }) } } });

/** Mcp-Name may be sent as =?base64?…?= when it isn't plain ASCII. */
export function headerValue(v: string | null): string | null {
  const m = v === null ? null : /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(v);
  if (!m) return v;
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(m[1]!), (c) => c.charCodeAt(0))); } catch { return null; }
}

export interface Incoming { body: string; header: (name: string) => string | null }

export function handle({ body, header }: Incoming, d: MachineData): Reply {
  let m: unknown;
  try { m = JSON.parse(body); } catch { return fail(400, null, CODE.parse, 'Not JSON'); }
  if (Array.isArray(m)) return fail(400, null, CODE.invalid, 'Send one message at a time, not a list');
  if (!isObj(m) || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return fail(400, null, CODE.invalid, 'Not a JSON-RPC 2.0 request');
  const method = m.method;
  if (!('id' in m)) return { status: 202 }; // a notification: heard, nothing to say
  const id = m.id as Id;
  if (!(typeof id === 'string' || (typeof id === 'number' && Number.isFinite(id)))) return fail(400, null, CODE.invalid, 'id must be a string or a number');
  if (m.params !== undefined && !isObj(m.params)) return fail(400, id, CODE.params, 'params must be an object');
  const params = (m.params ?? {}) as Record<string, unknown>, meta = isObj(params._meta) ? params._meta : {};
  const said = meta[`${P}protocolVersion`], sent = header('mcp-protocol-version');

  if (said === undefined && sent !== null && !ALL.includes(sent)) return fail(400, id, CODE.version, 'Unsupported protocol version', { supported: MODERN, requested: sent });
  if (said !== undefined || (sent !== null && !(LEGACY as readonly string[]).includes(sent))) {
    // The current protocol: the version is on every request, and what the headers say must be what the body says.
    if (typeof said !== 'string') return fail(400, id, CODE.params, `_meta["${P}protocolVersion"] is required`);
    if (sent !== said) return fail(400, id, CODE.header, `Header mismatch: MCP-Protocol-Version is ${sent === null ? 'missing' : `'${sent}'`}, the body says '${said}'`);
    if (!(MODERN as readonly string[]).includes(said)) return fail(400, id, CODE.version, 'Unsupported protocol version', { supported: MODERN, requested: said });
    if (!isObj(meta[`${P}clientCapabilities`])) return fail(400, id, CODE.params, `_meta["${P}clientCapabilities"] is required`);
    if (header('mcp-method') !== method) return fail(400, id, CODE.header, `Header mismatch: Mcp-Method must be '${method}'`);
    if (method === 'tools/call' && headerValue(header('mcp-name')) !== params.name) return fail(400, id, CODE.header, 'Header mismatch: Mcp-Name must be the name in the body');
    const done = (result: Record<string, unknown>): Reply => ({ status: 200, body: { jsonrpc: '2.0', id, result: { resultType: 'complete', ...result, _meta: { [`${P}serverInfo`]: INFO } } } });
    if (method === 'server/discover') return done({ supportedVersions: MODERN, capabilities: { tools: {} }, instructions: INSTRUCTIONS, ttlMs: DAY, cacheScope: 'public' });
    if (method === 'tools/list') return done({ ...listTools(), ttlMs: DAY, cacheScope: 'public' });
    if (method === 'tools/call') return call(id, params, d, done);
    return fail(404, id, CODE.method, `Method not found: ${method}`);
  }

  const done = (result: Record<string, unknown>): Reply => ({ status: 200, body: { jsonrpc: '2.0', id, result } });
  if (method === 'initialize') {
    const want = params.protocolVersion;
    return done({ protocolVersion: (LEGACY as readonly unknown[]).includes(want) ? want : LEGACY[0], capabilities: { tools: {} }, serverInfo: INFO, instructions: INSTRUCTIONS });
  }
  if (method === 'ping') return done({});
  if (method === 'tools/list') return done(listTools());
  if (method === 'tools/call') return call(id, params, d, done);
  return fail(200, id, CODE.method, `Method not found: ${method}`); // the older versions carry this error in a 200
}

const listTools = () => ({ tools: TOOLS.map(({ name, title, description, inputSchema }) => ({ name, title, description, inputSchema, annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } })) });

function call(id: string | number, params: Record<string, unknown>, d: MachineData, done: (r: Record<string, unknown>) => Reply): Reply {
  const tool = TOOLS.find((t) => t.name === params.name);
  if (!tool) return fail(400, id, CODE.params, `Unknown tool: ${String(params.name).slice(0, 80)}. Hum has ${TOOLS.map((t) => t.name).join(', ')}.`);
  if (params.arguments !== undefined && !isObj(params.arguments)) return fail(400, id, CODE.params, 'arguments must be an object');
  // A wrong name for an argument is said out loud. Ignored, "place": "Ireland" would come back as every place there is.
  const args = (params.arguments ?? {}) as Record<string, unknown>, schema = tool.inputSchema as { properties: Record<string, { type: string }>; required?: string[] };
  const wrong = [...Object.keys(args).filter((k) => !Object.hasOwn(schema.properties, k)).map((k) => `no argument "${k.slice(0, 40)}"`), ...(schema.required ?? []).filter((k) => args[k] === undefined).map((k) => `"${k}" is missing`), ...Object.keys(args).filter((k) => Object.hasOwn(schema.properties, k) && args[k] !== undefined && typeof args[k] !== schema.properties[k]!.type).map((k) => `"${k}" must be a ${schema.properties[k]!.type}`)];
  const said = `${tool.name}: ${wrong.join('; ')}. It takes ${Object.keys(schema.properties).join(', ')}.`;
  const r = wrong.length ? { text: said, data: { error: said }, isError: true } : tool.run(args, d);
  return done({ content: [{ type: 'text', text: r.text }], structuredContent: r.data, isError: !!r.isError });
}
