// npm run night: the night floor of every US grid zone, from the US energy agency's hourly files (EIA-930).
//   npm run night                 reads the two newest half-year files and updates those years
//   npm run night -- --all        reads every file since 2019 again (about 420 MB, nothing is kept but the floors)
//   npm run night -- --gb         Great Britain, from its grid operator's half-hourly files (all years)
//   npm run night -- --ireland    reads EirGrid's quarter-hourly files and the statistics office's meters: the test (needs `unzip`)
// The recipe is src/night/floor.ts. Results go to data/night/. Nothing is estimated here: these are the grids' own figures.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { shiftOf, spreadOf, yearFloor, type BritainNight, type IrelandNight, type Night, type UsNight, type Years } from '../src/night/floor';

const EIA = 'https://www.eia.gov/electricity/gridmonitor/sixMonthFiles', US = 'data/night/us.json', IE = 'data/night/ireland.json', GB = 'data/night/gb.json';
const today = new Date().toISOString().slice(0, 10), args = process.argv.slice(2);
type Nights = Map<string, Map<string, Night>>; // zone -> day -> its first six hours
const put = (n: Nights, zone: string, day: string, hour: number, mw: number) => {
  let z = n.get(zone); if (!z) n.set(zone, (z = new Map()));
  let d = z.get(day); if (!d) z.set(day, (d = { day, hours: new Array<number | undefined>(6).fill(undefined) }));
  d.hours[hour] = mw;
};
const floorsOf = (days: Map<string, Night>): Years => {
  const by = new Map<string, Night[]>();
  for (const n of days.values()) { const y = n.day.slice(0, 4); by.set(y, [...(by.get(y) ?? []), n]); }
  return Object.fromEntries([...by].flatMap(([y, l]) => { const f = yearFloor(l); return f ? [[y, f]] : []; }).sort());
};

async function us(): Promise<void> {
  const y = Number(today.slice(0, 4)), years = args.includes('--all') ? Array.from({ length: y - 2018 }, (_, i) => 2019 + i) : [y - (today.slice(5, 7) === '01' ? 1 : 0), y];
  const files = [...new Set(years)].flatMap((x) => [`EIA930_SUBREGION_${x}_Jan_Jun.csv`, `EIA930_SUBREGION_${x}_Jul_Dec.csv`]), nights: Nights = new Map();
  let to = '';
  const read = async (f: string) => {
    const r = await fetch(`${EIA}/${f}`, { signal: AbortSignal.timeout(280_000) });
    if (r.status === 404) return console.log(`${f}: not there yet`);
    if (!r.ok || !r.body) throw new Error(`${f}: HTTP ${r.status}`);
    let head = true, n = 0;
    for await (const line of createInterface({ input: Readable.fromWeb(r.body as never), crlfDelay: Infinity })) {
      if (head) { head = false; if (!/^"?Balancing Authority"?,"?Data Date"?,"?Hour Number"?,"?Sub-Region"?,"?Demand \(MW\)"?/.test(line)) throw new Error(`${f}: its columns changed`); continue; }
      const [ba, date, hour, sub] = line.split(',', 4) as [string, string, string, string], h = Number(hour) - 1;
      if (!(h >= 0 && h < 6)) continue;
      const m = /^[^,]*,[^,]*,[^,]*,[^,]*,(?:"([\d,.-]+)"|([\d.-]+)),/.exec(line), mw = m ? Number((m[1] ?? m[2])!.replaceAll(',', '')) : NaN;
      const [mo, d, yr] = date.split('/') as [string, string, string], day = `${yr}-${mo}-${d}`;
      if (Number.isFinite(mw)) { put(nights, `${ba} ${sub}`, day, h, mw); n++; if (day > to) to = day; }
    }
    console.log(`${f}: ${n} night hours`);
  };
  for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map(read));
  const old: UsNight | null = existsSync(US) ? (JSON.parse(readFileSync(US, 'utf8')) as UsNight) : null, zones: UsNight['zones'] = args.includes('--all') ? {} : { ...(old?.zones ?? {}) };
  for (const [z, days] of [...nights].sort()) zones[z] = { ...zones[z], ...floorsOf(days) };
  if (nights.size < 70) throw new Error(`only ${nights.size} zones: something is wrong with the files`);
  const rows = Object.entries(zones).sort(([a], [b]) => (a < b ? -1 : 1)).map(([z, v]) => `  ${JSON.stringify(z)}: ${JSON.stringify(v)}`);
  writeFileSync(US, `{\n "source": ${JSON.stringify(EIA)},\n "updated": "${today}",\n "to": "${to}",\n "zones": {\n${rows.join(',\n')}\n }\n}\n`);
  console.log(`${US}: ${rows.length} zones, nights to ${to}`);
}

