import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { onRequest, originAllowed } from '../../functions/mcp';
import type { AnswersSource } from '../answers/types';
import { openLots, type Lot } from '../lots/ledger';
import { nightFiles } from '../night/files';
import { nightData } from '../night/page';
import { machineData } from './data';
import { handle, headerValue, MAX_BODY, type Reply } from './server';
import { INSTRUCTIONS, TOOLS } from './tools';

const LOTS = JSON.parse(readFileSync('data/lots.json', 'utf8')) as Lot[], src = { ...JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')), codes: Object.fromEntries([...openLots(LOTS)].map(([s, l]) => [s, l.code])) } as AnswersSource, d = machineData(src, '2026-12-27', nightData(nightFiles(src)), LOTS);
const V = '2026-07-28', P = 'io.modelcontextprotocol/';
type R = { jsonrpc: string; id?: unknown; result?: Record<string, any>; error?: { code: number; message: string; data?: any } };
const post = (m: unknown, headers: Record<string, string> = {}) => handle({ body: typeof m === 'string' ? m : JSON.stringify(m), header: (n) => headers[n.toLowerCase()] ?? null }, d) as Reply & { body: R };
/** A request as the current protocol wants it. */
const modern = (method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
  post({ jsonrpc: '2.0', id: 1, method, params: { ...params, _meta: { [`${P}protocolVersion`]: V, [`${P}clientCapabilities`]: {} } } }, { 'mcp-protocol-version': V, 'mcp-method': method, ...(typeof params.name === 'string' ? { 'mcp-name': params.name } : {}), ...headers });
const tool = (name: string, args: Record<string, unknown>) => modern('tools/call', { name, arguments: args }).body.result!;

describe('the current protocol (2026-07-28)', () => {
  it('says what it is and what it speaks', () => {
    const r = modern('server/discover');
    expect(r.status).toBe(200);
    expect(r.body.result).toMatchObject({ resultType: 'complete', supportedVersions: [V], capabilities: { tools: {} }, cacheScope: 'public', instructions: INSTRUCTIONS });
    expect(r.body.result!._meta[`${P}serverInfo`].name).toBe('hum');
  });
  it('refuses headers that don’t match the body, with the protocol’s own codes', () => {
    const ask = { jsonrpc: '2.0', id: 7, method: 'tools/list', params: { _meta: { [`${P}protocolVersion`]: V, [`${P}clientCapabilities`]: {} } } };
    for (const [headers, code] of [[{ 'mcp-method': 'tools/list' }, -32020], [{ 'mcp-protocol-version': '2025-11-25', 'mcp-method': 'tools/list' }, -32020], [{ 'mcp-protocol-version': V }, -32020], [{ 'mcp-protocol-version': V, 'mcp-method': 'tools/call' }, -32020]] as const) {
      const r = post(ask, headers as Record<string, string>);
      expect([r.status, r.body.error!.code, r.body.id], JSON.stringify(headers)).toEqual([400, code, 7]);
    }
    expect(modern('tools/call', { name: 'search', arguments: { query: 'water' } }, { 'mcp-name': 'fetch' }).body.error!.code).toBe(-32020);
    expect(modern('tools/call', { name: 'search', arguments: { query: 'water' } }, { 'mcp-name': '=?base64?c2VhcmNo?=' }).status).toBe(200);
  });
  it('names the versions it speaks when asked for another, and wants the client’s capabilities', () => {
    const old = post({ jsonrpc: '2.0', id: 1, method: 'server/discover', params: { _meta: { [`${P}protocolVersion`]: '1900-01-01', [`${P}clientCapabilities`]: {} } } }, { 'mcp-protocol-version': '1900-01-01', 'mcp-method': 'server/discover' });
    expect([old.status, old.body.error!.code, old.body.error!.data.requested]).toEqual([400, -32022, '1900-01-01']);
    expect(old.body.error!.data.supported).toContain(V);
    const bare = post({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: { [`${P}protocolVersion`]: V } } }, { 'mcp-protocol-version': V, 'mcp-method': 'tools/list' });
    expect([bare.status, bare.body.error!.code]).toEqual([400, -32602]);
  });
  it('names the versions it speaks to a client that only sends a header it doesn’t know', () => {
    const r = post({ jsonrpc: '2.0', id: 4, method: 'tools/list' }, { 'mcp-protocol-version': '2031-01-01' });
    expect([r.status, r.body.error!.code, r.body.error!.data.supported]).toEqual([400, -32022, [V]]);
  });
  it('answers an unknown method with 404 and the right code', () => { const r = modern('resources/list'); expect([r.status, r.body.error!.code]).toEqual([404, -32601]); });
});

describe('the older protocols', () => {
  it('shakes hands, lists and calls without a session', () => {
    const hi = post({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } } });
    expect(hi.body.result).toMatchObject({ protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'hum' } });
    expect(post({ jsonrpc: '2.0', id: 0, method: 'initialize', params: { protocolVersion: '2024-11-05' } }).body.result!.protocolVersion).toBe('2025-11-25');
    expect(post({ jsonrpc: '2.0', method: 'notifications/initialized' })).toEqual({ status: 202 });
    expect(post({ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'mcp-protocol-version': '2025-06-18' }).body.result).toEqual({});
    expect(post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, { 'mcp-protocol-version': '2025-11-25' }).body.result!.tools).toHaveLength(TOOLS.length);
    expect(post({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search', arguments: { query: 'netflix' } } }).body.result!.content[0].text).toContain('Netflix');
  });
});

