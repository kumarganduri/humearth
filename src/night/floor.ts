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
export interface IrelandNight { updated: string; floors: { IE: Years; NI: Years }; /** Metered use of data centres, GWh a year (Central Statistics Office). */ meters: Record<string, number> }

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

/** The note a floor makes: the mains hum of the first year, going up as the load does. Twice the power is one octave. */
export const note = (mw: number, first: number, mains = 60) => (mains * mw) / first;
