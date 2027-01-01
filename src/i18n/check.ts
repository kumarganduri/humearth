// A translation may change every word and not one number. This compares the numbers of an answer's Spanish text with the
// English it stands for, field by field, whatever way each language writes them: "17 billion gallons" is "17 000 millones
// de galones", and 2.4 is 2,4. Pure; the build stops when one differs. (Good words are another matter: a person checks those.)
import { headErrors, type Head } from '../answers/heads';
import type { Answer } from '../answers/types';

export interface Translated { dec: ',' | '.'; /** Fingerprint of the English text it was made from. */ of?: string; q: string; heard?: string; result: string; plain: string; answer: string; /** Headings inside a long answer, as in the English. */ heads?: Head[]; world: string; why?: string; dontknow: string[]; points?: { title: string; unit: string; items: [label: string, how: string][] } }
export interface Spanish { answers: Record<string, Translated> }

const EN: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const tidy = (n: number) => Number(n.toPrecision(9));
/** A model's name keeps its own spelling in every language: the 2.1 of WAN2.1 is not a figure. */
const unnamed = (t: string) => t.replace(/\b[A-Z]{2,}\d[\w.]*(?:[–-][\w.]+)*/g, ' ');
/** Every number in an English text, with its "million" or "billion" worked in, smallest first. */
export function numbersEn(t: string): number[] {
  return [...unnamed(t).matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s(thousand|million|billion|trillion)\b)?/g)].map((m) => tidy(Number(m[1]!.replace(/,/g, '') + (m[2] ?? '')) * (m[3] ? EN[m[3]]! : 1))).sort((a, b) => a - b);
}
/** The same for Spanish: thousands apart by a space, the decimal mark the place uses, "mil millones" for a billion. */
export function numbersEs(t: string, dec: ',' | '.'): number[] {
  const re = new RegExp(`(\\d{1,3}(?:[\\u00a0 ]\\d{3})+(?!\\d)|\\d+)(?:${dec === '.' ? '\\.' : ','}(\\d+))?(?:[\\u00a0 ](mil millones|millones|millón|mil)(?![a-zá-ú]))?`, 'g');
  return [...unnamed(t).matchAll(re)].map((m) => tidy(Number(m[1]!.replace(/[\u00a0 ]/g, '') + (m[2] ? `.${m[2]}` : '')) * (m[3] === 'mil millones' ? 1e9 : m[3] === 'mil' ? 1e3 : m[3] ? 1e6 : 1))).sort((a, b) => a - b);
}
/** Thousands never break across a line, nor a number from its % sign. */
export const nbsp = (t: string) => t.replace(/(\d) (?=\d{3}(?!\d)|%)/g, '$1\u00a0');

/** The English text a translation stands for, as one string: when it changes, the translation is out of date. */
export const englishOf = (a: Answer) => JSON.stringify([a.q, a.heard ?? '', a.result, a.plain, a.answer, a.world, a.why ?? '', a.dontknow, a.points ? [a.points.title, a.points.items.map((i) => [i.label, i.how, i.value])] : null]);

export function translationErrors(slug: string, t: Translated, a: Answer | undefined): string[] {
  if (!a) return [`es[${slug}]: no such answer`];
  const errs: string[] = [], key = `es[${slug}]`;
  if (t.dec !== ',' && t.dec !== '.') return [`${key}.dec: "," or "."`];
  const same = (f: string, en: string | undefined, es: string | undefined) => {
    if (!en !== !es) return void errs.push(`${key}.${f}: ${en ? 'missing' : 'not in the English'}`);
    if (!en || !es) return;
    const x = numbersEn(en), y = numbersEs(es, t.dec);
    if (x.join() !== y.join()) errs.push(`${key}.${f}: its numbers are not the English ones (only English: ${x.filter((n) => !y.includes(n)).join(', ') || '-'}; only Spanish: ${y.filter((n) => !x.includes(n)).join(', ') || '-'}; ${x.length} against ${y.length})`);
    if (/—|\s-\s/.test(es)) errs.push(`${key}.${f}: no dashes`); if (/\w'\w|"/.test(es)) errs.push(`${key}.${f}: curly quotes`);
  };
  for (const f of ['q', 'heard', 'result', 'plain', 'answer', 'world', 'why'] as const) same(f, a[f], t[f]);
  if (a.dontknow.length !== t.dontknow.length) errs.push(`${key}.dontknow: ${a.dontknow.length} in English, ${t.dontknow.length} here`);
  else a.dontknow.forEach((x, i) => same(`dontknow[${i}]`, x, t.dontknow[i]));
  if (!a.points !== !t.points || (a.points && a.points.items.length !== t.points!.items.length)) errs.push(`${key}.points: one row for each English one`);
  else if (a.points) { same('points.title', a.points.title, t.points!.title); a.points.items.forEach((x, i) => { same(`points[${i}].label`, x.label, t.points!.items[i]![0]); same(`points[${i}].how`, x.how, t.points!.items[i]![1]); }); }
  errs.push(...headErrors(t.answer, t.heads, key));
  if (a.heads && t.heads?.length !== a.heads.length) errs.push(`${key}.heads: ${a.heads.length} in English, ${t.heads?.length ?? 0} here`);
  return errs;
}