/** Demand by the hour from one of EirGrid's workbooks: the columns are found by name, because they move from year to year. */
async function workbook(url: string, nights: Nights, dark: Map<string, { month: number; hour: number; mw: number }[]>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'hum-night-')), f = join(dir, 'x.xlsx');
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(280_000) });
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    writeFileSync(f, new Uint8Array(await r.arrayBuffer()));
    const part = async function* (name: string, end: string) {
      const p = spawn('unzip', ['-p', f, name]); p.stdout.setEncoding('utf8');
      let buf = '';
      for await (const c of p.stdout) { buf += c as string; let i: number; while ((i = buf.indexOf(end)) >= 0) { yield buf.slice(0, i); buf = buf.slice(i + end.length); } }
    };
    const words: string[] = [];
    for await (const s of part('xl/sharedStrings.xml', '</si>')) words.push([...s.matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]).join(''));
    let cols: Record<string, string> | null = null;
    const sums = new Map<string, { s: number; n: number }>();
    for await (const row of part('xl/worksheets/sheet1.xml', '</row>')) {
      const cells = Object.fromEntries([...row.matchAll(/<c r="([A-Z]+)\d+"([^>]*)>(?:<f[^>]*>[^<]*<\/f>)?<v>([^<]*)<\/v>/g)].map((m) => [m[1]!, /t="s"/.test(m[2]!) ? words[Number(m[3])]! : m[3]!]));
      if (!cols) { cols = Object.fromEntries(Object.entries(cells).map(([c, v]) => [v.trim(), c])); if (!cols['IE Demand'] || !cols['NI Demand']) throw new Error(`${url}: no demand columns`); continue; }
      const t = Number(cells[cols.DateTime ?? 'A']); if (!(t > 40000)) continue;
      const min = Math.round((t - 25569) * 1440), at = new Date(min * 60_000), h = at.getUTCHours();
      const winter = [0, 1, 10, 11].includes(at.getUTCMonth()) && h >= 17;
      if (h >= 6 && !winter) continue;
      for (const k of ['IE', 'NI']) { const v = Number(cells[cols[`${k} Demand`]!]); if (!(v > 0)) continue; const id = `${k}|${at.toISOString().slice(0, 10)}|${h}`, s = sums.get(id) ?? { s: 0, n: 0 }; s.s += v; s.n++; sums.set(id, s); }
    }
    for (const [id, { s, n }] of sums) if (n >= 3) { const [k, day, h] = id.split('|') as [string, string, string]; if (Number(h) < 6) put(nights, k, day, Number(h), s / n); if (k === 'IE') { const y = day.slice(0, 4); dark.set(y, dark.get(y) ?? []); dark.get(y)!.push({ month: Number(day.slice(5, 7)), hour: Number(h), mw: s / n }); } }
    console.log(`${url.split('/').at(-1)}: ${sums.size} night hours`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function ireland(): Promise<void> {
  const base = 'https://cms.eirgrid.ie/sites/default/files/publications/System-Data-Qtr-Hourly', nights: Nights = new Map(), dark = new Map<string, { month: number; hour: number; mw: number }[]>();
  for (const f of ['2014-2015', '2016-2017', '2018-2019', '2020-2021', '2022-2023_0', '2024', '2025-v13', '2026-V11']) await workbook(`${base}-${f}.xlsx`, nights, dark);
  const r = await fetch('https://ws.cso.ie/public/api.restful/PxStat.Data.Cube_API.ReadDataset/MEC02/JSON-stat/2.0/en'), d = (await r.json()) as { id: string[]; size: number[]; value: (number | null)[]; dimension: Record<string, { category: { index: string[]; label: Record<string, string> } }> };
  const q = d.dimension['TLIST(Q1)']!.category.index, kind = d.id.at(-1)!, c = d.dimension[kind]!.category, k = c.index.findIndex((x) => c.label[x] === 'Data centres'), meters: Record<string, number[]> = {};
  if (k < 0 || d.id.indexOf('TLIST(Q1)') !== 1) throw new Error('MEC02: its layout changed');
  q.forEach((t, i) => { const v = d.value[i * d.size[2]! + k]; if (v != null) (meters[t.slice(0, 4)] ??= []).push(v); });
  const b = spreadOf(dark.get('2015') ?? [])!, moved = Object.fromEntries([...dark].filter(([y]) => y > '2015').sort().flatMap(([y, hs]) => { const v = spreadOf(hs); return v ? [[y, Math.round(shiftOf(b, v).shift)]] : []; })) as Record<string, number>;
  const out: IrelandNight = { updated: today, floors: { IE: floorsOf(nights.get('IE')!), NI: floorsOf(nights.get('NI')!) }, meters: Object.fromEntries(Object.entries(meters).filter(([, v]) => v.length === 4).map(([y, v]) => [y, v.reduce((a, b) => a + b, 0)])) };
  out.shift = { sealed: '2026-12-27T10:59:13Z', print: 'c71ad58019b29b8b5330e8c1ffaa1dd15541c062efc6067596003eab5dd6b40a', from: 2015, mw: Object.fromEntries(Object.entries(moved).filter(([y]) => out.meters[y])) };
  writeFileSync(IE, `${JSON.stringify(out, null, 1)}\n`);
  console.log(IE, out.floors.IE, out.meters);
}

/** Great Britain: the operator's demand, plus the small wind farms it can't meter and estimates (they hide demand from it). */
async function britain(): Promise<void> {
  const list = (await (await fetch('https://api.neso.energy/api/3/action/package_show?id=historic-demand-data')).json()) as { result: { resources: { name: string; url: string }[] } };
  const nights: Nights = new Map(), half = new Map<string, number[]>(), MON = 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC';
  // Three ways of writing a day, one a file: 01-JAN-2019, 01-Jan-23, 2026-01-01.
  const dayOf = (x: string) => { const m = /^(\d{2})-([A-Za-z]{3})-(\d{2}|\d{4})$/.exec(x); return m ? `${m[3]!.length === 2 ? `20${m[3]}` : m[3]}-${String(MON.indexOf(m[2]!.toUpperCase()) / 3 + 1).padStart(2, '0')}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(0, 10) : null; };
  let to = '';
  for (const { name, url } of list.result.resources.filter((x) => /^Historic Demand Data 20(?:19|[2-9]\d)$/.test(x.name))) {
    const r = await fetch(url, { signal: AbortSignal.timeout(120_000) }); if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
    const [head, ...rows] = (await r.text()).replace(/"/g, '').trim().split(/\r?\n/), c = head!.split(','), at = (n: string) => c.indexOf(n), d = at('SETTLEMENT_DATE'), p = at('SETTLEMENT_PERIOD'), nd = at('ND'), w = at('EMBEDDED_WIND_GENERATION'), fa = at('FORECAST_ACTUAL_INDICATOR');
    if ([d, p, nd, w].some((i) => i < 0)) throw new Error(`${name}: its columns changed`);
    let n = 0;
    for (const row of rows) {
      const v = row.split(','), per = Number(v[p]); if (!(per >= 1 && per <= 12) || (fa >= 0 && v[fa] !== 'A')) continue; // this year's file ends in forecasts
      const day = dayOf(v[d]!); if (!day) throw new Error(`${name}: a day written as "${v[d]}"`);
      const k = `${day}|${Math.floor((per - 1) / 2)}`; half.set(k, [...(half.get(k) ?? []), Number(v[nd]) + Number(v[w])]); n++; if (day > to) to = day;
    }
    console.log(`${name}: ${n} half-hours of night`);
  }
  for (const [k, v] of half) if (v.length === 2) { const [day, h] = k.split('|') as [string, string]; put(nights, 'GB', day, Number(h), (v[0]! + v[1]!) / 2); }
  const out: BritainNight = { source: 'https://www.neso.energy/data-portal/historic-demand-data', updated: today, to, years: floorsOf(nights.get('GB')!) };
  writeFileSync(GB, `${JSON.stringify(out, null, 1)}\n`); console.log(GB, to, out.years);
}

await (args.includes('--ireland') ? ireland() : args.includes('--gb') ? britain() : us());
