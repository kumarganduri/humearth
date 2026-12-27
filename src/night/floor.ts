// The night floor: how much electricity a place uses when almost everything is asleep. Pure.
//
//   hourly demand (the grid's own figures) ──> each night, midnight to six: its lowest three hours in a row
//        ──> the 20 quietest nights of a year, averaged ──> that year's floor, in MW
//
//   A quiet night has no heating, no air conditioning, few shops and few people awake. What is left runs all the time:
//   fridges, street lights, factories on night shift, and data centres. So when the floor rises, something new never sleeps.
//
// The recipe was written down before it was tested on Ireland, where data centres have meters of their own. There it came
// out 35% too high against a limit of 25% (LIMIT), so it FAILED as a way to count data centres, and Hum never uses it as one.
// One thing was changed after that: "lowest three hours" first meant any time of day, and with rooftop solar that can be noon.

export const QUIET = 20, HOURS = 6, MIN_NIGHTS = 330, LIMIT = 0.25;
/** The first year with every zone complete and neither lockdowns nor the long blackouts of 2019 and 2021 in its quiet nights. */
export const SINCE = 2022;
/** Smaller zones jump about when one factory opens or shuts. */
export const MIN_MW = 500;

export interface Night { day: string; hours: (number | undefined)[] }
export interface YearFloor { mw: number; nights: number }

/** One night's floor, or null when an hour is missing or makes no sense. */
export function nightFloor(hours: (number | undefined)[]): number | null {
  const h = hours.slice(0, HOURS);
  if (h.length < HOURS || h.some((x) => x === undefined || !Number.isFinite(x) || x <= 0)) return null;
  let low = Infinity;
  for (let i = 0; i + 3 <= HOURS; i++) low = Math.min(low, (h[i]! + h[i + 1]! + h[i + 2]!) / 3);
  return low;
}
const median = (x: number[]) => { const s = [...x].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };

/** A year's floor. Nights with an hour under half, or a floor over twice, the year's middle night are left out as faults. */
export function yearFloor(nights: Night[]): YearFloor | null {
  const all = nights.flatMap((n) => { const f = nightFloor(n.hours); return f === null ? [] : [{ f, low: Math.min(...(n.hours.slice(0, HOURS) as number[])) }]; });
  if (all.length < QUIET * 3) return null;
  const mid = median(all.map((x) => x.f)), ok = all.filter((x) => x.low > mid / 2 && x.f < mid * 2).map((x) => x.f).sort((a, b) => a - b);
  return ok.length < QUIET * 3 ? null : { mw: Math.round(ok.slice(0, QUIET).reduce((a, b) => a + b, 0) / QUIET), nights: ok.length };
}

export type Years = Record<string, YearFloor>;
export interface UsNight { source: string; updated: string; to: string; zones: Record<string, Years> }
export interface BritainNight { source: string; updated: string; to: string; years: Years }
export interface EuropeNight { source: string; updated: string; to: string; /** The second attempt on the Netherlands. `meters`: Statistics Netherlands, GWh supplied to data centres. */ shift: { from: number; meters: Record<string, number>; mw: Record<string, number> }; countries: Record<string, Years> }
export interface IrelandNight { updated: string; /** The second attempt (docs/sources/night-method-2.md), sealed by an outside clock before it was run. */ shift?: { sealed: string; print: string; from: number; mw: Record<string, number> }; floors: { IE: Years; NI: Years }; /** Metered use of data centres, GWh a year (Central Statistics Office). */ meters: Record<string, number> }

/** The change between two years, or null when either is missing or incomplete. */
export function change(y: Years, from: number, to: number): { mw: number; pct: number } | null {
  const a = y[from], b = y[to];
  if (!a || !b || a.nights < MIN_NIGHTS || b.nights < MIN_NIGHTS) return null;
  return { mw: b.mw - a.mw, pct: (b.mw / a.mw - 1) * 100 };
}
const hoursIn = (y: number) => (y % 4 === 0 ? 8784 : 8760);
/** Steady MW for a year's GWh. */
export const steady = (gwh: number, y: number) => (gwh * 1000) / hoursIn(y);

