import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { headErrors, headId, inParts, LONG, type Head } from './heads';
import { afterPlain, answerPage } from './render';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const text = 'About 2% in 2024. That is an estimate. The queue is long. It grew. New rules came in May.';
const heads: Head[] = [['The queue', 'The queue'], ['New rules', 'The rules']];

describe('headings inside a long answer', () => {
  it('cut the text into parts and lose nothing', () => {
    expect(inParts(text, heads)).toEqual([{ text: 'About 2% in 2024. That is an estimate.' }, { words: 'The queue', text: 'The queue is long. It grew.' }, { words: 'The rules', text: 'New rules came in May.' }]);
    for (const a of src.answers) { const t = afterPlain(a), p = inParts(t, a.heads); expect(p.map((x) => x.text).join(' '), a.slug).toBe(t); expect(p.filter((x) => x.words).length, a.slug).toBe(a.heads?.length ?? 0); }
  });
  it('are refused when they no longer fit the text', () => {
    const bad = (h: Head[]) => headErrors(text, h, 'x').join(' ');
    expect(bad(heads)).toBe('');
    expect(bad([['Gone', 'The queue']])).toContain('begins 0 sentences');
    expect(bad([...heads].reverse())).toContain('out of order');
    expect(bad([['About 2%', 'The share']])).toContain('first sentence');
    expect(bad([['It grew', 'Growth']])).toContain('leans on');
    expect(bad([['The queue', 'About 40 GW']])).toContain('no figures');
    expect(headErrors('word '.repeat(LONG + 1), undefined, 'x')[0]).toContain('without headings');
  });
  it('are on the page, each with a place of its own to link to', () => {
    const html = answerPage(src.answers.find((a) => a.slug === 'ohio')!, src);
    expect(html).toContain('<h2 class="part" id="on-who-pays">Who pays</h2><p>In July 2025');
    expect(headId('Alberta’s queue')).toBe('on-albertas-queue'); expect(headId('Lo que se sabe de su agua')).toBe('on-lo-que-se-sabe-de-su-agua');
  });
});
