// The converter's box takes a number the way a story gives it: "5 million", "1.2m", "300 MW", "5 million gallons a day". Pure.
import { readAmount, typedNumber, type Amount } from './convert';
import { co2Asked, isCo2, readCo2, type Co2 } from './co2';
import { amountIn } from './find';
import { isWater, readWater, waterAsked, type Water } from './water';

const MANY: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9, trillion: 1e12 };
/** Units that already say "million": "5 million" beside "million gallons a day" is 5, not five million million. */
const MILLIONS = new Set(['Mgal/d', 'Mgal/y', 'ML/d', 'ML/y', 'Mt']);

/** What was typed, in the unit chosen, or in its own when it names one. Null when there is no number above zero in it. */
export function readTyped(typed: string, unit: string): Amount | Water | Co2 | null {
  const plain = isWater(unit) ? readWater(typed, unit) : isCo2(unit) ? readCo2(typed, unit) : readAmount(typed, unit);
  if (plain || !/\d/.test(typed) || typed.length > 200) return plain;
  const m = /^\s*(?:about|around|nearly|over|up to|~)?\s*([\d.,\s]*\d)\s*([a-z]+)\s*$/i.exec(typed), times = m && MANY[m[2]!.toLowerCase()];
  if (m && times) {
    const n = Number((typedNumber(m[1]!) * (times === 1e6 && MILLIONS.has(unit) ? 1 : times)).toPrecision(12));
    return isWater(unit) ? readWater(n, unit) : isCo2(unit) ? readCo2(n, unit) : amountIn(`${n} ${unit}`)?.amount ?? null;
  }
  return co2Asked(typed) ?? amountIn(typed)?.amount ?? waterAsked(typed);
}
