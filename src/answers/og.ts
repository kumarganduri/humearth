// Link-preview cards for answer pages (1200 x 630), drawn from the same answer data as the page.
//   left: wordmark, the question, Hum's verdict (or the result), the result line; bottom: the address

import { shown } from '../lots/code';
import { esc } from '../present/format';
import type { Answer } from './types';

const C = { night: '#0B0D12', text: '#F2EBDD', muted: '#9BA1AD', ai: '#FFF1C9', dc: '#FFA630', rule: '#2A3038' };

/** Greedy word wrap by character count (the renderer doesn't wrap). */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const w of text.split(/[ \t\n]+/)) {
    if (line && (line + ' ' + w).length > max) { lines.push(line); line = w; } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines;
}

/** The same number of lines as `wrap`, but evened out, so the last line isn't one stray word. */
export function wrapEven(text: string, max: number): string[] {
  const n = wrap(text, max).length;
  let even = max;
  while (even > 1 && wrap(text, even - 1).length === n) even--;
  return wrap(text, even);
}

/** Text for a card. The card fonts have no subscript two, so the 2 of CO₂ is drawn small and low instead of as an empty box. */
export function cardText(s: string): string {
  return esc(s).split(/CO(?:₂|2\b)/).reduce((out, rest) => `${out}CO<tspan font-size="62%" dy="0.2em">2</tspan>${rest ? `<tspan dy="-0.124em">${rest}</tspan>` : ''}`);
}

/** The width between the card's margins, and how wide a character is on average in each face (of its size, a little generous). */
const WIDTH = 1056;
const perLine = (size: number, face: number) => Math.floor(WIDTH / (size * face));
const SERIF = 0.38, BOLD = 0.52;
/** From under the wordmark to just above the rule. */
const TOP = 128, BOTTOM = 526;

/** A verdict answers a claim. Under a question that isn't yes or no ("What can I do…?") the card has to say which claim. */
export const needsClaim = (a: Pick<Answer, 'q' | 'stamp' | 'heard'>): boolean => !!a.stamp && !!a.heard && /^(?:What|How|Why|Which|Where|When|Who)\b/.test(a.q);

/** A number and its unit stay on one line ("1.7 kWh"): `wrap` doesn't break at a no-break space. */
const keepUnits = (t: string) => t.replace(/(\d) (?=(?:[kMGT]?Wh|kg|km|ml|million|billion)\b)/g, '$1\u00a0');

/** The type sizes that show the whole question and the whole result best: big, on few lines, the result's size counting
 *  a little more. Nothing is ever cut: text that can't fit stops the build. */
export function answerLayout(a: Pick<Answer, 'q' | 'stamp' | 'result' | 'heard'>) {
  const claim = needsClaim(a) ? `The claim: ${a.heard}` : '';
  let best = null, top = -Infinity;
  for (let q = 88; q >= 56; q -= 4) {
    const head = wrapEven(keepUnits(a.q), perLine(q, SERIF));
    for (let r = Math.min(68, q - 16); r >= 32; r -= 2) {
      const result = wrapEven(keepUnits(a.result), perLine(r, BOLD));
      const height = head.length * q * 1.08 + (claim ? 58 : 0) + (a.stamp ? 100 : 26) + result.length * r * 1.25;
      const score = q + r * 1.2 - (head.length + result.length) * 6;
      if (height <= BOTTOM - TOP && score > top) { best = { q, r, head, result, claim }; top = score; }
    }
  }
  if (!best) throw new Error(`the link picture for "${a.q}" can't show its whole result: shorten the result`);
  return best;
}

/** `code`: the number's code, so that a screenshot of the picture can still be checked years later. */
export function answerCardSvg(a: Pick<Answer, 'q' | 'stamp' | 'result' | 'slug' | 'heard'>, code?: string, other?: { stamp: string; path: string; foot: string }): string {
  const word = other?.stamp ?? a.stamp;
  const { q, r, head, result, claim } = answerLayout(a);
  const line = (y: number, attrs: string, t: string) => `<text x="72" y="${Math.round(y)}" ${attrs}>${cardText(t.replace(/\u00a0/g, ' '))}</text>`;
  let y = TOP + q * 0.86;
  const parts = head.map((l, i) => line(y + i * q * 1.08, `font-family="Instrument Serif" font-size="${q}" fill="${C.text}"`, l));
  y += (head.length - 1) * q * 1.08 + q * 0.22; // the last line's descenders
  if (claim) { parts.push(line(y + 44, `font-family="Atkinson Hyperlegible Next" font-size="32" fill="${C.muted}"`, claim)); y += 58; }
  if (a.stamp) {
    parts.push(`<rect x="72" y="${Math.round(y + 18)}" width="${Math.round(48 + word!.length * 24.4)}" height="66" rx="4" fill="none" stroke="${C.ai}" stroke-width="3"/>${line(y + 64, `dx="24" font-family="Atkinson Hyperlegible Mono" font-weight="600" font-size="36" fill="${C.ai}"`, word!)}`);
    y += 100;
  } else y += 26;
  parts.push(...result.map((l, i) => line(y + r * 0.92 + i * r * 1.25, `font-family="Atkinson Hyperlegible Next" font-weight="700" font-size="${r}" fill="${a.stamp ? C.text : C.dc}"`, l)));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${C.night}"/>
<text x="72" y="96" font-family="Instrument Serif" font-size="52" fill="${C.text}">Hum</text>
${parts.join('\n')}
<line x1="72" y1="548" x2="1128" y2="548" stroke="${C.rule}" stroke-width="2"/>
<text x="72" y="594" font-family="Atkinson Hyperlegible Next" font-weight="700" font-size="26" fill="${C.muted}">humearth.org${other?.path ?? '/q/'}${esc(a.slug)}${other ? ` · ${other.foot}` : code ? '' : ' · every number sourced'}</text>${code ? `<text x="1128" y="594" text-anchor="end" font-family="Atkinson Hyperlegible Next" font-weight="700" font-size="26" fill="${C.text}">Still true? Check Hum ${shown(code)}</text>` : ''}
</svg>`;
}
