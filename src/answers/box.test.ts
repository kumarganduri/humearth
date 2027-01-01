import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { find } from './find';
import { kindOf, offerFor } from './onebox';
import { answersFile } from './pages';
import { claimsLike, read, readData } from './read';
import type { AnswersSource, Findable } from './types';
import { waterAsked, waterIn } from './water';
import type { Spanish } from '../i18n/check';

// The front door's box, tried by a fresh reader on 1 January 2027: about 110 things typed, 11 pasted.
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, es = JSON.parse(readFileSync('data/i18n/es.json', 'utf8')) as Spanish;
const f = answersFile(src, 'x', 'now', ['India', 'Ireland', 'Japan', 'France'], es), items: Findable[] = [...f.answers, ...f.pages];
const got = (q: string) => find(q, items, ['en-US'], claimsLike(q)), top = (q: string) => { const h = got(q).hits[0]; return h?.slug ?? h?.href; };

describe('the box finds what people mean', () => {
  it('every claim Hum has checked, in its own words, finds its own answer first', () => { for (const a of src.answers.filter((x) => x.heard)) for (const q of [a.heard!, a.heard!.replace(/[“”.]/g, '').toLowerCase()]) expect([q, top(q)]).toEqual([q, a.slug]); });
  it('the front page’s cards, and the ways people put it', () => {
    for (const [q, slug] of [
      ['one chatgpt question uses more than an hour of netflix', 'netflix'], ['my electric bill went up because of ai', 'bills'], ['my electricity bill went up because of ai', 'bills'], ['how much water does chatgpt use per day', 'bottle-of-water'],
      ['AI will use 10% of the world’s electricity by 2030', 'world-share'], ['ai is killing the planet', 'should-i-stop'], ['ai is ruining the planet', 'should-i-stop'], ['are data centres noisy', 'data-centre-noise'],
      ['generating an image uses as much as charging your phone', 'pictures-and-video'], ['is it true that training gpt-4 used as much electricity as a small town', 'training-vs-using'], ['a single query uses 3 watt-hours', 'one-question'],
      ['should I feel guilty for using AI', 'should-i-stop'], ['saying thank you to chatgpt', 'please-thank-you'], ['500ml of water per email', 'bottle-of-water'], ['loudoun county', 'loudoun'], ['does hum use ai', '/about'], ['who makes hum', '/about'], ['who pays for hum', '/about'], ['what is that hum near my house', 'data-centre-noise'], ['why do data centres hum', 'data-centre-noise'],
    ] as const) expect([q, top(q)]).toEqual([q, slug]);
  });
  it('and nothing where it has nothing', () => {
    for (const q of ['new zealand', 'new hampshire']) expect(got(q).hits.filter((h) => h.slug), q).toEqual([]);
    for (const q of ["combien d'eau consomme l'IA", 'quanta acqua consuma ChatGPT']) expect(got(q).hits.filter((h) => h.lang), q).toEqual([]);
    expect(got('ai is ruining the planet').instead).toBeNull(); expect(got('are data centres noisy').instead).toBeNull();
  });
});

describe('a bottle of water is not half a billion litres', () => {
  it('ml and mL are millilitres; only ML is a megalitre', () => {
    for (const q of ['500 ml', '500ml', '500 mL', '500 millilitres', 'a 500ml bottle of water']) { expect(waterAsked(q), q).toBeNull(); expect(got(`${q} of water per email`).hits.some((h) => h.href?.startsWith('/convert')), q).toBe(false); }
    expect(waterIn('it uses 500 ml of water')[0]!.litres).toBe(0.5); expect(waterAsked('5 ML a day')).toEqual({ n: 5, u: 'ML/d' }); expect(waterAsked('3 million litres a day')).toEqual({ n: 3, u: 'ML/d' }); expect(waterAsked('5,000 litres a day')).toEqual({ n: 5, u: 'm3/d' });
    const notes = read('A study of AI says ChatGPT is thirsty. For one email it uses 500 ml of water.', readData(src)).paragraphs.flatMap((p) => p.notes); expect(notes.filter((n) => n.kind === 'size')).toEqual([]);
  });
});

describe('what was pasted', () => {
  it('a post is its words; a list is a text', () => {
    expect(kindOf('wow ChatGPT pours out a bottle of water every time you ask it something https://t.co/abc123')).toBe('post'); expect(offerFor('wow ChatGPT pours out a bottle of water every time you ask https://t.co/abc123')!.go!.path).toBe('/read');
    expect(kindOf('Data centres used 23% of the power [CSO](https://www.cso.ie/x).')).toBe('links'); expect(kindOf('It was 23% (https://a.example/x) and then 24% (https://b.example/y).')).toBe('links');
    expect(kindOf('- AI uses more than Japan\n- A bottle of water per email\n- Bills go up\n- It brings jobs')).toBe('story');
  });
  it('an AI’s markdown is read as words', () => { const r = read('## Water\n**AI** is thirsty, says [the IEA](https://www.iea.org/inference/x).\nMore: https://www.example.org/inference/long/path', readData(src)); expect(r.paragraphs.map((p) => p.text)).toEqual(['Water', 'AI is thirsty, says the IEA.', 'More: example.org']); });
});
