import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { about, amountFromHash, amountText, convertBody, convertCardHtml, convertHash, energyText, EXAMPLES, HOURS_A_YEAR, lead, lines, MAX_AMOUNT, readAmount, shareText, START, toWh } from './convert';
import { glossaryBody, glossaryFindables, pressBody, quizBody, quizEndHtml, quizShareText } from './more';
import { answerPages, answersFile, FOOTER_HTML, FRONT_CLAIMS, REPO, searchPages, sitemapXml } from './pages';
import { matches, QUIZ_SIZE, quizHash, quizPick, quizPool, quizSeed, quizSeedFromHash } from './pure';
import { answerPage, embedCode } from './render';
import { validateAnswersSource } from './schema';
import { waterParts } from './water';
import { co2Parts } from './co2';
import { both2 } from './pages';
import type { AnswersSource, Findable, GlossaryTerm } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const rung = (k: string) => src.ladder.find((r) => r.key === k)!;

describe('the converter', () => {
  it('reads a number and a unit, and refuses what is not one', () => {
    expect(readAmount('1,200', 'MW')).toEqual({ n: 1200, u: 'MW' });
    expect(readAmount(' 0.5 ', 'TWh')).toEqual({ n: 0.5, u: 'TWh' });
    // A comma for the decimals, and a space or a point for the thousands, as much of the world types them.
    for (const [typed, n] of [['1,5', 1.5], ['0,125', 0.125], ['1 200', 1200], ['1 200,5', 1200.5], ['1.200,5', 1200.5], ['12,34,567', MAX_AMOUNT], ['1,234.5', 1234.5]] as const) expect(readAmount(typed, 'GW'), typed).toEqual({ n, u: 'GW' });
    for (const bad of ['', 'abc', '0', '-3', 'Infinity']) expect(readAmount(bad, 'MW')).toBeNull();
    expect(readAmount('5', 'furlongs')).toBeNull();
    expect(readAmount('1e30', 'GW')!.n).toBe(MAX_AMOUNT);
  });
  it('treats a size as drawn every hour of a year, as Hum’s own sums do', () => {
    expect(HOURS_A_YEAR).toBe(8760);
    expect(toWh({ n: 1, u: 'GW' })).toBeCloseTo(src.calcs.ae_1gw!.result * 1e12, 0); // "1 GW × 24 hours × 365 days = 8.76 TWh"
    expect(toWh({ n: 5, u: 'GW' })).toBeCloseTo(src.calcs.ae_5gw!.result * 1e12, 0);
    expect(toWh({ n: 28, u: 'kWh' })).toBe(rung('home').wh);
    expect(energyText(toWh({ n: 1, u: 'GW' }))).toBe('8.76 TWh');
    expect(energyText(0.34)).toBe('0.34 Wh');
    expect(amountText({ n: 1200, u: 'MW' })).toBe('1,200 MW');
  });
  it('rounds counts to two figures, in words when they are big', () => {
    expect(about(56.4)).toBe('56');
    expect(about(1549)).toBe('1,500');
    expect(about(46_190_000)).toBe('46 million');
    expect(about(1.43e15)).toBe('1,400 trillion');
  });
  it('compares only with the ladder’s rungs, and drops lines that would be less than one', () => {
    const one = lines(rung('phone').wh, src.ladder);
    expect(one.find((l) => l.key === 'phone')).toMatchObject({ big: '1', rest: 'phone charge' });
    expect(one.find((l) => l.key === 'question')!.big).toBe(about(rung('phone').wh / rung('question').wh));
    expect(one.some((l) => l.key === 'kettle')).toBe(false);
    const world = lines(rung('all').wh, src.ladder);
    expect(world.find((l) => l.key === 'all')).toMatchObject({ big: 'The same' });
    expect(world.find((l) => l.key === 'home')).toMatchObject({ big: about(rung('all').wh / rung('homeyear').wh), rest: 'US homes for a year' });
    expect(world.find((l) => l.key === 'ai')!.big).toMatch(/ times$/);
    const gw = lines(toWh({ n: 1, u: 'GW' }), src.ladder);
    expect(gw.find((l) => l.key === 'all')!.big).toBe('1.8%');
    for (const l of [...one, ...world, ...gw]) expect(l.note.length).toBeGreaterThan(5); // every line says what it rests on
    expect(gw.map((l) => l.key)).toEqual(['home', 'ai', 'all']); // "26 trillion questions" helps nobody
    expect(lines(1000, src.ladder).map((l) => l.key)).toEqual(['question', 'phone', 'video', 'kettle', 'home']);
    expect(lines(0.001, src.ladder)).toEqual([]);
  });
  it('uses the visitor’s own country’s home when Hum has one', () => {
    const h = src.homes![0]!;
    const home = { langs: h.langs, label: h.label, kwh: h.kwh, year: h.year, by: 'Ofgem' };
    const l = lines(h.kwh * 1000 * 3, src.ladder, home).find((x) => x.key === 'home')!;
    expect(l.big).toBe('3');
    expect(l.rest).toBe(`${h.label.replace(/^an? /, '').replace(/\bhome\b/, 'homes')} for a year`);
    expect(l.note).toContain(`${h.kwh.toLocaleString('en-US')} kWh`);
    expect(lines(h.kwh * 1000 / 365, src.ladder, home).find((x) => x.key === 'home')).toMatchObject({ big: '24', rest: `hours of electricity for ${h.label}` });
  });
  it('says the assumption whenever the number is a size', () => {
    expect(lead({ n: 100, u: 'MW' })).toContain('full power every hour of a year');
    expect(lead({ n: 485, u: 'TWh' })).toBe('485 TWh of electricity is about:');
    expect(lead({ n: 5000, u: 'kWh' })).toBe('5,000 kWh of electricity (5 MWh) is about:');
    expect(shareText({ n: 1, u: 'GW' }, src.ladder)).toContain('at full power all year would use 8.76 TWh');
    expect(convertCardHtml(null, src.ladder)).toContain('Type a number');
    expect(convertCardHtml({ n: 0.001, u: 'Wh' }, src.ladder)).toContain('too small');
  });
  it('carries the number after the #, and reads it back', () => {
    expect(convertHash({ n: 2.5, u: 'GW' })).toBe('#n=2.5&u=GW');
    expect(amountFromHash('#n=2.5&u=GW')).toEqual({ n: 2.5, u: 'GW' });
    expect(amountFromHash('#n=2.5&u=parsecs')).toBeNull();
    expect(amountFromHash('#zoom')).toBeNull();
  });
  it('is prebuilt with its example, its sources and no inline styles', () => {
    const html = convertBody(src, both2(waterParts(src), co2Parts(src)));
    expect(html).toContain(convertCardHtml(START, src.ladder));
    expect(html).not.toMatch(/\sstyle=/);
    for (const k of ['question', 'phone', 'homeyear', 'all']) expect(html).toContain(src.sources[rung(k).source]!.url.replace(/&/g, '&amp;'));
    for (const a of EXAMPLES) expect(html).toContain(`data-n="${a.n}" data-u="${a.u}"`);
    expect(html).toContain('8,760 hours in a year');
  });
});

