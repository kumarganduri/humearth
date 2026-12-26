// GET /api/grid: live grid carbon at two hubs (stage 3), fetched here so visitors' browsers only ever talk to
// humearth.org (the CSP's connect-src stays 'self'). Cached at the edge for 15 minutes: the sources update
// every 30-60 minutes, and this keeps us far inside their fair-use limits.
//
//   NESO (London, no key)  ─┐
//   EIA (PJM, EIA_API_KEY) ─┴─► src/livegrid/grid.ts parse/calc ─► { fetchedAt, regions[] }  (cache 15 min)
//        a source fails ──► that hub's last good points (own cache entry, up to 24 h; the page says how old)
//                       ──► none kept: "didn't answer just now"

import { eiaIntensity, factorsFromLb, last24h, parseNeso, type GridFile, type GridRegion } from '../../src/livegrid/grid';
import constants from '../../public/data/constants.json';

interface Env {
  EIA_API_KEY?: string;
}
interface Ctx {
  request: Request;
  env: Env;
  waitUntil: (p: Promise<unknown>) => void;
}
declare const caches: { default: { match(r: Request): Promise<Response | undefined>; put(r: Request, res: Response): Promise<void> } };

const CACHE_SECONDS = 900;
const LAST_GOOD_SECONDS = 24 * 3600;
const TIMEOUT_MS = 5000;
const NOT_CONNECTED = 'not connected yet';
const v = (constants as { values: Record<string, { mid: number }> }).values;
const FACTORS = factorsFromLb(v.coalCO2LbPerKWh!.mid, v.gasCO2LbPerKWh!.mid, v.oilCO2LbPerKWh!.mid);

class HttpError extends Error {
  constructor(readonly status: number) { super(`HTTP ${status}`); }
}

async function json(url: string): Promise<unknown> {
  const r = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'humearth.org (open-source data story)' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!r.ok) throw new HttpError(r.status);
  return r.json();
}

/** Which hub failed and how. Never the message or the address: EIA's address holds the API key. */
function logFailure(key: GridRegion['key'], e: unknown): void {
  console.log(`grid ${key} ${e instanceof HttpError ? `HTTP ${e.status}` : e instanceof Error ? e.name : 'unknown error'}`);
}

async function london(now: Date): Promise<GridRegion> {
  const base: GridRegion = {
    key: 'london',
    hub: 'London',
    kind: 'estimate',
    source: { name: 'National Energy System Operator (NESO), Carbon Intensity API', url: 'https://carbonintensity.org.uk/', licence: 'CC BY 4.0' },
    points: [],
  };
  try {
    const from = now.toISOString().slice(0, 16) + 'Z';
    base.points = last24h(parseNeso(await json(`https://api.carbonintensity.org.uk/regional/intensity/${from}/pt24h/regionid/13`)));
    if (!base.points.length) base.unavailable = 'NESO sent no data just now';
  } catch (e) {
    logFailure('london', e);
    base.unavailable = "NESO's service didn't answer just now";
  }
  return base;
}

async function virginia(now: Date, key: string | undefined): Promise<GridRegion> {
  const base: GridRegion = {
    key: 'virginia',
    hub: 'Northern Virginia',
    kind: 'calculated',
    source: { name: 'U.S. Energy Information Administration (EIA), hourly generation by fuel for the PJM grid', url: 'https://www.eia.gov/electricity/gridmonitor/' },
    points: [],
  };
  if (!key) return { ...base, unavailable: NOT_CONNECTED };
  try {
    const start = new Date(now.getTime() - 48 * 3600e3).toISOString().slice(0, 13);
    const q = new URLSearchParams({ api_key: key, frequency: 'hourly', 'data[0]': 'value', 'facets[respondent][]': 'PJM', start, 'sort[0][column]': 'period', 'sort[0][direction]': 'desc', length: '1000' });
    base.points = last24h(eiaIntensity(await json(`https://api.eia.gov/v2/electricity/rto/fuel-type-data/data/?${q}`), FACTORS));
    if (!base.points.length) base.unavailable = 'EIA sent no data just now';
  } catch (e) {
    logFailure('virginia', e);
    base.unavailable = "EIA's service didn't answer just now";
  }
  return base;
}

/** Keeps a hub's points while its source works; gives them back, for up to 24 hours, when it doesn't.
 *  The cache is a help, never a reason to fail. */
async function withLastGood(r: GridRegion, now: Date, request: Request, waitUntil: Ctx['waitUntil']): Promise<GridRegion> {
  const key = new Request(new URL(`/api/grid/last-good/${r.key}`, request.url).toString());
  if (!r.unavailable) {
    const kept = new Response(JSON.stringify({ at: now.getTime(), points: r.points }), {
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, s-maxage=${LAST_GOOD_SECONDS}`, 'x-content-type-options': 'nosniff' },
    });
    waitUntil(caches.default.put(key, kept).catch(() => {}));
    return r;
  }
  try {
    const hit = await caches.default.match(key);
    const kept = hit && ((await hit.json()) as { at: number; points: GridRegion['points'] });
    if (!kept || now.getTime() - kept.at > LAST_GOOD_SECONDS * 1000) return r;
    return { ...r, points: kept.points, unavailable: undefined };
  } catch {
    return r;
  }
}

export async function onRequestGet({ request, env, waitUntil }: Ctx): Promise<Response> {
  const cacheKey = new Request(new URL('/api/grid', request.url).toString());
  const hit = await caches.default.match(cacheKey).catch(() => undefined);
  if (hit) return hit;
  const now = new Date();
  const fetched = await Promise.all([london(now), virginia(now, env.EIA_API_KEY)]);
  // A source that just failed is retried in 2 minutes, not 15 ("not connected yet" isn't a failure).
  const failed = fetched.some((r) => r.unavailable && r.unavailable !== NOT_CONNECTED);
  const regions = await Promise.all(fetched.map((r) => (r.unavailable === NOT_CONNECTED ? r : withLastGood(r, now, request, waitUntil))));
  const body: GridFile = { fetchedAt: now.toISOString(), regions };
  const ttl = failed ? 120 : CACHE_SECONDS;
  const res = new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=${Math.min(300, ttl)}, s-maxage=${ttl}`, 'x-content-type-options': 'nosniff' },
  });
  waitUntil(caches.default.put(cacheKey, res.clone()).catch(() => {}));
  return res;
}
