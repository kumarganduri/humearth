import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AnswersSource } from '../answers/types';
import { buttonAddress, buttonSource } from './button';
import { bySite, csv, KEY, load, mark, markOf, references, save, search, type Entry, type Store } from './notebook';
import { toCompare } from './compare';
import { ASK_AGAIN, exampleFrom, whereBody } from './page';
import { claimsIn, cleanUrl, inEnglish, isForeign, lookFor, MAX_CLAIMS, readPasted, sourceLink, spellings } from './parse';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const brief = (t: string) => claimsIn(t).map((c) => [c.text, c.url, c.look.join('|')]);
const A = 'https://a.example/report', B = 'https://b.example/x_(y)';

describe('answers as assistants really write them', () => {
  it('markdown links, a link after the full stop, and two links on one claim', () => {
    expect(brief(`Data centres used 23% of Ireland's power in 2025. [CSO](${A}) Then it slowed.`)).toEqual([["Data centres used 23% of Ireland's power in 2025.", A, '23%']]);
    expect(brief(`They used 485 TWh ([IEA](${A}), [Reuters](${B})).`).map((x) => x[1])).toEqual([A, B]);
    expect(brief(`The [new report](${A}) says 40 million homes lost power.`)[0]).toEqual(['The new report says 40 million homes lost power.', A, '40 million']);
  });
  it('numbered notes with the addresses at the end', () => {
    expect(brief(`Prices rose 12% last year.[1] Demand fell by 3,400 MW[2][3].\n\n[1]: ${A}\n[2] Some title, ${B}\n3. Third: https://c.example/z`)).toEqual([
      ['Prices rose 12% last year.', A, '12%'], ['Demand fell by 3,400 MW.', B, '3,400 MW'], ['Demand fell by 3,400 MW.', 'https://c.example/z', '3,400 MW']]);
    expect(brief(`It cost $4.5 billion【1†source】.\n\n[1] ${A}`)[0]![2]).toBe('4.5 billion');
  });
  it('bare addresses, bullets, bold, and trackers taken off', () => {
    expect(brief(`- **Water:** a site used 660 million litres in 2024 (${A}?utm_source=chatgpt.com).`)).toEqual([['Water: a site used 660 million litres in 2024.', A, '660 million']]);
  });
  it('a sentence without a link is left out, and an abbreviation doesn’t end one', () => {
    expect(brief(`This has no source at all. The U.S. used 183 TWh [x](${A}).`)).toEqual([['The U.S. used 183 TWh.', A, '183 TWh']]);
  });
  it('one claim and one link once, however often they come', () => expect(claimsIn(`It was 23% [a](${A}) [b](${A}).`)).toHaveLength(1));
});

describe('what to look for', () => {
  it('quoted words first, then the number that says most, then names; never a year alone', () => {
    expect(lookFor('He called it “the largest data centre in the world” and gave 23%.')).toMatchObject({ kind: 'quote', look: ['the largest data centre in the world'] });
    expect(lookFor('In 2025, 38 sites used about 9.4 TWh.').look[0]).toBe('9.4 TWh');
    expect(lookFor('In 2025 the Central Statistics Office said so.')).toMatchObject({ kind: 'name', look: ['Central Statistics Office'] });
    expect(lookFor('In 2025 it went up.').kind).toBe('none');
  });
  it('a number as different pages write it', () => {
    expect(spellings('23', '%')).toEqual(expect.arrayContaining(['23%', '23 percent', '23 per cent'])); expect(spellings('5000', ' homes')).toContain('5,000 homes');
    expect(spellings('485', ' TWh')).toEqual(expect.arrayContaining(['485 TWh', '485TWh', '485 terawatt-hours'])); expect(spellings('4.5', ' billion')).toContain('4.5bn');
  });
  it('every other number has a button of its own', () => expect(claimsIn(`It rose from 5% in 2015 to 23%, or 7,662 GWh [x](${A}).`)[0]!.also.map((x) => x.look)).toEqual(expect.arrayContaining(['5%'])));
});