describe('the glossary', () => {
  const terms = src.glossary!;
  it('has every term once, in plain words, pointing at real answers', () => {
    expect(terms.length).toBeGreaterThan(20);
    expect(new Set(terms.map((g) => g.id)).size).toBe(terms.length);
    const html = glossaryBody(src, REPO);
    for (const g of terms) {
      expect(html).toContain(`<div id="${g.id}"><dt>`);
      for (const s of g.see ?? []) expect(html).toContain(`href="/q/${s}"`);
    }
  });
  it('is checked by the build', () => {
    const bad = (g: unknown) => validateAnswersSource({ ...src, glossary: [g] as GlossaryTerm[] }).join(' ');
    expect(bad({ id: 'Bad Id', term: 'x', plain: 'y' })).toContain('lower-case words joined by hyphens');
    expect(bad({ id: 'ok', term: '', plain: 'y' })).toContain('.term');
    expect(bad({ id: 'ok', term: 'x', plain: 'y', see: ['no-such-answer'] })).toContain('unknown answer "no-such-answer"');
    expect(validateAnswersSource({ ...src, glossary: [terms[0]!, terms[0]!] }).join(' ')).toContain('used twice');
    expect(validateAnswersSource({ ...src, glossary: 'none' as unknown as GlossaryTerm[] }).join(' ')).toContain('glossary: must be a list');
    expect(validateAnswersSource(src)).toEqual([]);
  });
  it('is found by search without pushing answers down', () => {
    const f = answersFile(src, 'x', 'y', []);
    const all: Findable[] = [...f.answers, ...f.pages];
    const top = (q: string) => { const m = matches(q, all)[0]; return m ? (m.href ?? m.slug) : null; };
    expect(top('what does PUE mean')).toBe('/glossary#pue');
    expect(top('jevons')).toBe('efficiency-rebound'); // the answer first, its glossary line after
    expect(matches('jevons', all).map((m) => m.href)).toContain('/glossary#rebound');
    expect(top('how many GW')).toBe('big-data-centre');
    expect(top('how many data centres are there')).toBe('how-many-data-centres');
    expect(top('glossary')).toBe('/glossary');
    expect(top('convert megawatts')).toBe('/convert');
    expect(top('quiz')).toBe('/quiz');
    expect(top('journalists')).toBe('/press');
    expect(glossaryFindables(terms)).toHaveLength(terms.length);
  });
});

