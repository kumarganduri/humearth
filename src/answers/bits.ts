// The small pieces that both the page builder and the browser use. This file may only import from present/format and
// types: a page script that takes a helper from render.ts or pages.ts takes the whole builder with it. Until
// 31 December 2026 that made the front page load the letter writer, the news reader and the record’s proof checker.

import { esc } from '../present/format';
import type { Answer, AnswersSource, Category, Stamp } from './types';

export { esc };
export const SITE = 'https://humearth.org';

export const answerUrl = (slug: string) => `/q/${slug}`;

export const topicSlug = (c: Category | string) => c.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const ICON: Record<Stamp, string> = { YES: '✓', NO: '✕', PARTLY: '◐', 'NOBODY KNOWS': '?' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "18 Oct 2026" from "2026-10-18", the same everywhere (no locale or time zone involved). */
export function dateWords(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m! - 1]} ${y}`;
}

/** Energy in the unit that keeps it short, without thousands separators ("28 kWh", not "28,000 Wh"). */
export function energy(wh: number): string {
  const f = (v: number) => String(v >= 20 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100);
  if (wh >= 1e12) return `${f(wh / 1e12)} TWh`;
  if (wh >= 1e9) return `${f(wh / 1e9)} GWh`;
  if (wh >= 1e6) return `${f(wh / 1e6)} MWh`;
  if (wh >= 1e3) return `${f(wh / 1e3)} kWh`;
  return `${f(wh)} Wh`;
}

/** A text's sentences. A stop after a single capital ("D.C.", "U.S.") doesn't end one. */
export function sentencesOf(text: string): string[] {
  const sentences: string[] = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?][”")]?\s+(?=[A-Z“"(])/g)) {
    if (/(?:^|[^A-Za-z])[A-Z]$/.test(text.slice(Math.max(0, m.index - 2), m.index))) continue;
    const end = m.index + m[0].length;
    sentences.push(text.slice(from, end).trimEnd());
    from = end;
  }
  sentences.push(text.slice(from));
  return sentences;
}

/** The typical home in each country, for comparisons in the visitor's own country (a JSON data block: the CSP
 *  allows it, and it is not a script). */
export function homesData(src: AnswersSource): string {
  const homes = (src.homes ?? []).map((h) => ({ langs: h.langs, label: h.label, kwh: h.kwh, year: h.year, by: src.sources[h.source]!.publisher.split(/[,(]/)[0]!.trim() }));
  return homes.length ? `<script type="application/json" id="homes-data">${JSON.stringify(homes).replace(/</g, '\\u003c')}</script>` : '';
}

export const REPO = 'https://github.com/kumarganduri/humearth';

/** What the lookup lists before anyone types (the first FIND_SHOWN), and when nothing matches. */
export const FIND_SHOWN = 3;

export const FIND_START = ['should-i-stop', 'bottle-of-water', 'one-question', 'bills', 'world-share', 'power-mix', 'drinking-water', 'reasoning'];

export const stampClass = (s: string) => `s-${s === 'NOBODY KNOWS' ? 'nobody' : s.toLowerCase()}`;

/** One row of the lookup list (also built in the browser as people type). */
export function findRow(a: Pick<Answer, 'slug' | 'q' | 'stamp' | 'result'>): string {
  return `<li><a href="/q/${a.slug}"><span class="q">${esc(a.q)}</span>${a.stamp ? `<span class="st ${stampClass(a.stamp)}">${esc(a.stamp)}</span>` : '<span></span>'}<span class="r">${esc(a.result)}</span></a></li>`;
}

/** A sentence with one stop at its end, whether or not the text already has it. */
export const endStop = (s: string) => (/[.!?][”"’)]?$/.test(s) ? s : `${s}.`);