describe('the address', () => {
  it('escapes what means something there, and keeps the page’s own place', () => {
    expect(sourceLink(`${A}#part-2`, ['23%', 'peak-load, now'])).toBe(`${A}#part-2:~:text=23%25&text=peak%2Dload%2C%20now`);
    expect(sourceLink(A, ['one two three four five six seven eight nine ten'])).toContain('text=one%20two%20three%20four,seven%20eight%20nine%20ten');
    expect(sourceLink('https://a.example/r.pdf', ['485 TWh'])).toBe('https://a.example/r.pdf#search=485%20TWh');
  });
  it('looks for what a page in another language would write', () => {
    expect(sourceLink('https://a.de/x', spellings('2.4', '%'))).toContain('text=2%2C4%25'); expect(decodeURIComponent(sourceLink('https://a.de/x', spellings('50', '%')))).toContain('text=50 Prozent');
    expect(decodeURIComponent(sourceLink('https://a.es/x', spellings('5,664', ' GWh')))).toContain('text=5.664 GWh'); expect(sourceLink(A, ['2.4%'])).toBe(`${A}#:~:text=2.4%25`);
  });
  it('only ever leads to a public web page', () => {
    for (const u of ['javascript:alert(1)', 'https://user:pw@a.example/', 'http://localhost/x', 'ftp://a.example', 'https://']) expect(cleanUrl(u), u).toBeNull();
    expect(cleanUrl(`${A}#:~:text=old`)).toBe(A); expect(cleanUrl(`${B}).`)).toBe(B);
    for (const c of claimsIn(`Click 23% [x](javascript:alert(1)) and 24% [y](${A}"onmouseover="x) here.`)) expect(c.href).toMatch(/^https:\/\/a\.example\/report[^"<>]*$/);
  });
  it('stays quick and small on text made to hurt', () => {
    const t = process.cpuUsage(); for (const x of ['['.repeat(60_000), `[a](${'('.repeat(30_000)}`, `23% ${A} `.repeat(3000), '. A'.repeat(20_000), `“${'x'.repeat(59_000)}`, '1,'.repeat(30_000), `[${'[]'.repeat(20_000)}](${A})`,
      '[[]'.repeat(20_000), '【1'.repeat(30_000), '!['.repeat(30_000), '![]('.repeat(15_000), `1. ${'['.repeat(50_000)} ${A}`, `a${' '.repeat(59_000)}b 23% ${A}`, `${A}/${'.'.repeat(59_000)}a`, `${A}/${')'.repeat(59_000)}a`, `23%${'\n'.repeat(59_000)}${A}`]) expect(claimsIn(x).length).toBeLessThanOrEqual(MAX_CLAIMS);
    expect(process.cpuUsage(t).user / 1000).toBeLessThan(1500); // its own working time in ms, not the clock: on a busy computer the clock failed it and the code was fine
  });
});

describe('the notebook', () => {
  const mem = (v?: string): Store => { const m = new Map(v === undefined ? [] : [[KEY, v]]); return { getItem: (k) => m.get(k) ?? null, setItem: (k, x) => void m.set(k, x), removeItem: (k) => void m.delete(k) }; };
  const e = (claim: string, m: Entry['mark'] = 'yes', url = A): Entry => ({ claim, url, mark: m, day: '2026-12-28' });
  it('keeps a mark, changes it, and takes it off when pressed again', () => {
    let l = mark([], e('one')); l = mark(l, e('one', 'no')); expect(l).toHaveLength(1); expect(markOf(l, e('one'))).toBe('no'); expect(mark(l, e('one', 'no'))).toEqual([]);
  });
  it('survives a broken, blocked or full storage', () => {
    for (const v of ['{', '{"a":1}', '[1,null,{"claim":"x"}]', '[{"claim":"x","url":"javascript:1","mark":"yes","day":"d"}]', '[{"claim":"x","url":"https://a.b","mark":"toString","day":"d"}]']) expect(load(mem(v)), v).toEqual([]);
    const bad: Store = { getItem: () => { throw new Error(); }, setItem: () => { throw new Error(); }, removeItem: () => {} }; expect(load(bad)).toEqual([]); expect(save(bad, [e('x')])).toBe(false);
    const s = mem(); expect(save(s, [e('x')])).toBe(true); expect(load(s)).toEqual([e('x')]);
  });
  it('adds up over the weeks: which sites held, references, a spreadsheet', () => {
    const l = [e('a'), e('b'), e('c', 'no'), e('=cmd()', 'partly', B)];
    expect(bySite(l)).toEqual([{ host: 'a.example', yes: 2, of: 3 }]); expect(references(l)).toBe(`a ${A} (checked 2026-12-28)\nb ${A} (checked 2026-12-28)`);
    expect(csv(l)).toContain(`"'=cmd()"`); expect(search(l, 'doesn’t c')).toHaveLength(1);
  });
});

describe('a lit-up number is not yet a claim that holds', () => {
  it('names what else the sentence must say: years, names, and the small words that change a number', () => {
    expect(toCompare('Data centres used up to 23% of Ireland’s metered electricity in 2025.', ['23%'])).toEqual({ must: ['Ireland', '2025'], soft: ['up to'] });
    expect(toCompare('The International Energy Agency expects about 950 TWh by 2030.', ['950 TWh'])).toEqual({ must: ['International Energy Agency', '2030'], soft: ['about', 'by 2030'] });
    expect(toCompare('Prices rose 12%.', ['12%'])).toEqual({ must: [], soft: [] });
  });
  it('stays quick', () => { const t = performance.now(); toCompare('Aa '.repeat(20_000)); toCompare('A'.repeat(50_000)); expect(performance.now() - t).toBeLessThan(500); });
});

it('the example: two claims that hold and one that doesn’t, on pages that say so', () => {
  const c = claimsIn(exampleFrom(src)), says = (k: string, t: string) => src.sources[k]!.quote.replace(/\s+%/g, '%').includes(t);
  expect(c.map((x) => x.look[0])).toEqual(['23%', '5,664', '12%']); expect(says('fc_ie_cso25', '23%')).toBe(true); expect(says('nl_cbs_2025', '5,664')).toBe(true); expect(says('nl_cbs_2025', '12%')).toBe(false);
  expect(whereBody(exampleFrom(src))).toContain('id="wh-example"');
});
it('the button is one line, loads nothing, and never puts the text where a server sees it', () => {
  const a = decodeURIComponent(buttonAddress().slice('javascript:'.length)); expect(a).not.toMatch(/\n|\/\/ |fetch|XMLHttp|import|src=/); expect(a).toContain("'/where#t='"); expect(() => new Function(a)).not.toThrow(); expect(buttonSource()).toContain('noreferrer');
});

describe('what to compare', () => {
  it('a sentence’s first word is not a name, after a label either', () => {
    for (const t of ['Each response uses about a bottle of water.', '**Water:** Each response uses about a bottle of water.', '1. Every query takes 3 Wh.', 'Water: Both sites use it.']) expect(toCompare(t).must, t).toEqual([]);
    expect(toCompare('In 2025, Ireland used 23%.').must).toEqual(expect.arrayContaining(['Ireland', '2025']));
  });
});

describe('the request for sources', () => {
  it('asks for a link and the words, in a length any chat takes, and the page shows all of it', () => { expect(ASK_AGAIN.length).toBeLessThan(500); expect(ASK_AGAIN).toMatch(/link to the page/); expect(ASK_AGAIN).toMatch(/word for word/); expect(ASK_AGAIN).toMatch(/say so/); expect(whereBody('x')).toContain(ASK_AGAIN); });
});

describe('answers in other languages', () => {
  const href = (t: string) => decodeURIComponent(claimsIn(t)[0]!.href);
  it('a decimal comma is a decimal, and an English page is searched for the English spelling', () => {
    const h = href(`Una pregunta gasta 0,34 Wh [x](${A}).`); expect(h).toContain('text=0.34 Wh'); expect(h).toContain('text=0,34 Wh'); expect(brief(`Una pregunta gasta 0,34 Wh [x](${A}).`)[0]![2]).toBe('0,34 Wh');
    expect(href(`Usaron el 1,5 % de la electricidad del mundo [x](${A}).`)).toContain('text=1.5%'); expect(href(`Entrenar GPT-3 gastó 1.287 MWh de electricidad en los cálculos [x](${A}).`)).toContain('text=1,287 MWh');
    expect(href(`El centro usa 4 millones de litros al día, según la empresa [x](${A}).`)).toMatch(/text=4 million&text=4 millones/); expect(href(`La red necesita 7 300 millones de dólares en los próximos años [x](${A}).`)).toContain('text=7,300 million');
    expect(href(`Die Rechenzentren brauchen 2,5 Milliarden Euro und 21,3 TWh [x](${A}).`)).toContain('text=2.5 billion');
  });
  it('an English text is read as before, and a name’s number is not a figure', () => {
    expect(isForeign('The plant uses 1.287 MWh in an hour.')).toBe(false); expect(inEnglish('1.287')).toBe('1.287'); expect(inEnglish('1,287')).toBe('1,287'); expect(inEnglish('1.287', true)).toBe('1,287'); expect(inEnglish('0,125')).toBe('0.125');
    expect(claimsIn(`Training GPT-3 took 1,287 MWh [x](${A}).`)[0]!.also).toEqual([]);
  });
});

describe('what an answer doesn’t back up', () => {
  it('lists statements with a figure and no link, but not ones whose link comes right after', () => {
    const r = readPasted(`In Ireland data centres used 22% of the power. In the Netherlands it was 5% [CBS](${A}). Texas used 21.8 TWh. [EPRI](${B}) It began in 2019. There are 3 reasons.`);
    expect(r.claims).toHaveLength(2); expect(r.bare).toEqual(['In Ireland data centres used 22% of the power.']);
  });
  it('takes addresses without https, in the text and in a link', () => {
    expect(claimsIn('It was 4.4% in 2023 (www.energy.gov/articles/x).')[0]).toMatchObject({ url: 'https://www.energy.gov/articles/x', text: 'It was 4.4% in 2023.' }); expect(claimsIn('It was 4.4% in 2023, says energy.gov/articles/x.')[0]!.url).toBe('https://energy.gov/articles/x');
    expect(claimsIn('It was 4.4% [DOE](www.energy.gov/x).')[0]!.url).toBe('https://www.energy.gov/x');
    expect(readPasted('Write to me@energy.gov and/or the office. It was 4.4% in kWh/day, or 5.5 km/h. OpenAI.com says 3%.').claims).toEqual([]);
    expect(claimsIn(`It was 4.4% [energy.gov/x](${A}).`).map((c) => c.url)).toEqual([A]);
  });
  it('names links that can’t be opened', () => { const r = readPasted(`It was 23% (htp://www.cso.ie/x) and 24% (https:/b.example/y). It was 25% [x](${A}).`); expect(r.broken).toEqual(['htp://www.cso.ie/x', 'https:/b.example/y']); expect(r.claims).toHaveLength(1); });
  it('says how many claims there were when it stops', () => { const r = readPasted(Array.from({ length: 70 }, (_, i) => `Site ${i} used ${i + 10}.5% of it [x](${A}).`).join(' ')); expect([r.claims.length, r.of]).toEqual([MAX_CLAIMS, 70]); });
});
