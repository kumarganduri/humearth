import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { an, amountText, energyText, lines, toWh, type Amount } from './convert';
import { answerPages, answersFile, nearBody, sitemapXml } from './pages';
import { KNOWN, PLACES, plannedBody, plannedData, QUESTIONS, readSize, sheetTitle, SIZE_EXAMPLES, sizeCardHtml, sizeFromHash, sizeProblem, sizeUrl, START_SIZE, storyText, yardstickLine } from './planned';
import { matches, type LocalHome } from './pure';
import type { AnswersSource, Findable } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const data = plannedData(src);
const { rungs } = data;
const html = plannedBody(src);
const text = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const get = (slug: string) => src.answers.find((a) => a.slug === slug)!;
const gb: LocalHome = { langs: ['en-GB'], label: src.homes![0]!.label, kwh: src.homes![0]!.kwh, year: src.homes![0]!.year, by: 'Ofgem' };

describe('the size', () => {
  it('reads a number in MW or GW, and the ways people paste one', () => {
    expect(readSize('300', 'MW')).toEqual({ n: 300, u: 'MW' });
    expect(readSize(' 1,200 ', 'MW')).toEqual({ n: 1200, u: 'MW' });
    expect(readSize('1.5', 'GW')).toEqual({ n: 1.5, u: 'GW' });
    expect(readSize('1,5', 'GW')).toEqual({ n: 1.5, u: 'GW' });
    expect(readSize('0,125', 'GW')).toEqual({ n: 0.125, u: 'GW' });
    expect(readSize('1 GW', 'MW')).toEqual({ n: 1, u: 'GW' });
    expect(readSize('300mw', 'GW')).toEqual({ n: 300, u: 'MW' });
    for (const bad of ['', ' ', 'abc', '0', '-3', '1.2.3', '.', ',', 'Infinity', 'NaN', '1e9', null, undefined]) expect(readSize(bad, 'MW'), String(bad)).toBeNull();
    expect(readSize('300', 'TWh')).toBeNull();
  });
  it('takes only a size from a link', () => {
    expect(sizeFromHash('#n=2.5&u=GW')).toEqual({ n: 2.5, u: 'GW' });
    for (const bad of ['', '#ask', '#n=485&u=TWh', '#n=x&u=MW', '#n=-1&u=GW']) expect(sizeFromHash(bad), bad).toBeNull();
    expect(sizeUrl(START_SIZE)).toBe('https://humearth.org/planned#n=300&u=MW');
  });
  it('says so when the number can’t be a data centre, instead of a silly sum', () => {
    const silly: [Amount | null, string][] = [[null, 'above zero'], [{ n: 1e-7, u: 'MW' }, 'less than one home'], [{ n: 1e6, u: 'GW' }, 'every data centre in the world'], [{ n: 60, u: 'GW' }, 'every data centre in the world']];
    for (const [a, say] of silly) {
      expect(sizeProblem(a, rungs)).toContain(say);
      expect(text(sizeCardHtml(a, rungs))).toContain(say);
    }
    for (const a of SIZE_EXAMPLES) expect(sizeProblem(a, rungs)).toBe('');
  });
  it('never prints NaN, undefined or Infinity', () => {
    for (const n of [0.002, 0.5, 8, 11, 300, 999, 5000, 54000]) for (const h of [null, gb]) {
      const a = { n, u: 'MW' } as Amount;
      if (sizeProblem(a, rungs, h)) continue;
      expect(sizeCardHtml(a, rungs, h) + storyText(a, rungs, h)).not.toMatch(/NaN|undefined|Infinity|null/);
    }
    expect(html).not.toMatch(/NaN|undefined|Infinity/);
  });
  it('is the converter’s own sum, in homes and as a share, with the assumption', () => {
    const own = lines(toWh(START_SIZE), src.ladder);
    const card = text(sizeCardHtml(START_SIZE, rungs));
    for (const key of ['home', 'all']) { const l = own.find((x) => x.key === key)!; expect(card).toContain(`${l.big} ${l.rest}`); }
    expect(card).toContain('full power every hour of a year');
    expect(card).not.toContain('what AI in'); // that comparison is on the converter
  });
  it('says “an” where English does', () => {
    expect([8, 11, 18, 80, 800, 8.5, 1, 100, 110, 180, 300, 1100].map((n) => an({ n, u: 'MW' }))).toEqual(['An', 'An', 'An', 'An', 'An', 'An', 'A', 'A', 'A', 'A', 'A', 'A']);
    expect(an({ n: 11000, u: 'MW' })).toBe('An');
    expect(sheetTitle({ n: 800, u: 'MW' })).toBe('An 800 MW data centre');
  });
});

