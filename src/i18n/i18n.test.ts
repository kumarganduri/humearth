import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerPage } from '../answers/render';
import { find } from '../answers/find';
import { answerPages, answersFile, sitemapXml } from '../answers/pages';
import type { AnswersSource, Findable } from '../answers/types';
import { nbsp, numbersEn, numbersEs, translationErrors, type Spanish } from './check';
import { placeBody } from '../answers/place';
import { PLACES } from '../answers/places';
import { plannedBody, QUESTIONS } from '../answers/planned';
import { dayEs, esNearBody, QUESTIONS_ES, TRANSLATED } from './page';

const read = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const src = read<AnswersSource>('data/sources/answers.source.json'), es = read<Spanish>('data/i18n/es.json'), by = new Map(src.answers.map((a) => [a.slug, a]));

describe('a translation keeps every number', () => {
  it('reads numbers the way each language writes them', () => {
    expect(numbersEn('17 billion US gallons, 1,207 MW, 0.33 Wh and 40 to 75')).toEqual([0.33, 40, 75, 1207, 17e9]);
    expect(numbersEs('17 000 millones de galones, 1 207 MW, 0,33 Wh y de 40 a 75', ',')).toEqual([0.33, 40, 75, 1207, 17e9]);
    expect(numbersEs('65.6 millones y 833 614 litros en 2027', '.')).toEqual([2027, 833614, 65.6e6]); expect(numbersEs(nbsp('833 614 litros, 2 % y mil megawatts'), '.')).toEqual([2, 833614]);
    expect(numbersEs('En 2024, 519 ml; 300 millones; 15 mil millones', ',')).toEqual([519, 2024, 300e6, 15e9]);
  });
  it('holds for every Spanish answer', () => { for (const [slug, t] of Object.entries(es.answers)) expect(translationErrors(slug, t, by.get(slug)), slug).toEqual([]); });
  it('and catches what a tired translator does', () => {
    const a = by.get('chile')!, t = es.answers.chile!, bad = (x: Partial<typeof t>) => translationErrors('chile', { ...t, ...x }, a).join(' ');
    expect(bad({ plain: t.plain.replace('541', '514') })).toContain('only English: 541000000; only Spanish: 514000000');
    expect(bad({ answer: t.answer.replace('143,0 millones', '143,0 mil millones') })).toContain('es[chile].answer'); // a billion for a million
    expect(bad({ answer: t.answer.replace('1 207', '1,207') })).toContain('only Spanish: 1.207'); // an English comma in Spanish
    expect(bad({ dontknow: t.dontknow.slice(1) })).toContain('4 in English, 3 here'); expect(bad({ result: t.result.replace(' en 2025', '') })).toContain('only English: 2025'); expect(bad({ world: undefined as never })).toContain('world: missing');
    expect(translationErrors('nothing', t, undefined)[0]).toContain('no such answer');
  });
});
describe('the Spanish pages', () => {
  const pages = answerPages(src, es), html = pages['es/q/queretaro.html']!;
  it('are in Spanish from the first tag to the footer, and say who translated them', () => {
    for (const [f, h] of Object.entries(pages)) if (f.startsWith('es')) { expect(h, f).toContain('<html lang="es">'); expect(h).toContain(TRANSLATED); expect(h).not.toMatch(/Skip to content|Everything on Hum|undefined|NaN| style=/); expect(h).toContain('Ir al contenido'); }
    expect(html).toContain('833\u00a0614 litros'); expect(pages['es/q/bottle-of-water.html']).toContain('EN PARTE'); expect(dayEs('2026-12-31')).toBe('31 de diciembre de 2026');
  });
  it('keep the sources in their own words, and point both ways', () => {
    for (const k of by.get('queretaro')!.cites) expect(html).toContain(src.sources[k]!.url.replace(/&/g, '&amp;'));
    expect(html).toContain('hreflang="en" href="https://humearth.org/q/queretaro"'); expect(pages['q/queretaro.html']).toContain('hreflang="es" href="https://humearth.org/es/q/queretaro"'); expect(pages['q/queretaro.html']).toContain('Léelo en español');
    expect(pages['q/my-year.html']).not.toContain('hreflang'); expect(answerPage(by.get('chile')!, src)).not.toContain('español');
    expect(sitemapXml(src, es)).toContain('https://humearth.org/es/q/chile'); expect(sitemapXml(src)).not.toContain('/es');
  });
  it('say so when the English has moved on', () => { expect(answerPages(src, es, new Set(['chile']))['es/q/chile.html']).toContain('cambió después de esta traducción'); expect(pages['es/q/chile.html']).not.toContain('cambió después'); });
});

describe('the eight questions in Spanish', () => {
  it('are /planned’s, one for one, and are shared as a list a chat can take', () => {
    expect(QUESTIONS_ES).toHaveLength(QUESTIONS.length); QUESTIONS_ES.forEach((q, i) => { expect(q).toMatch(/^¿.*\?$/); expect((q.match(/\?/g) ?? []).length, q).toBe((QUESTIONS[i]!.match(/\?/g) ?? []).length); });
    const h = esNearBody(es); expect(h).toContain('8. ¿Publicarán'); expect(h).toContain('data-share-url="https://humearth.org/es/cerca"'); expect(h).toContain('/es/q/queretaro'); expect(h).not.toMatch(/undefined/);
  });
});

describe('the way to the Spanish pages', () => {
  it('is on the English pages a neighbour lands on, and only where there is one', () => {
    const files = { countries: JSON.parse(readFileSync('public/data/countries.json', 'utf8')), grids: JSON.parse(readFileSync('public/data/grids.json', 'utf8')) }, have = new Set(Object.keys(es.answers));
    for (const p of PLACES) expect(placeBody(p, src, files, have).includes(`href="/es/q/${p.main}"`), p.slug).toBe(have.has(p.main));
    expect(['queretaro', 'chile', 'spain'].every((s) => have.has(s))).toBe(true);
    expect(plannedBody(src, true)).toContain('href="/es/cerca"'); expect(plannedBody(src)).not.toContain('/es/');
  });
});

describe('searching in Spanish', () => {
  const file = answersFile(src, 'x', 'now', ['India', 'Ireland'], es), items: Findable[] = [...file.answers, ...file.pages], top = (q: string) => { const h = find(q, items).hits[0]; return h?.href ?? `/q/${h?.slug}`; };
  it('finds the Spanish answer first', () => {
    expect([top('moratoria centros de datos'), top('prohibir centros de datos')]).toEqual(['/es/q/pauses', '/es/q/pauses']);
    for (const [q, to] of [['botella de agua', 'bottle-of-water'], ['cuánta agua gasta ChatGPT', 'bottle-of-water'], ['empleos', 'jobs'], ['valor de mi casa', 'home-values'], ['ruido', 'data-centre-noise'], ['apagones', 'blackouts'], ['factura de la luz', 'bills'], ['agua potable', 'drinking-water'], ['por favor y gracias', 'please-thank-you'], ['cuánta energía consume la ia', 'one-question'], ['avión', 'flight']] as const) expect([q, top(q)]).toEqual([q, `/es/q/${to}`]);
    expect(find('agua Querétaro', items).hits.map((h) => h.href ?? h.slug)).toEqual(expect.arrayContaining(['/es/q/queretaro']));
  });
  it('and a search in English never sees them', () => { for (const q of ['chatgpt', 'netflix', 'water', 'bottle of water', 'jobs', 'chile', 'queretaro', 'google', 'data centres in spain', 'is ai bad for the planet', 'virginia', 'no', 'meta']) expect(find(q, items).hits.filter((h) => h.lang), q).toEqual([]); });
});