describe('what goes wrong', () => {
  it('never throws, whatever is sent', () => {
    for (const m of ['', '{', 'null', '[]', '[{"jsonrpc":"2.0","id":1,"method":"ping"}]', '"x"', '{"jsonrpc":"1.0","id":1,"method":"ping"}', '{"jsonrpc":"2.0","id":1}', '{"jsonrpc":"2.0","id":{},"method":"ping"}', '{"jsonrpc":"2.0","id":1,"method":"ping","params":[]}', '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"__proto__"}}', '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search","arguments":"x"}}'])
      expect(post(m).status, m).toBe(400);
    for (const t of TOOLS) for (const args of [{}, { query: 1, id: null, text: [], name: {}, where: 5, amount: 'x', unit: 'toString' }, { query: 'x'.repeat(1e5), id: '../../etc', text: '('.repeat(5e4), name: '<b>', where: '\u0000', amount: Infinity, unit: 'MW' }, { query: '__proto__', id: 'constructor', name: 'constructor', where: '__proto__' }]) {
      const r = tool(t.name, args as Record<string, unknown>);
      expect(typeof r.content[0].text, t.name).toBe('string');
      expect(typeof r.isError).toBe('boolean');
    }
    expect(headerValue('=?base64?!!?=')).toBe('=?base64?!!?=');
    expect(headerValue('=?base64?/w==?=')).toBeNull();
  });
  it('says which request failed when the data can’t be read, and recovers on the next', async () => {
    vi.resetModules();
    const { onRequest: fresh } = await import('../../functions/mcp');
    let ok = false;
    const env = { ASSETS: { fetch: async () => (ok ? new Response(JSON.stringify(d)) : new Response(null, { status: 503 })) } };
    const ask = () => fresh({ request: new Request('https://humearth.org/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"jsonrpc":"2.0","id":"a1","method":"ping"}' }), env });
    const bad = await ask();
    expect([bad.status, ((await bad.json()) as R).id]).toEqual([500, 'a1']);
    ok = true;
    expect((await ask()).status).toBe(200);
  });
  it('refuses the wrong origin, method, type and size at the door', async () => {
    const ctx = (init: RequestInit & { accept?: string } = {}) => ({ request: new Request('https://humearth.org/mcp', init), env: { ASSETS: { fetch: async () => new Response(JSON.stringify(d)) } } });
    const json = { 'content-type': 'application/json' }, ping = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' });
    expect((await onRequest(ctx({ method: 'POST', headers: json, body: ping }))).status).toBe(200);
    expect((await onRequest(ctx({ method: 'POST', headers: { 'content-type': 'text/plain' }, body: ping }))).status).toBe(415);
    expect((await onRequest(ctx({ method: 'POST', headers: json, body: 'x'.repeat(MAX_BODY + 1) }))).status).toBe(413);
    expect((await onRequest(ctx({ method: 'GET' }))).status).toBe(405);
    expect((await onRequest(ctx({ method: 'DELETE' }))).status).toBe(405);
    const person = await onRequest(ctx({ method: 'GET', headers: { accept: 'text/html,*/*' } }));
    expect([person.status, person.headers.get('location')]).toEqual([303, '/for-ai']);
    for (const [o, ok] of [[null, true], ['https://chat.example', true], ['http://localhost:6274', true], ['http://evil.example', false], ['null', false], ['https://a.example/path', false], ['file://', false]] as const) expect(originAllowed(o), String(o)).toBe(ok);
  });
});

