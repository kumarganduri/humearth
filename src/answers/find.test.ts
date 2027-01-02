import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { amountFromHash } from './convert';
import { amountIn, find, foundNote, FOUND_SHOWN, ownFirst, placeOf } from './find';
import { answersFile } from './pages';
import type { AnswersSource, Findable } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const f = answersFile(src, 'x', 'now', ['India', 'Ireland', 'Japan', 'France']);
const items: Findable[] = [...f.answers, ...f.pages!];
const all = (q: string, ...langs: string[]) => find(q, items, langs).hits.map((h) => h.slug ?? h.href!);
const top = (q: string, ...langs: string[]) => all(q, ...langs)[0] ?? null;

describe('words that mean the same', () => {
  it('water usage, water use and water used are one search', () => {
    for (const q of ['water usage', 'water used', 'water consumption']) expect(all(q).filter((x) => !x.startsWith('/')), q).toEqual(all('water use').filter((x) => !x.startsWith('/')));
    expect(all('water usage')).toEqual(all('water use'));
    expect(all('water usage').length).toBeGreaterThanOrEqual(6);
    expect(top('water usage')).toBe('drinking-water');
  });
  it('use, reasoning and electricity go by their other names too', () => {
    const want: Record<string, string> = {
      'reasoning models energy': 'reasoning', 'thinking models energy': 'reasoning', 'energy usage': 'ai-total', 'electricity usage': 'ai-total', 'power use': 'ai-total', 'chatgpt usage': 'one-question',
      'electric bill': 'bills', 'electrical bill': 'bills', 'my bill went up': 'bills', 'data center energy use': 'big-data-centre', 'data center power usage': 'big-data-centre', usage: '/your-ai-year', consumption: '/glossary#consumption',
    };
    for (const [q, to] of Object.entries(want)) expect(top(q), q).toBe(to);
  });
  it('one name for electricity on its own doesn’t bring in every answer with another', () => {
    expect(all('energy').length).toBeLessThan(all('electricity').length);
    expect(all('energy')).not.toContain('pictures-and-video');
    expect(all('netflix power')).toEqual(['netflix']);
  });
  it('a question that only asks for a judgement finds one', () => {
    for (const q of ['is AI bad', 'is chatgpt bad', 'is ai harmful', 'is ai bad for the environment']) expect(top(q), q).toBe('should-i-stop');
    expect(top('is ai good')).toBe('can-ai-cut-emissions');
    for (const q of ['bad', 'does', 'is it good', 'went up']) expect(all(q), q).toEqual([]);
  });
});

describe('a number with a unit', () => {
  it('puts the converter first, with the number filled in', () => {
    const want: [string, string, string][] = [
      ['300mw', '#n=300&u=MW', '300 MW: what that means in homes'], ['300 MW', '#n=300&u=MW', '300 MW: what that means in homes'], ['300 megawatt data centre', '#n=300&u=MW', '300 MW: what that means in homes'],
      ['how many homes is 300 mw', '#n=300&u=MW', '300 MW: what that means in homes'], ['1.2 GW', '#n=1.2&u=GW', '1.2 GW: what that means in homes'], ['5 TWh', '#n=5&u=TWh', '5 TWh: what that means in homes'],
      ['1,200 megawatts', '#n=1200&u=MW', '1,200 MW: what that means in homes'], ['1,2 GW', '#n=1.2&u=GW', '1.2 GW: what that means in homes'], ['a 100-megawatt site', '#n=100&u=MW', '100 MW: what that means in homes'],
      ['3 million kWh', '#n=3000&u=MWh', '3 million kWh: what that means in homes'], ['0.3 watt-hours', '#n=0.3&u=Wh', '0.3 Wh: what that means in everyday things'],
    ];
    for (const [q, hash, words] of want) {
      const h = find(q, items).hits[0]!;
      expect(h.href, q).toBe(`/convert${hash}`);
      expect(h.q, q).toBe(words);
      expect(amountFromHash(hash), q).not.toBeNull(); // the converter reads it back
    }
  });
  it('then shows what Hum has on the rest, and the converter only once', () => {
    expect(all('300 megawatt data centre')).toContain('big-data-centre');
    expect(all('300 MW Virginia')[1]).toBe('virginia');
    expect(all('300 MW').filter((x) => x.startsWith('/convert'))).toHaveLength(1);
  });
  it('leaves other numbers alone', () => {
    for (const q of ['300', '300 homes', 'gpt 4', '500 ml of water', '0 MW', 'mw', '2030', '5 mwah', '1.2.3 GW', '99999999999999 MW', '5000000 GW']) expect(amountIn(q), q).toBeNull();
    const t0 = performance.now();
    amountIn('1'.repeat(40000));
    amountIn('1,'.repeat(20000));
    expect(performance.now() - t0).toBeLessThan(200);
  });
});