export interface Test { from: number; to: number; floor: number; meters: number; off: number; passed: boolean; control: number }
/** The test on Ireland: how far the rise of the floor is from what the meters say data centres added. */
export function testIreland(d: IrelandNight): Test {
  const ys = Object.keys(d.meters).map(Number).filter((y) => d.floors.IE[y]).sort((a, b) => a - b), from = ys[0]!, to = ys.at(-1)!;
  const floor = d.floors.IE[to]!.mw - d.floors.IE[from]!.mw, meters = steady(d.meters[to]!, to) - steady(d.meters[from]!, from), off = floor / meters - 1;
  return { from, to, floor, meters: Math.round(meters), off, passed: Math.abs(off) <= LIMIT, control: d.floors.NI[to]!.mw - d.floors.NI[from]!.mw };
}

// The second attempt, sealed before it was run (docs/sources/night-method-2.md): in dark winter hours, how far has the whole
// spread of demand moved up, once its stretch is taken out? It failed too, by more. Kept so anybody can run it again.
/** The 5th to 95th percentile of a year's dark winter hours. Null when a month or too many hours are missing. */
export function spreadOf(hours: { month: number; hour: number; mw: number }[]): number[] | null {
  const dark = hours.filter((h) => [1, 2, 11, 12].includes(h.month) && (h.hour >= 17 || h.hour < 6) && h.mw > 0);
  if (new Set(dark.map((h) => h.month)).size < 4 || dark.length < 120 * 13 * 0.95) return null;
  const v = dark.map((h) => h.mw).sort((a, b) => a - b), at = (p: number) => { const k = ((v.length - 1) * p) / 100, i = Math.floor(k); return v[i]! + (v[Math.min(i + 1, v.length - 1)]! - v[i]!) * (k - i); };
  return Array.from({ length: 91 }, (_, i) => at(i + 5));
}
/** Least squares: this year = shift + stretch x the base year. */
export function shiftOf(base: number[], year: number[]): { shift: number; stretch: number } {
  const n = base.length, mx = base.reduce((a, b) => a + b, 0) / n, my = year.reduce((a, b) => a + b, 0) / n;
  let xy = 0, xx = 0; base.forEach((x, i) => { xy += (x - mx) * (year[i]! - my); xx += (x - mx) ** 2; });
  return { shift: my - (xy / xx) * mx, stretch: xy / xx };
}
/** How far the second attempt was off, against the same meters. */
export function testShift(d: IrelandNight): { mw: number; meters: number; off: number } | null {
  if (!d.shift) return null;
  const to = Math.max(...Object.keys(d.shift.mw).map(Number)), mw = d.shift.mw[to]!, meters = steady(d.meters[to]!, to) - steady(d.meters[d.shift.from]!, d.shift.from);
  return { mw, meters: Math.round(meters), off: mw / meters - 1 };
}

/** The same on the Netherlands: every year's estimate next to the meters, and the middle error. */
export function testDutch(d: EuropeNight): { rows: { y: number; mw: number; meters: number }[]; middle: number; last: number } {
  const s = d.shift, rows = Object.keys(s.mw).map(Number).sort((a, b) => a - b).map((y) => ({ y, mw: s.mw[y]!, meters: Math.round(steady(s.meters[y]!, y) - steady(s.meters[s.from]!, s.from)) }));
  const off = rows.map((r) => Math.abs(r.mw / r.meters - 1));
  return { rows, middle: median(off), last: off.at(-1)! };
}

/** The note a floor makes: the mains hum of the first year, going up as the load does. Twice the power is one octave. */
export const note = (mw: number, first: number, mains = 60) => (mains * mw) / first;
