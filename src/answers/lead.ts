/** Who stands behind an answer's headline figure: what "Cite this" names, so nobody credits the wrong source.
 *  Each answer names them (`lead`). The build stops when the figure is in none of their quotes and in none of the
 *  answer's sums; when it is only in a sum, the citation says the sum is Hum's. */
import type { Answer, AnswerSource, Calc } from './types';

type Led = Pick<Answer, 'result' | 'cites' | 'calcs' | 'lead'>;

/** The figures in a text, as written: how many decimals they have matters for "about". Years are not figures. */
function figures(text: string): { n: number; d: number }[] {
  const t = text.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.').replace(/\b((?:19|20)\d\d)-\d\d\b/g, '$1');
  return [...t.matchAll(/\d+(?:\.(\d+))?/g)].map((m) => ({ n: Number(m[0]), d: m[1]?.length ?? 0 })).filter((x) => x.d > 0 || x.n < 1979 || x.n > 2040);
}
/** "About 5%" is in a quote that says 5.0 or 4.96: the same once rounded as the headline is. */
const holds = (text: string, want: { n: number; d: number }[]) => { const have = figures(text); return want.some((w) => have.some((h) => Number(h.n.toFixed(w.d)) === w.n)); };

/** Is the headline figure Hum's own sum, and not a figure a source gives? */
export function isSum(a: Led, sources: Record<string, AnswerSource>, calcs: Record<string, Calc>): boolean {
  const want = figures(a.result);
  return want.length > 0 && !a.lead.some((k) => holds(sources[k]!.quote, want)) && a.calcs.some((k) => holds(calcs[k]!.text, want));
}

export function leadErrors(a: Led, sources: Record<string, AnswerSource>, calcs: Record<string, Calc>): string[] {
  if (!Array.isArray(a.lead) || !a.lead.length || a.lead.length > 3) return ['lead: name the one to three sources behind the result; "Cite this" credits them'];
  const errs = a.lead.filter((k) => !a.cites.includes(k) || !sources[k]).map((k) => `lead: "${k}" isn’t in cites`);
  if (errs.length) return errs;
  const want = figures(a.result);
  if (want.length && !a.lead.some((k) => holds(sources[k]!.quote, want)) && !isSum(a, sources, calcs)) errs.push(`lead: no figure of “${a.result}” is in the quotes of ${a.lead.join(', ')}, nor in the answer’s sums`);
  return errs;
}
