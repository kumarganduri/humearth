// A number that lights up is not yet a claim that holds: "23%" may be about something else, another year, or "up to". So the
// reader is told what the lit sentence has to say as well, taken from the claim itself, before they can mark it. Pure.
const SOFT = /\b(?:up to|as much as|as many as|at least|at most|more than|less than|fewer than|over|under|nearly|almost|about|around|roughly|could|may|might|would|expected|estimated?|projected|forecast|planned|by \d{4})\b/gi;
const SKIP = new Set('The A An In On At By For From It Its This That These Those They According And But So If When While After Before Since Their There However Overall Meanwhile Also More Most Some Many One Two Three Each Every All Both Any Another Other Such Here Now Today Only Even Still Yet Then Thus So Because Although Though Not No Yes'.split(' '));
export interface Check { must: string[]; soft: string[] }
/** `must`: years and names in the claim. `soft`: its small words that change a number ("up to 23%" is not "23%"). */
export function toCompare(claim: string, look: string[] = []): Check {
  const used = look.join(' '), must: string[] = [], add = (x: string) => { if (x && !must.some((y) => y.includes(x) || x.includes(y)) && !used.includes(x)) must.push(x); };
  for (const m of claim.matchAll(/(?:\p{Lu}[\p{L}.’'-]*)(?:\s+(?:of|the|and|de|von)\s+(?=\p{Lu})|\s+(?=\p{Lu}))?(?:\p{Lu}[\p{L}.’'-]*(?:\s+(?=\p{Lu}))?)*/gu)) {
    const words = m[0].trim().split(/\s+/); while (words.length && SKIP.has(words[0]!)) words.shift();
    if (/^(?:[kMGT]?Wh|[kMG]W|CO[2₂]e?|AI)$/.test(words.join(' ').replace(/[.,]$/, ''))) continue; // a unit, or what every sentence here is about
    if (words.length === 1 && /^\**:/.test(claim.slice(m.index + m[0].trimEnd().length))) continue; // a label: "**Water:** …"
    if (/(?:^|[.:;!?–—•]\s*|[“"(]\s*|\*\*\s*)$/.test(claim.slice(0, m.index)) && words.length === 1 && /^\p{Lu}\p{Ll}+$/u.test(words[0]!) && words.length === m[0].trim().split(/\s+/).length) continue; // only a capital because the sentence starts there
    add(words.join(' ').replace(/[’']s$|[.,]$/g, ''));
  }
  for (const m of claim.matchAll(/(^|\D)((?:19|20)\d\d)(?!\d)/g)) add(m[2]!);
  return { must: must.filter((x) => x.length > 1).slice(0, 4), soft: [...new Set((claim.match(SOFT) ?? []).map((x) => x.toLowerCase()))].slice(0, 2) };
}
