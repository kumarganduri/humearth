// How the Lighthouse pages are shared out (pure, tested in lighthouse.test.ts; scripts/lighthouse.ts runs them).

/** Group `i` of `n` (from 1). Neighbours in the list go to different groups and the start shifts each round, so
 *  the heavy globe pages near the top don't land together. Every page is in exactly one group. */
export const groupOf = <T>(pages: T[], i: number, n: number): T[] => pages.filter((_, k) => (k + Math.floor(k / n)) % n === i - 1);

/** "2/4" -> [2, 4], or null when it isn't a group that exists. */
export function readGroup(s: string | undefined): [i: number, n: number] | null {
  const m = /^(\d+)\/(\d+)$/.exec(s ?? '');
  const i = Number(m?.[1]), n = Number(m?.[2]);
  return m && i >= 1 && n >= i ? [i, n] : null;
}
