// Reads two Eurostat tables (JSON-stat) into the rows /europe shows: what each country gave for data centres, year by year,
// which years it keeps confidential, and all the electricity its final users consumed. Pure: scripts/check-europe.ts downloads.
import type { EuropeRow, EuropeSource } from '../../src/answers/europe';

export interface EuroTable { id: string[]; size: number[]; updated: string; value: Record<string, number>; status?: Record<string, string>; dimension: Record<string, { category: { index: Record<string, number>; label: Record<string, string> } }> }

/** Every cell that has a value or a mark, by country and year. Every other dimension must have been narrowed to one. */
export function cells(t: EuroTable): { geo: string; year: string; v: number | null; mark: string }[] {
  const g = t.id.indexOf('geo'), y = t.id.indexOf('time');
  t.id.forEach((d, i) => { if (i !== g && i !== y && t.size[i] !== 1) throw new Error(`the table has ${t.size[i]} kinds of ${d}, not one`); });
  const key = (d: string) => Object.entries(t.dimension[d]!.category.index).sort((a, b) => a[1] - b[1]).map(([k]) => k), geos = key('geo'), years = key('time');
  const out = [];
  for (let a = 0; a < geos.length; a++) for (let b = 0; b < years.length; b++) {
    const n = g < y ? a * t.size[y]! + b : b * t.size[g]! + a, v = t.value[n] ?? null, mark = (t.status?.[n] ?? '').replace('|', '');
    if (v !== null || mark) out.push({ geo: geos[a]!, year: years[b]!, v, mark });
  }
  return out;
}

const SHORT: Record<string, string> = { TR: 'Turkey' }; // the name people type; the table says Türkiye
/** Aggregates like EU27_2020 have longer codes than a country. */
const isCountry = (g: string) => /^[A-Z]{2}$/.test(g) && g !== 'LI';

export function readEurope(use: EuroTable, total: EuroTable, old?: EuropeSource): EuropeSource {
  const rows: Record<string, EuropeRow> = {}, names = use.dimension.geo!.category.label;
  for (const [g, name] of Object.entries(names)) if (isCountry(g)) rows[g] = { name: SHORT[g] ?? name };
  const years = Object.keys(use.dimension.time!.category.index).sort(), year = years.at(-1)!;
  for (const c of cells(use)) {
    const r = rows[c.geo]; if (!r) continue;
    if (c.v !== null) (r.gwh ??= {})[c.year] = c.v;
    if (c.mark === 'C') (r.secret ??= []).push(c.year);
    if (c.mark === 'e') (r.estimated ??= []).push(c.year);
  }
  for (const c of cells(total)) if (rows[c.geo] && c.year === year && c.v) rows[c.geo]!.total = c.v;
  return { useFrom: old?.useFrom ?? 'eu_use', totalFrom: old?.totalFrom ?? 'eu_total', year, updated: use.updated.slice(0, 10), totalsUpdated: total.updated.slice(0, 10), rows };
}

/** What is different, in words. A later update of the totals that changes no share by a tenth of a point isn't news. */
export function compareEurope(a: EuropeSource, b: EuropeSource): string[] {
  const out: string[] = [];
  if (a.year !== b.year) out.push(`the newest year is ${b.year}, Hum has ${a.year}`);
  const pct = (r: EuropeRow | undefined, y: string) => (r?.gwh?.[y] !== undefined && r.total ? (r.gwh[y]! / r.total) * 100 : null);
  for (const g of new Set([...Object.keys(a.rows), ...Object.keys(b.rows)])) {
    const x = a.rows[g], y = b.rows[g]; if (!x || !y) { out.push(`${(x ?? y)!.name}: ${x ? 'gone from' : 'new in'} the table`); continue; }
    for (const k of new Set([...Object.keys(x.gwh ?? {}), ...Object.keys(y.gwh ?? {})])) if (x.gwh?.[k] !== y.gwh?.[k]) out.push(`${x.name} ${k}: ${x.gwh?.[k] ?? 'nothing'} → ${y.gwh?.[k] ?? 'nothing'} GWh`);
    if (String(x.secret ?? '') !== String(y.secret ?? '')) out.push(`${x.name}: confidential years ${x.secret ?? 'none'} → ${y.secret ?? 'none'}`);
    const p = pct(x, a.year), q = pct(y, a.year); if (p !== null && q !== null && Math.abs(p - q) >= 0.1) out.push(`${x.name}: share ${p.toFixed(2)}% → ${q.toFixed(2)}%`);
  }
  return out;
}