describe('for journalists', () => {
  it('gives every ladder figure with its source and the date it was checked', () => {
    const html = pressBody(src, { claims: FRONT_CLAIMS, repo: REPO });
    for (const r of src.ladder) {
      expect(html).toContain(`<b>${r.label.replace(/’/g, '’')}:</b>`);
      expect(html).toContain(src.sources[r.source]!.url.replace(/&/g, '&amp;'));
    }
    for (const s of FRONT_CLAIMS) expect(html).toContain(`href="/q/${s}"`);
    expect(html).toContain(`${src.answers.filter((a) => a.stamp).length} checked claims among ${src.answers.length} answers`);
    expect(html).not.toMatch(/\sstyle=/);
  });
});

describe('the quiz', () => {
  it('deals the same round for the same seed, and a different one for another', () => {
    const a = quizPick(src.deck, 4821), b = quizPick(src.deck, 4821), c = quizPick(src.deck, 4822);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a).toHaveLength(QUIZ_SIZE);
    expect(new Set(a).size).toBe(QUIZ_SIZE);
    for (const s of a) expect(src.deck).toContain(s);
    expect(quizPick(['x', 'y'], 7)).toHaveLength(2);
  });
  it('keeps the round in the link', () => {
    expect(quizHash(4821)).toBe('#set=4821');
    expect(quizSeedFromHash('#set=4821')).toBe(4821);
    for (const bad of ['', '#set=', '#set=0', '#set=abc', '#set=12345678', '#q=water']) expect(quizSeedFromHash(bad)).toBeNull();
    for (const r of [0, 0.5, 0.999999]) { const s = quizSeed(r); expect(quizSeedFromHash(quizHash(s))).toBe(s); }
  });
  it('shows the score, each answer and a link that deals the same questions', () => {
    const played = quizPick(src.deck, 9).map((s, i) => { const a = src.answers.find((x) => x.slug === s)!; return { slug: a.slug, q: a.q, result: a.result, right: i < 7 }; });
    const html = quizEndHtml(played, 9);
    expect(html).toContain('You got 7 of 10.');
    expect(html).toContain('data-share-url="https://humearth.org/quiz#set=9"');
    expect(html).toContain(quizShareText(7, 10).replace(/’/g, '’'));
    expect((html.match(/Missed/g) ?? []).length).toBe(3);
    for (const p of played) expect(html).toContain(`href="/q/${p.slug}"`);
    expect(quizBody(src)).toContain(`Drawn from ${quizPool(src).length} checked answers`);
    expect(quizPool(src)).toBe(src.today);
    expect(quizPool({ deck: ['a'] })).toEqual(['a']);
  });
  it('can only deal cards that can be played', () => {
    for (const s of [...src.deck, ...quizPool(src)]) { const a = src.answers.find((x) => x.slug === s)!; expect(a.type === 'claim' ? !!a.stamp : !!a.guess).toBe(true); }
  });
});

describe('putting an answer on another site', () => {
  it('is a picture and a link, nothing that runs', () => {
    const a = src.answers.find((x) => x.slug === 'bottle-of-water')!;
    const code = embedCode(a);
    expect(code).toBe(`<a href="https://humearth.org/q/bottle-of-water"><img src="https://humearth.org/og/q/bottle-of-water.png" alt="${a.q} Hum’s verdict: ${a.stamp}. ${a.result}." width="600" height="315"></a>`.replace(/"(Does[^"]*)"/, (_, t: string) => `"${t.replace(/&/g, '&amp;')}"`));
    expect(code).not.toMatch(/script|style|on\w+=/);
    const page = answerPage(a, src);
    expect(page).toContain('<summary>Put this on your site</summary>');
    expect(page).toContain('&lt;a href=&quot;https://humearth.org/q/bottle-of-water&quot;&gt;');
  });
});

describe('the new pages are wired in', () => {
  it('are generated, linked, searchable and in the sitemap', () => {
    const pages = answerPages(src);
    expect(pages['glossary.html']).toContain('<h1>Words and units, in plain words</h1>');
    expect(pages['press.html']).toContain('<h1>For journalists</h1>');
    expect(pages['quiz.html']).toContain('src="/src/quiz.ts"');
    expect(pages['convert.html']).toContain('src="/src/convert.ts"');
    for (const p of ['/convert', '/quiz', '/glossary', '/press']) {
      expect(sitemapXml(src)).toContain(`<loc>https://humearth.org${p}</loc>`);
      expect(pages['about.html']).toContain(`href="${p}"`);
      expect(searchPages([], src.glossary).some((x) => x.href === p)).toBe(true);
    }
    expect(pages['about.html']).toContain('href="/press"');
    expect(pages['q/one-question.html']).toContain('rel="search"');
  });
});
