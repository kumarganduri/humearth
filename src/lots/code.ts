// A number's code: five characters worked out from what it stands for, and a check character. Pure.
//
// The alphabet leaves out I, L, O and U, which people misread; typed anyway, they are read as 1, 1, 0 and V. Each character is
// an element of GF(32), and the check is a sum with a different weight for every place. So one wrong character, or any two
// swapped, always gives an invalid code, never somebody else's number (all of them are tried in code.test.ts).

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const POLY = 0b100101; // x^5 + x^2 + 1: 2 generates the field, so its first powers are all different
const times = (a: number, b: number) => { let r = 0; for (let x = a, y = b; y; y >>= 1) { if (y & 1) r ^= x; x <<= 1; if (x & 32) x ^= POLY; } return r; };
const WEIGHTS = [2, 4, 8, 16, times(16, 2)];
const check = (v: number[]) => v.reduce((s, x, i) => s ^ times(WEIGHTS[i]!, x), 0);

/** The code for a fingerprint (hex). Five characters of 32 are 33 million codes; the ledger takes care of the rare clash. */
export function codeOf(print: string): string {
  const n = parseInt(print.slice(0, 7), 16) >>> 3, v = [20, 15, 10, 5, 0].map((s) => (n >>> s) & 31); // 28 bits, of which 25
  return [...v, check(v)].map((x) => ALPHABET[x]).join('');
}
/** As people read it: 7K4-9MQ. */
export const shown = (code: string) => `${code.slice(0, 3)}-${code.slice(3)}`;
/** What somebody typed, tidied: null when it can't be a code at all. */
export function tidy(typed: string): string | null {
  const s = typed.toUpperCase().replace(/[\s\-‐-―.]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0').replace(/U/g, 'V');
  return s.length === 6 && [...s].every((c) => ALPHABET.includes(c)) ? s : null;
}
export function valid(code: string): boolean {
  const v = [...code].map((c) => ALPHABET.indexOf(c));
  return v.length === 6 && v.every((x) => x >= 0) && check(v.slice(0, 5)) === v[5];
}
/** For a code with a slip in it: the ones in the ledger that are one character or one swap away. */
export function near(code: string, codes: Iterable<string>): string[] {
  const swap = (c: string) => { const d = [...c].map((x, i) => (x === code[i] ? -1 : i)).filter((i) => i >= 0); return d.length === 1 || (d.length === 2 && c[d[0]!] === code[d[1]!] && c[d[1]!] === code[d[0]!]); };
  return [...codes].filter((c) => c.length === code.length && c !== code && swap(c));
}
