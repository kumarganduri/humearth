import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { carry, kindOf, offerFor, WORDS_MAX } from './onebox';
import { textFromHash } from './read';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
describe('one box, three things', () => {
  it('every claim and question Hum has is a search, never a "text"', () => {
    for (const a of src.answers) for (const t of [a.heard, a.q]) if (t) { expect(kindOf(t), t).toBe('words'); expect(t.length).toBeLessThan(WORDS_MAX / 1.5); }
    for (const t of ['', 'water', '300 MW', 'bottle of water per question?']) expect(offerFor(t)).toBeNull();
  });
  it('a story goes to the reader, an answer with links to its sources, and a bare link gets a straight no', () => {
    const story = 'The council met on Tuesday. '.repeat(20);
    expect(kindOf(story)).toBe('story'); expect(offerFor(story)!.go!.path).toBe('/read');
    const ai = 'Data centres used 23% of Ireland’s electricity [CSO](https://www.cso.ie/x). It was 5% in 2015 [CSO](https://www.cso.ie/x) and [more](https://b.example/y).';
    expect(kindOf(ai)).toBe('links'); expect(offerFor(ai)!.say).toContain('2 links'); expect(offerFor(ai)!.go!.path).toBe('/where'); expect(offerFor(ai)!.or!.path).toBe('/read');
    for (const l of ['https://news.example/story-about-ai', ' https://a.example/x https://b.example ']) { expect(kindOf(l)).toBe('link'); expect(offerFor(l)!.go).toBeNull(); }
  });
  it('carries the text after the #, whole, and stops at the limit', () => {
    const t = '50% & “more”\n\nÜber 3 TWh #1', to = carry('/read', t, 40_000);
    expect(to.startsWith('/read#t=')).toBe(true); expect(textFromHash(to.slice(5))!.text).toBe(t);
    expect(textFromHash(carry('/read', 'x'.repeat(50_000), 40_000).slice(5))!.text).toHaveLength(40_000);
  });
});

it('a link without its https:// is a link too', () => { expect(kindOf('It was 4.4% in 2023, the report says (www.energy.gov/articles/x).')).toBe('links'); expect(kindOf('www.bbc.co.uk/news/abc')).toBe('link'); expect(kindOf('what does www mean for energy')).toBe('words'); });