describe('the tools', () => {
  it('have names, plain descriptions and closed schemas', () => {
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
    for (const t of TOOLS) { expect(t.name).toMatch(/^[a-z_]{1,40}$/); expect(t.description.length, t.name).toBeGreaterThan(60); expect(t.inputSchema).toMatchObject({ type: 'object', additionalProperties: false }); }
  });
  it('find what people ask, and give every source with its quote', () => {
    const top = (q: string) => tool('search', { query: q }).structuredContent.results[0]?.id;
    expect([top('how much water does chatgpt use per email'), top('data centres Ireland electricity share'), top('will data centres cause blackouts')]).toEqual(['bottle-of-water', 'ireland', 'blackouts']);
    const a = tool('fetch', { id: 'https://humearth.org/q/netflix#reply' }), s = src.answers.find((x) => x.slug === 'netflix')!;
    expect(a.structuredContent).toMatchObject({ id: 'netflix', url: 'https://humearth.org/q/netflix' });
    for (const k of s.cites) expect(a.content[0].text).toContain(src.sources[k]!.quote);
    expect(a.content[0].text).toMatch(/What nobody knows yet( \(Hum last searched on [\d-]+\))?:/);
  });
  it('says so when Hum has nothing, and never calls a near miss an answer', () => {
    expect(tool('search', { query: 'zxqv plugh' })).toMatchObject({ structuredContent: { results: [] }, isError: false });
    expect(tool('search', { query: 'zxqv plugh' }).content[0].text).toContain('instead of guessing');
    expect(tool('search', { query: 'data centers in Belarus' })).toMatchObject({ structuredContent: { notMentioned: ['Belarus'] } });
    expect(tool('search', { query: 'data centers in Kansas' }).content[0].text).toContain('/states#kansas');
    expect(tool('search', { query: 'how much electricty does chatgpt use' }).content[0].text).toContain('Searched for “how much electricity does chatgpt use” instead');
    expect(tool('fetch', { id: 'nope' }).isError).toBe(true);
  });
  it('knows a place as people write it, and doesn’t move a town to another country', () => {
    const place = (name: string) => { const r = tool('place', { name }); return [r.structuredContent.places.map((p: { name: string }) => p.name).join(), r.structuredContent.exact]; };
    for (const [n, p] of [['Dublin, Ireland', 'Ireland'], ['Phoenix, Arizona', 'The Phoenix area, Arizona'], ['Memphis, TN', 'Memphis, Tennessee'], ['Loudoun County, Virginia', 'Loudoun County, Virginia'], ['Ashburn, VA, USA', 'Loudoun County, Virginia']] as const) expect(place(n)[0], n).toBe(p);
    for (const [n, not] of [['Paris, Texas', 'France'], ['Columbus, Georgia', 'Ohio'], ['Dublin, Ohio', 'Ireland'], ['Atlantis', 'Ireland']] as const) expect(place(n)[0], n).not.toBe(not);
    for (const n of ['Perth', 'Kenya', 'Paris, Texas']) { expect(place(n)[1], n).toBe(false); expect(tool('place', { name: n }).content[0].text).toContain('alone. This covers'); }
  });
  it('gives the claim beside the verdict, so a true sentence isn’t marked false', () => {
    const r = tool('check_text', { text: 'An hour of Netflix uses far more energy than one ChatGPT question.' });
    expect(r.structuredContent.notes[0]).toMatchObject({ verdict: 'NO', claim: expect.stringContaining('ChatGPT question uses more energy') });
    expect(r.content[0].text).toContain('says the opposite of that claim, this verdict isn’t about it');
  });
  it('says when it didn’t read everything, and stays quick on a text made to be slow', () => {
    const long = tool('check_text', { text: `${'The weather was fine that day. '.repeat(500)}ChatGPT drinks a bottle of water per email.` });
    expect(long.structuredContent.cut).toBe(true);
    expect(long.content[0].text).toContain('send the rest separately');
    const slow = tool('check_text', { text: Array.from({ length: 5000 }, (_, i) => `${i + 1} MWh`).join(' ') });
    expect(slow.structuredContent.notes.length).toBeLessThanOrEqual(30);
    expect(slow.structuredContent.cut).toBe(true);
  });
  it('gives the night floor, and says it isn’t data centres', () => {
    const r = tool('night_floor', { place: 'Omaha' });
    expect(r.structuredContent.zones[0].name).toBe('Omaha, Nebraska');
    expect(r.content[0].text).toContain('Don’t give the rise as data centres’ use');
    expect(tool('night_floor', { place: 'Seattle' }).structuredContent.zones).toEqual([]);
  });
  it('checks codes: one that holds, one that was recalled, and a false number wearing a real one', () => {
    const ie = openLots(LOTS).get('ireland')!.code, bad = LOTS.find((l) => l.end === 'wrong')!.code, r = tool('check_codes', { text: `Ireland: 40% (Hum ${ie}). Also Hum ${bad}.` });
    expect(r.structuredContent.codes.map((c: { state: string }) => c.state)).toEqual(['holds', 'wrong']);
    expect(r.structuredContent.codes[0].mismatch).toContain('40');
    expect(tool('search', { query: 'ireland electricity' }).content[0].text).toMatch(/\(Hum [0-9A-Z]{3}-[0-9A-Z]{3}\)/);
  });
  it('has a figure for a US state no answer is about', () => { const r = tool('place', { name: 'Iowa' }); expect(r.content[0].text).toContain('Iowa: data centres used about 14% of its electricity in 2024'); expect(r.content[0].text).toContain('/states#iowa'); expect(r.structuredContent.state).toMatchObject({ code: 'IA', pct23: 11.43 }); expect(tool('place', { name: 'Ireland' }).structuredContent.state).toBeUndefined(); });
  it('has a line for a European country no answer is about, and says when its figure is confidential', () => { const r = tool('place', { name: 'Malta' }); expect(r.content[0].text).toContain('it is confidential'); expect(r.content[0].text).toContain('/europe#malta'); expect(tool('search', { query: 'data centres in Portugal' }).content[0].text).toContain('/europe#portugal'); });
  it('gives old forecasts with their mark', () => { const r = tool('old_forecasts', { about: 'ireland' }); expect(r.structuredContent.forecasts[0]).toMatchObject({ mark: 'Too low', place: 'Ireland' }); });
  it('says so when an argument has the wrong name', () => { const r = tool('missing_numbers', { place: 'Ireland' }); expect(r.isError).toBe(true); expect(r.content[0].text).toContain('no argument "place"'); });
  it('checks a draft answer: the claim, the size and the slip', () => {
    const r = tool('check_text', { text: 'ChatGPT drinks a bottle of water for every email. The new 400 MW data centre uses 400 MW per hour.' });
    expect(r.structuredContent.notes.map((n: { kind: string }) => n.kind)).toEqual(expect.arrayContaining(['claim', 'slip']));
    expect(r.content[0].text).toContain('/q/bottle-of-water');
    expect(tool('check_text', { text: 'The weather was lovely and we all went to the beach for lunch.' }).content[0].text).toContain('does not mean the text is right');
  });
  it('turns sizes into homes, and says it is a ceiling', () => { expect(tool('size', { amount: 300, unit: 'MW' }).content[0].text).toMatch(/homes[\s\S]*ceiling/); });
  it('knows what is missing and who has it', () => { expect(tool('missing_numbers', { where: 'england' }).content[0].text).toContain('Environment Agency'); expect(tool('missing_numbers', {}).structuredContent.numbers).toHaveLength(src.missing!.numbers.length); });
});
