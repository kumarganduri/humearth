import { describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/api/ask';

const URL_ = 'https://humearth.org/api/ask';
const HEADERS = { origin: 'https://humearth.org', 'content-type': 'application/json' };
const post = (body: BodyInit, headers: Record<string, string> = {}) =>
  new Request(URL_, { method: 'POST', headers: { ...HEADERS, ...headers }, body, duplex: 'half' } as RequestInit);
const kv = () => ({ put: vi.fn(async () => {}) });

describe('POST /api/ask', () => {
  it('keeps the cleaned text and the day, and nothing else', async () => {
    const ASKED = kv();
    const res = await onRequest({ request: post(JSON.stringify({ text: 'tiktok jo@example.com', name: 'Jo' })), env: { ASKED } });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const [key, value, opts] = ASKED.put.mock.calls[0] as unknown as [string, string, { metadata: object }];
    expect(key).toMatch(/^\d{4}-\d\d-\d\d:[0-9a-f-]{36}$/);
    expect(value).toBe('tiktok');
    expect(opts.metadata).toEqual({ text: 'tiktok', day: key.slice(0, 10) });
  });
  it('a store that fails gets the same reply as no store at all', async () => {
    const body = JSON.stringify({ text: 'water in Arizona' });
    const none = await onRequest({ request: post(body), env: {} });
    const broken = await onRequest({ request: post(body), env: { ASKED: { put: async () => { throw new Error('KV is down'); } } } });
    expect([none.status, broken.status]).toEqual([503, 503]);
    expect(await broken.text()).toBe(await none.text());
  });
  it('refuses a body that says it is too long without reading it', async () => {
    const request = post('{}', { 'content-length': '5000' });
    const res = await onRequest({ request, env: { ASKED: kv() } });
    expect(res.status).toBe(413);
    expect(request.bodyUsed).toBe(false);
  });
  it('stops reading a stream once it is past the limit', async () => {
    let sent = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(c) { sent++; if (sent > 100) c.close(); else c.enqueue(new Uint8Array(1024).fill(32)); },
    });
    const res = await onRequest({ request: post(endless), env: { ASKED: kv() } });
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(10);
  });
  it('reads a stream whose letters are split between chunks', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ text: 'água em 2030' }));
    const s = new ReadableStream<Uint8Array>({ start(c) { for (const b of bytes) c.enqueue(new Uint8Array([b])); c.close(); } });
    const ASKED = kv();
    expect((await onRequest({ request: post(s), env: { ASKED } })).status).toBe(200);
    expect((ASKED.put.mock.calls[0] as unknown as string[])[1]).toBe('água em 2030');
  });
  it('refuses other sites, other methods, other types and broken JSON', async () => {
    const env = { ASKED: kv() };
    expect((await onRequest({ request: new Request(URL_), env })).status).toBe(405);
    expect((await onRequest({ request: post('{}', { origin: 'https://example.com' }), env })).status).toBe(403);
    expect((await onRequest({ request: post('{}', { 'content-type': 'text/plain' }), env })).status).toBe(415);
    for (const b of ['{', 'null', '{}']) expect((await onRequest({ request: post(b), env })).status).toBe(400);
    expect(env.ASKED.put).not.toHaveBeenCalled();
  });
});