describe('the visitor’s own country', () => {
  it('comes above the same kind of answer for elsewhere', () => {
    for (const q of ['electricity bill', 'my bill went up', 'power bill', 'bills']) {
      expect(top(q, 'en-GB', 'en'), q).toBe('uk-bills');
      expect(top(q, 'en-IE'), q).toBe('ireland-bills');
    }
    for (const q of ['electricity bill', 'bills']) { expect(top(q, 'en-US'), q).toBe('bills'); expect(top(q), q).toBe('bills'); }
    const us = all('electricity bill', 'en-US');
    expect(us.indexOf('georgia-bills')).toBeLessThan(us.indexOf('uk-bills'));
  });
  it('never changes what is found, only the order', () => {
    for (const q of ['electricity bill', 'water', 'data centres']) expect(all(q, 'en-GB').sort(), q).toEqual(all(q).sort());
  });
  it('gives way to a place the visitor names, and to better answers of another kind', () => {
    expect(top('Georgia Power bill', 'en-GB')).toBe('georgia-bills');
    expect(top('ireland bills', 'en-GB')).toBe('ireland-bills');
    expect(all('US electricity bill', 'en-GB')).toEqual(all('US electricity bill'));
    expect(top('bottle of water', 'en-GB')).toBe('bottle-of-water');
  });
  it('is read from the region, like the visitor’s home', () => {
    expect(placeOf(['en-GB', 'en-US'])).toBe('GB');
    expect(placeOf(['en', 'pt-PT', 'en-IE'])).toBe('IE');
    expect(placeOf(['zh-Hant-SG'])).toBe('SG');
    expect(placeOf(['en', 'pt-PT'])).toBeNull();
    const hits = [{ q: 'a', slug: 'ireland-bills', cat: 'x' }, { q: 'b', slug: 'uk-bills', cat: 'y' }];
    expect(ownFirst(hits, 'bill', ['en-GB'])).toEqual(hits); // another kind of answer stays where it is
  });
});

describe('the line above the results', () => {
  const note = (q: string, shown = FOUND_SHOWN) => { const r = find(q, items); return foundNote(q, r, Math.min(shown, r.hits.length)); };
  it('counts what is shown, and says when there is more', () => {
    const n = find('electricity bill', items).hits.length;
    expect(n).toBeGreaterThan(FOUND_SHOWN);
    expect(note('electricity bill')).toBe(`Showing 5 of ${n} answers for “electricity bill”.`);
    expect(note('electricity bill', n)).toBe(`${n} answers for “electricity bill”.`);
    expect(note('netflix')).toBe('1 answer for “netflix”.');
    expect(note('300mw')).toBe('4 results for “300mw”.'); // a page isn't an answer
  });
  it('says so when a slip was put right, or when these are only the closest', () => {
    expect(note('irland bills')).toMatch(/^Nothing for “irland bills”\. .+ for “ireland bills”\.$/);
    expect(note('tap water in reykjavik saunas')).toBe('Nothing exactly on “tap water in reykjavik saunas”. The closest Hum has:');
  });
});

describe('numbers as people elsewhere type them', () => {
  it('reads "1 200 MW" as twelve hundred, never as 200, and "0,125 GW" as an eighth', () => {
    expect(amountIn('1 200 MW')?.amount).toEqual({ n: 1200, u: 'MW' });
    expect(amountIn('a 1 000 MW site')).toMatchObject({ amount: { n: 1000, u: 'MW' }, said: '1,000 MW', rest: 'a MW site' });
    expect(amountIn('0,125 GW')?.amount).toEqual({ n: 0.125, u: 'GW' });
    expect(amountIn('in 2030 300 MW')?.amount).toEqual({ n: 300, u: 'MW' }); // a year, then a size
    amountIn('1 '.repeat(20000));
    amountIn('111 '.repeat(10000));
  });
});

it('a pause in general finds the answer about pauses, and a place’s pause finds the place', () => {
  for (const q of ['moratorium', 'data center moratorium', 'has any state banned data centers', 'which places paused data centres']) expect(top(q), q).toBe('pauses');
  for (const [q, slug] of [['oregon moratorium', 'oregon'], ['michigan moratorium', 'michigan'], ['new mexico pause', 'new-mexico']] as const) expect(top(q), q).toBe(slug);
});
describe('Mexico and New Mexico', () => {
  it('are never the same search', () => {
    expect(all('new mexico data centers')).toContain('new-mexico'); expect(all('new mexico data centers')).not.toContain('queretaro');
    expect(top('mexico')).toBe('queretaro'); expect(all('mexico water')).not.toContain('new-mexico');
  });
});
describe('a US state Hum has no answer on', () => {
  it('finds the map of states', () => { for (const q of ['iowa', 'data centers in iowa', 'nebraska', 'north dakota electricity', 'wisconsin', 'us states map']) expect(all(q), q).toContain('/states'); });
  it('comes after the state’s own answer', () => { for (const [q, slug] of [['texas', 'texas'], ['ohio', 'ohio'], ['virginia', 'virginia']] as const) { const h = all(q); expect(h.indexOf(slug), q).toBeLessThan(h.includes('/states') ? h.indexOf('/states') : Infinity); } });
});