describe('the text to copy', () => {
  it('holds the size, the homes, the share and the ceiling, in three sentences', () => {
    const s = storyText(START_SIZE, rungs), own = lines(toWh(START_SIZE), src.ladder);
    for (const l of own.filter((x) => x.key !== 'ai')) expect(s).toContain(l.big);
    expect(s).toContain(energyText(toWh(START_SIZE)));
    expect(s).toContain('US homes use in a year');
    expect(s).toContain('a rough upper size, not a forecast');
    expect(s.match(/[.](?= |$)/g)).toHaveLength(3);
  });
  it('uses the visitor’s own country’s home, and names where it comes from', () => {
    expect(storyText(START_SIZE, rungs, gb)).toContain('typical homes in Great Britain use in a year');
    expect(yardstickLine(data.from, gb)).toContain(src.sources[src.homes![0]!.source]!.url.replace(/&/g, '&amp;'));
    expect(yardstickLine(data.from)).toContain(src.sources[src.ladder.find((r) => r.key === 'homeyear')!.source]!.url);
    for (const h of src.homes!) expect(data.from.homes[h.label]![1]).toMatch(/^https:/);
  });
});

describe('the page', () => {
  it('says what is known in the answers’ own plain words, each with its link', () => {
    for (const slug of KNOWN) { expect(text(html), slug).toContain(get(slug).plain); expect(html).toContain(`href="/q/${slug}"`); }
    for (const [slug] of PLACES) { expect(get(slug), slug).toBeTruthy(); expect(html).toContain(`href="/q/${slug}"`); }
    // Backup generators have an answer of their own since 2026-12-26.
    expect(html).toContain('href="/q/backup-generators"');
    for (const place of ['Fairfax County, Virginia', 'Chandler, Arizona']) expect(get('data-centre-noise').answer).toContain(place);
  });
  it('every number on it comes from the data or the converter', () => {
    const allowed = [...[...KNOWN, 'loudoun'].map((s) => `${get(s).q} ${get(s).plain}`), get('big-data-centre').q, text(sizeCardHtml(START_SIZE, rungs)), storyText(START_SIZE, rungs), ...SIZE_EXAMPLES.map(amountText)].join(' ');
    const nums = (s: string) => s.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
    const known = new Set(nums(allowed));
    expect(nums(text(html).replace(/^.*?<main/s, '')).filter((n) => !known.has(n.replace(/,$/, '')) && !known.has(n))).toEqual([]);
  });
  it('asks six to eight questions, with no figures in them', () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(6);
    expect(QUESTIONS.length).toBeLessThanOrEqual(8);
    for (const q of QUESTIONS) { expect(q).toMatch(/\?/); expect(q).not.toMatch(/\d/); }
  });
  it('is written like the rest: curly quotes, CO₂, no long dashes, no inline styles', () => {
    expect(text(html)).not.toMatch(/[A-Za-z]'[A-Za-z]|"|—|CO2/);
    expect(html).not.toMatch(/\sstyle=|\son\w+=/);
  });
  it('is generated, listed, linked and found by search', () => {
    const pages = answerPages(src);
    expect(pages['planned.html']).toContain('src="/src/planned.ts"');
    expect(sitemapXml(src)).toContain('<loc>https://humearth.org/planned</loc>');
    expect(pages['about.html']).toContain('href="/planned"');
    expect(nearBody(src)).toContain('href="/planned"');
    const f = answersFile(src, 'x', 'now');
    const all: Findable[] = [...f.answers, ...f.pages];
    const top = (q: string) => matches(q, all)[0]?.href;
    expect(top('questions to ask at the meeting')).toBe('/planned');
    expect(top('planned near me')).toMatch(/^\/(planned|near-a-data-centre)$/);
  });
});
