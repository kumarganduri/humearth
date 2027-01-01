import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { onRequestGet, onRequestPost } from '../functions/share';
import { textFromHash } from './answers/read';

type Handler = (e: { request: Request; respondWith: (r: Promise<Response>) => void }) => void;
const code = readFileSync('public/sw.js', 'utf8'), on: Record<string, Handler> = {};
runInNewContext(code, { self: { addEventListener: (n: string, f: Handler) => { on[n] = f; }, location: { origin: 'https://humearth.org' }, skipWaiting: () => 0, clients: { claim: () => 0 } }, URL, Response, String, encodeURIComponent });
const send = async (fields: Record<string, string> | null, path = '/share', method = 'POST'): Promise<string | null> => {
  let answer: Promise<Response> | null = null; const body = fields && new FormData(); if (body) for (const [k, v] of Object.entries(fields!)) body.set(k, v);
  on.fetch!({ request: new Request(`https://humearth.org${path}`, { method, ...(method === 'POST' ? { body: body ?? 'x' } : {}) }), respondWith: (r) => { answer = r; } });
  return answer && (await (answer as Promise<Response>)).headers.get('location');
};
const at = (l: string | null) => ({ path: new URL(l!).pathname, text: textFromHash(new URL(l!).hash)?.text ?? null });

describe('Share to Hum', () => {
  it('a story goes to the reader, with its headline, whole', async () => {
    expect(at(await send({ title: 'A big plan', text: 'A data centre may use 5 million gallons of water a day, “the firm said”.' }))).toEqual({ path: '/read', text: 'A big plan\n\nA data centre may use 5 million gallons of water a day, “the firm said”.' });
    expect(at(await send({ title: 'Plan', text: 'Plan: a data centre is coming to town.' })).text).toBe('Plan: a data centre is coming to town.');
  });
  it('an answer with links goes to its sources; a bare link gets an honest page', async () => {
    expect(at(await send({ text: 'Data centres used 23% of the power (https://a.example/x).' })).path).toBe('/where');
    for (const f of ([{ title: 'A headline here for you', url: 'https://news.example/a' }, { text: 'https://news.example/a' }, { text: '' }] as Record<string, string>[])) expect(await send(f)).toBe('https://humearth.org/read#link');
    expect(await send(null)).toBe('https://humearth.org/read#link');
  });
  it('takes 40,000 letters and no more', async () => { expect(at(await send({ text: 'word '.repeat(20_000) })).text!.length).toBeLessThanOrEqual(40_000); });
  it('touches nothing else, and keeps nothing', async () => {
    expect(await send({ text: 'a b c d' }, '/api/ask')).toBeNull(); expect(await send(null, '/share', 'GET')).toBeNull(); expect(await send(null, '/', 'GET')).toBeNull();
    expect(code.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*\*.*?\*\//g, '')).not.toMatch(/caches|indexedDB|fetch\(|importScripts|console/);
  });
  it('the server’s safety net never reads what came', async () => {
    const request = new Request('https://humearth.org/share', { method: 'POST', body: 'secret' }); const r = onRequestPost({ request });
    expect(r.headers.get('location')).toBe('https://humearth.org/read#again'); expect(request.bodyUsed).toBe(false);
    expect(onRequestGet({ request: new Request('https://humearth.org/share') }).headers.get('location')).toBe('https://humearth.org/anywhere#phone');
  });
  it('the home-screen file asks for a share the way this file answers it', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { share_target: unknown };
    expect(m.share_target).toEqual({ action: '/share', method: 'POST', enctype: 'multipart/form-data', params: { title: 'title', text: 'text', url: 'url' } });
  });
});
