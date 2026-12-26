import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GridFile } from './grid';
import { onRequestGet } from '../../functions/api/grid';

const fixture = (f: string) => readFileSync(`src/livegrid/fixtures/${f}`, 'utf8');
const KEY = 'not-a-real-key';
const NOW = Date.parse('2026-10-12T16:00:00Z');

let store: Map<string, Response>;
let logged: ReturnType<typeof vi.spyOn>;
let signals: (AbortSignal | null | undefined)[];
/** What each source does next: answers with its fixture, or fails. */
let neso: () => Response;
let eia: () => Response;

const get = async () => {
  const waits: Promise<unknown>[] = [];
  const res = await onRequestGet({ request: new Request('https://humearth.org/api/grid'), env: { EIA_API_KEY: KEY }, waitUntil: (p) => void waits.push(p) });
  await Promise.all(waits);
  const file = (await res.clone().json()) as GridFile;
  return { res, london: file.regions[0]!, virginia: file.regions[1]! };
};
/** The 15-minute entry runs out; the longer-lived ones stay. */
const expire = () => store.delete('https://humearth.org/api/grid');

beforeEach(() => {
  store = new Map();
  signals = [];
  neso = () => new Response(fixture('neso-london.json'));
  eia = () => new Response(fixture('eia-pjm.json'));
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  vi.stubGlobal('caches', { default: {
    match: async (r: Request) => store.get(r.url)?.clone(),
    put: async (r: Request, res: Response) => void store.set(r.url, res),
  } });
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    signals.push(init?.signal);
    return url.includes('api.eia.gov') ? eia() : neso();
  });
  logged = vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('GET /api/grid', () => {
  it('answers with both hubs, gives each source a time limit, and is kept 15 minutes', async () => {
    const limit = vi.spyOn(AbortSignal, 'timeout');
    const { res, london, virginia } = await get();
    expect(london.points).toHaveLength(48);
    expect(virginia.points).toHaveLength(2);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toContain('s-maxage=900');
    expect(limit.mock.calls).toEqual([[5000], [5000]]);
    expect(signals.every((s) => s instanceof AbortSignal)).toBe(true);
  });
  it('a source that fails is served from its last good points, and tried again in 2 minutes', async () => {
    const good = await get();
    expire();
    neso = () => new Response('', { status: 503 });
    eia = () => { throw new DOMException('timed out', 'TimeoutError'); };
    vi.setSystemTime(NOW + 23 * 3600e3);
    const { res, london, virginia } = await get();
    expect(london.points).toEqual(good.london.points);
    expect(virginia.points).toEqual(good.virginia.points);
    expect(london.unavailable).toBeUndefined();
    expect(res.headers.get('cache-control')).toContain('s-maxage=120');
  });
  it('an empty answer counts as a failure too', async () => {
    const good = await get();
    expire();
    neso = () => new Response('{}');
    expect((await get()).london.points).toEqual(good.london.points);
  });
  it('after 24 hours, or with nothing kept, it says the source didn’t answer', async () => {
    await get();
    expire();
    neso = () => new Response('', { status: 503 });
    vi.setSystemTime(NOW + 25 * 3600e3);
    const late = await get();
    expect(late.london).toMatchObject({ points: [], unavailable: "NESO's service didn't answer just now" });
    store.clear();
    expect((await get()).london.points).toEqual([]);
  });
  it('a cache that fails doesn’t take the figures down with it', async () => {
    vi.stubGlobal('caches', { default: { match: async () => { throw new Error('no cache'); }, put: async () => { throw new Error('no cache'); } } });
    neso = () => new Response('', { status: 503 });
    const { london, virginia } = await get();
    expect(london.unavailable).toContain('NESO');
    expect(virginia.points).toHaveLength(2);
  });
  it('logs the hub and the kind of failure, never the address or the message: the address holds the key', async () => {
    neso = () => new Response('', { status: 503 });
    eia = () => { throw new TypeError(`could not fetch https://api.eia.gov/?api_key=${KEY}`); };
    await get();
    const lines = logged.mock.calls.map((c: unknown[]) => c.join(' ')).sort();
    expect(lines).toEqual(['grid london HTTP 503', 'grid virginia TypeError']);
  });
});
