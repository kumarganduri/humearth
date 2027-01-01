// Small headings inside a long answer, so nobody has to read 400 words to find the part they came for. A heading names
// how the sentence under it begins; the text itself is never cut or reworded.
import { esc, sentencesOf } from './bits';

/** How the first sentence under it begins, and the heading. */
export type Head = [start: string, words: string];
/** An answer longer than this has headings, or the build stops. */
export const LONG = 250;

export const headId = (words: string): string => `on-${words.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** The text in parts: what comes before the first heading has none. */
export function inParts(text: string, heads: readonly Head[] = []): { words?: string; text: string }[] {
  const out: { words?: string; text: string }[] = [];
  for (const s of sentencesOf(text)) {
    const h = heads.find(([start]) => s.startsWith(start));
    if (h || !out.length) out.push(h ? { words: h[1], text: s } : { text: s });
    else out.at(-1)!.text += ` ${s}`;
  }
  return out;
}

/** What is wrong with an answer's headings ([] when nothing is). */
export function headErrors(text: string, heads: readonly Head[] | undefined, at: string): string[] {
  const errs: string[] = [], sentences = sentencesOf(text), n = text.split(/\s+/).length;
  if (!heads) return n > LONG ? [`${at}.heads: ${n} words without headings (an answer over ${LONG} needs them: src/answers/heads.ts)`] : [];
  let last = 0;
  for (const [start, words] of heads) {
    const found = sentences.flatMap((s, i) => s.startsWith(start) ? [i] : []);
    if (found.length !== 1) errs.push(`${at}.heads: “${start}” begins ${found.length} sentences, not one`);
    else if (found[0]! <= last) errs.push(`${at}.heads: “${start}” is the first sentence, or out of order`);
    else last = found[0]!;
    // Under a heading a sentence has lost the one before it, so it can't lean on it.
    if (/^(?:It|That|This|They|These|Those|He|She|So|But|And|Both|Eso|Esto|Pero|Ellos)\b/.test(start)) errs.push(`${at}.heads: “${start}” leans on the sentence before it`);
    if (!words.trim() || words.length > 36 || /[.:!?]$/.test(words)) errs.push(`${at}.heads: “${words}”: up to 36 characters, no full stop`);
    if (/\d/.test(words.replace(/CO₂/g, ''))) errs.push(`${at}.heads: “${words}”: no figures in a heading`);
  }
  if (new Set(heads.map(([, w]) => headId(w))).size !== heads.length) errs.push(`${at}.heads: the same heading twice`);
  return errs;
}

/** The parts as HTML. `paras` cuts a part into paragraphs; `fix` is for a language's own spaces. */
export const partsHtml = (text: string, heads: readonly Head[] | undefined, paras: (t: string) => string[], fix: (t: string) => string = (t) => t): string =>
  inParts(text, heads).map((p) => `${p.words ? `<h2 class="part" id="${headId(p.words)}">${esc(fix(p.words))}</h2>` : ''}${paras(p.text).map((x) => `<p>${esc(fix(x))}</p>`).join('')}`).join('');
