// When a page no longer has the words Hum quoted, what does it say there now? Finds the passage that shares the most
// words with the quote, so the old words and the new can stand side by side. A pointer for a reader, never a new quote.
const WORDS = 60;
const plain = (w: string) => w.normalize('NFKC').toLowerCase().replace(/^[^\p{L}\p{N}%$€£]+|[^\p{L}\p{N}%$€£]+$/gu, '');
const COMMON = new Set('the a an of to in and or is are was were be by for on at as it its that this with from has have had not will would de la el los las en y der die das und le les des du et'.split(' '));

/** The nearest passage, or null when nothing on the page is close (under half of the quote's own words, numbers counting double). */
export function nearest(pageText: string, quote: string): string | null {
  const page = pageText.replace(/\s+/g, ' ').trim().split(' '), want = new Map<string, number>();
  for (const w of quote.split(/\s+/).map(plain)) if (w && !COMMON.has(w)) want.set(w, /\d/.test(w) ? 2 : 1);
  const total = [...want.values()].reduce((a, b) => a + b, 0);
  if (!total || !page.length) return null;
  const size = Math.min(WORDS, Math.max(12, Math.ceil(quote.split(/\s+/).length * 1.4))), low = page.map(plain);
  const inWindow = new Map<string, number>();
  let score = 0, best = 0, at = 0;
  for (let i = 0; i < low.length; i++) {
    const w = low[i]!;
    if (want.has(w)) { const n = inWindow.get(w) ?? 0; if (!n) score += want.get(w)!; inWindow.set(w, n + 1); }
    const out = low[i - size];
    if (out !== undefined && want.has(out)) { const n = inWindow.get(out)! - 1; inWindow.set(out, n); if (!n) score -= want.get(out)!; }
    if (score > best) { best = score; at = Math.max(0, i - size + 1); }
  }
  if (best / total < 0.5) return null;
  // Start and end at the words that matched, and at a sentence when one begins close by.
  let from = at, to = Math.min(page.length, at + size);
  while (from < to && !want.has(low[from]!)) from++;
  while (to > from && !want.has(low[to - 1]!)) to--;
  for (let i = from; i > Math.max(0, from - 8); i--) if (/[.!?]["”’)]?$/.test(page[i - 1] ?? '')) { from = i; break; }
  for (let i = to; i < Math.min(page.length, to + 8); i++) if (/[.!?]["”’)]?$/.test(page[i - 1]!)) { to = i; break; }
  return page.slice(from, Math.min(to, from + WORDS)).join(' ');
}
