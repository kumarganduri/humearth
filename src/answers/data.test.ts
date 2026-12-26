import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANSWERS_CSV_HEAD, answersCsv, correctionsBody, csv, dataBody, SOURCES_CSV_HEAD, sourcesCsv } from './data';
import { answerPage, correctionNote, correctionsSorted } from './render';
import { answerPages, REPO, searchPages, sitemapXml } from './pages';
import { matches, searchFromHash, searchHash, SEARCH_MAX } from './pure';
import { validateAnswersSource } from './schema';
import { quoteRows } from '../how/sources';
import type { AnswersSource, Correction } from './types';

const src: AnswersSource = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8'));
const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f.replace('.source.json', ''), JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
const rows = quoteRows(files, null);

/** A small reader for the files Hum writes: quoted cells, doubled quotes, CRLF line ends. */
function parseCsv(text: string): string[][] {
  const out: string[][] = [[]];
  let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.at(-1)!.push(cell); cell = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { out.at(-1)!.push(cell); cell = ''; out.push([]); i++; }
    else cell += c;
  }
  if (out.at(-1)!.length === 0) out.pop();
  return out;
}

describe('the downloads', () => {
  it('writes CSV a spreadsheet reads back exactly: commas, quotes and line breaks survive', () => {
    const table = [['a', 'b'], ['plain', 'has, a comma'], ['says "hello"', 'two\nlines'], ['', '“curly” and ’s']];
    expect(csv(table)).toBe('a,b\r\nplain,"has, a comma"\r\n"says ""hello""","two\nlines"\r\n,“curly” and ’s\r\n');
    expect(parseCsv(csv(table))).toEqual(table);
  });
  it('answers.csv has one row for each answer, with its verdict, dates and link', () => {
    const table = parseCsv(answersCsv(src));
    expect(table[0]).toEqual(ANSWERS_CSV_HEAD);
    expect(table).toHaveLength(src.answers.length + 1);
    for (const r of table) expect(r).toHaveLength(ANSWERS_CSV_HEAD.length);
    const bottle = table.find((r) => r[0] === 'https://humearth.org/q/bottle-of-water')!;
    const a = src.answers.find((x) => x.slug === 'bottle-of-water')!;
    expect(bottle.slice(1)).toEqual([a.q, 'Partly true', a.result, a.plain, a.cat, a.added, a.cites.map((k) => src.sources[k]!.retrieved).sort().at(-1)]);
    expect(table.find((r) => r[0] === 'https://humearth.org/q/one-question')![2]).toBe(''); // a how-much question has no verdict
  });
  it('sources.csv has one row for each quote Hum cites, word for word, with an https link', () => {
    const table = parseCsv(sourcesCsv(rows));
    expect(table[0]).toEqual(SOURCES_CSV_HEAD);
    expect(table).toHaveLength(rows.length + 1);
    expect(rows.length).toBeGreaterThan(600);
    table.slice(1).forEach((r, i) => {
      expect(r).toHaveLength(SOURCES_CSV_HEAD.length);
      expect(r[1]).toMatch(/^https:\/\//);
      expect(r[2]).toBe(rows[i]!.quote);
      expect(r[4]).toMatch(/^https:\/\/humearth\.org\//);
    });
  });
  it('no cell would run as a formula when opened in a spreadsheet', () => {
    for (const text of [answersCsv(src), sourcesCsv(rows)]) for (const r of parseCsv(text)) for (const c of r) expect(c).not.toMatch(/^[=+@]|^-\D/);
  });
  it('the page counts what the files hold and links every file', () => {
    const html = dataBody(src, { quotes: rows.length, pages: new Set(rows.map((r) => r.url)).size }, REPO);
    expect(html).toContain(`Every answer (${src.answers.length})`);
    expect(html).toContain(`Every quote (${rows.length.toLocaleString('en-US')}, from ${new Set(rows.map((r) => r.url)).size} pages)`);
    for (const f of ['answers.csv', 'sources.csv', 'answers.json', 'constants.json', 'series.json', 'countries.json', 'hubs.json']) expect(html).toContain(`href="/data/${f}"`);
    for (const f of ['answers.json', 'constants.json', 'series.json', 'countries.json', 'hubs.json']) expect(() => JSON.parse(readFileSync(`public/data/${f}`, 'utf8'))).not.toThrow();
  });
});

describe('corrections', () => {
  const withList = (corrections: unknown): AnswersSource => ({ ...src, corrections: corrections as Correction[] });
  const fix: Correction = { date: '2026-12-01', slug: 'flight', text: 'The page said 9 km. The sum gives 0.9 km, and the page now says so.' };
  it('the real list passes, newest first', () => {
    expect(validateAnswersSource(src)).toEqual([]);
    const list = correctionsSorted(src);
    for (let i = 1; i < list.length; i++) expect(list[i - 1]!.date >= list[i]!.date).toBe(true);
  });
  it('each one needs a day, what changed, and exactly one place', () => {
    const errs = (c: unknown) => validateAnswersSource(withList([c])).join(' | ');
    expect(errs(fix)).toBe('');
    expect(errs({ ...fix, date: 'last week' })).toContain('.date: the day it was fixed');
    expect(errs({ ...fix, date: '2020-01-01' })).toContain('is before the launch');
    expect(errs({ ...fix, text: ' ' })).toContain('.text: say what was wrong');
    expect(errs({ ...fix, slug: 'no-such-answer' })).toContain('unknown answer "no-such-answer"');
    expect(errs({ date: fix.date, text: fix.text })).toContain('name the answer (slug) or the page');
    expect(errs({ ...fix, page: '/about', pageName: 'About' })).toContain('not both');
    expect(errs({ date: fix.date, text: fix.text, page: 'https://example.com', pageName: 'x' })).toContain('a path on this site');
    expect(errs({ date: fix.date, text: fix.text, page: '/about' })).toContain('with a pageName');
    expect(validateAnswersSource(withList('none')).join(' ')).toContain('corrections: must be a list');
  });
  it('the page lists them with the day and the place, and says where the list begins', () => {
    const html = correctionsBody(withList([fix, { date: '2026-12-20', page: '/about', pageName: 'Who makes Hum', text: 'Later & <b>escaped</b>.' }]), REPO);
    expect(html.indexOf('20 Dec 2026')).toBeLessThan(html.indexOf('1 Dec 2026'));
    expect(html).toContain('<a href="/q/flight">');
    expect(html).toContain('<a href="/about">Who makes Hum</a>');
    expect(html).toContain('Later &amp; &lt;b&gt;escaped&lt;/b&gt;.');
    expect(html).toContain('The list begins on 1 Dec 2026.');
    expect(correctionsBody(withList([]), REPO)).toContain('Nothing is on the list yet.');
    expect(correctionsBody(src, REPO)).toContain(src.corrections![0]!.text.replace(/’/g, '’'));
  });
  it('an answer that was corrected says so on its own page; the others don’t', () => {
    const s = withList([fix]);
    expect(correctionNote('flight', s)).toContain('Corrected 1 Dec 2026');
    expect(answerPage(s.answers.find((a) => a.slug === 'flight')!, s)).toContain('class="corrected"');
    expect(correctionNote('netflix', s)).toBe('');
    expect(answerPage(src.answers.find((a) => a.slug === 'netflix')!, src)).not.toContain('class="corrected"');
  });
  it('About, the sitemap and search lead to both pages', () => {
    const pages = answerPages(src);
    expect(pages['about.html']).toContain('href="/corrections"');
    expect(pages['about.html']).toContain('href="/open-data"');
    expect(pages['corrections.html']).toContain('<h1>Corrections</h1>');
    for (const p of ['/open-data', '/corrections']) expect(sitemapXml(src)).toContain(`<loc>https://humearth.org${p}</loc>`);
    const all = [...src.answers.map((a) => ({ href: `/q/${a.slug}`, q: a.q, keys: a.keys })), ...searchPages([])];
    expect(matches('download the data as csv', all)[0]?.href).toBe('/open-data');
    expect(matches('corrections', all)[0]?.href).toBe('/corrections');
    expect(matches('what did Hum get wrong', all)[0]?.href).toBe('/corrections');
  });
});

describe('a search as a link', () => {
  it('goes after the # and comes back as typed', () => {
    expect(searchHash('bottle of water')).toBe('#q=bottle%20of%20water');
    expect(searchFromHash(searchHash('  Loudoun County  '))).toBe('Loudoun County');
    expect(searchFromHash(searchHash('¿cuánta agua? 100%'))).toBe('¿cuánta agua? 100%');
    expect(searchHash('   ')).toBe('');
  });
  it('reads + as a space, stops at &, and ignores other anchors', () => {
    expect(searchFromHash('#q=data+centre+noise&x=1')).toBe('data centre noise');
    expect(searchFromHash('#zoom')).toBe('');
    expect(searchFromHash('')).toBe('');
  });
  it('a broken or oversized link can’t carry junk into the page', () => {
    expect(searchFromHash('#q=%E0%A4%A')).toBe('');
    expect(searchFromHash(`#q=${'a'.repeat(500)}`)).toHaveLength(SEARCH_MAX);
    expect(searchFromHash('#q=one%0Atwo%00three')).toBe('one two three');
  });
});
