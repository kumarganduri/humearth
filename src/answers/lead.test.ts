import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { isSum, leadErrors } from './lead';
import { citeText } from './render';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, by = new Map(src.answers.map((a) => [a.slug, a]));
const cite = (slug: string) => citeText(by.get(slug)!, src);

describe('“Cite this” credits whoever gave the figure', () => {
  it('every answer names sources that hold its headline figure, or says the sum is Hum’s', () => { for (const a of src.answers) expect(leadErrors(a, src.sources, src.calcs), a.slug).toEqual([]); });
  it('the ones a reader found crediting somebody else', () => {
    expect(cite('air-pollution')).toMatch(/^Chen and others/); expect(cite('air-pollution')).not.toContain('satellite');
    expect(cite('bills')).not.toContain('Who We Are'); expect(cite('bills')).toContain('Monitor');
    expect(cite('netflix')).toMatch(/^Hum’s sum, from IEA/); expect(cite('netflix')).not.toContain('Hausfather');
    expect(cite('canada')).toMatch(/^Natural Resources/); expect(cite('uk-bills')).not.toContain('Ofgem');
  });
  it('a source that doesn’t hold the figure stops the build', () => {
    const a = by.get('canada')!; expect(leadErrors({ ...a, lead: ['iea_15'], calcs: [] }, src.sources, src.calcs)).toHaveLength(1);
    const wrong = a.cites.find((k) => !/\d/.test(src.sources[k]!.quote))!; expect(leadErrors({ ...a, lead: [wrong], calcs: [] }, src.sources, src.calcs)[0]).toMatch(/no figure/); expect(leadErrors({ ...a, lead: [] }, src.sources, src.calcs)).toHaveLength(1);
  });
  it('reads numbers as they are written', () => {
    const t = (result: string, quote: string, calc = '') => { const s = { q: { publisher: 'x', quote } } as never, c = { c: { text: calc } } as never, a = { result, cites: ['q'], lead: ['q'], calcs: calc ? ['c'] : [] }; return [leadErrors(a, s, c).length, isSum(a, s, c)]; };
    expect(t('About 5%', 'represents 5.0 percent in 2025')).toEqual([0, false]); expect(t('About 1.7% in 2024', 'representam 1,7% do total')).toEqual([0, false]); expect(t('More than 8,000', 'more than 8 000 data centres')).toEqual([0, false]);
    expect(t('About 6% in 2024-25', 'about 9 TWh', '9 ÷ 150 = about 6%')).toEqual([0, true]); expect(t('About 6%', 'about 9 TWh in 2006')).toEqual([1, false]); expect(t('Nobody knows', 'no figure')).toEqual([0, false]);
  });
  it('no publisher line leans on another one', () => { for (const [k, s] of Object.entries(src.sources)) expect(s.publisher, k).not.toMatch(/same (article|report|page|study)\b/); });
});
