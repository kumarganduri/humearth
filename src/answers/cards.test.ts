import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerCardSvg, answerLayout, needsClaim } from './og';
import { CARD_PAGES, pageCard, pageCardSvg, placeCard, placeCardSvg, QUIZ_CARD_CLAIM, topicCardSvg } from './cards';
import { PLACES } from './places';
import { lines, START, toWh } from './convert';
import { checkedClaims } from './extra';
import { answerPages } from './pages';
import { fitSentences, resultLine, topicSlug } from './render';
import { CATEGORIES, type AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const texts = (svg: string) => [...svg.matchAll(/<text x="([\d.]+)"([^>]*)>(.*?)<\/text>/g)].map((m) => ({ x: Number(m[1]), attrs: m[2]!, size: Number(/font-size="(\d+)"/.exec(m[2]!)![1]), t: m[3]!.replace(/<[^>]+>/g, '') }));

describe('cards for the generated pages', () => {
  it('each page points at its own card, with words for people who can’t see it', () => {
    const pages = answerPages(src);
    for (const p of CARD_PAGES.filter((x) => !['open-data', 'today', 'guess', 'place', 'witness', 'promises', 'night', 'code', 'where'].includes(x))) { // written by build-data, a page of its own; /place in place.test.ts
      expect(pages[`${p}.html`], p).toContain(`content="https://humearth.org/og/${p}.png"`);
      expect(pages[`${p}.html`], p).not.toContain('/og/home.png');
    }
    const alts = [...CARD_PAGES.map((p) => pageCard(p, src).ogAlt), ...PLACES.map((p) => placeCard(p, src).ogAlt)];
    expect(new Set(alts).size).toBe(alts.length);
    for (const a of alts) expect(a).not.toMatch(/undefined|NaN/);
  });
  it('is a 1200x630 SVG with escaped text that stays inside the picture', () => {
    for (const [p, svg] of [...CARD_PAGES.map((x) => [x, pageCardSvg(x, src)] as const), ...PLACES.map((x) => [x.slug, placeCardSvg(x, src)] as const)]) {
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"')).toBe(true);
      expect(svg).not.toMatch(/&(?!amp;|lt;|gt;|quot;|#39;)|undefined|NaN/);
      expect(svg).not.toContain('₂'); // not in the card fonts
      for (const t of texts(svg)) if (t.attrs.includes('Mono')) expect(t.x + t.t.length * t.size * 0.63, `${p}: ${t.t}`).toBeLessThan(1140);
      for (const m of svg.matchAll(/<rect x="([\d.]+)"[^>]*? width="([\d.]+)"/g)) expect(Number(m[1]) + Number(m[2]), p).toBeLessThanOrEqual(1140);
    }
  });
  it('body text stays inside the picture too', () => {
    for (const svg of [...CARD_PAGES.map((p) => pageCardSvg(p, src)), ...CATEGORIES.filter((x) => src.answers.some((a) => a.cat === x)).map((c) => topicCardSvg(c, src)), ...PLACES.map((p) => placeCardSvg(p, src))]) {
      for (const t of texts(svg)) if (t.attrs.includes('Next')) expect(t.x + t.t.length * t.size * 0.47, t.t).toBeLessThan(1140);
    }
  });
  it('a topic page has its own card too, with its count of answers', () => {
    const pages = answerPages(src);
    for (const c of CATEGORIES.filter((x) => src.answers.some((a) => a.cat === x))) {
      const slug = topicSlug(c), n = src.answers.filter((a) => a.cat === c).length;
      expect(pages[`topics/${slug}.html`], c).toContain(`content="https://humearth.org/og/topics/${slug}.png"`);
      expect(topicCardSvg(c, src)).toContain(`>${n} reviewed answer`);
      expect(topicCardSvg(c, src)).toMatch(new RegExp(`humearth\\.org/topics/${slug} `));
      expect(topicCardSvg(c, src)).not.toContain('₂');
    }
  });
  it('today.html points at its card', () => {
    expect(readFileSync('today.html', 'utf8')).toContain('https://humearth.org/og/today.png');
  });
  it('the quiz card shows a real claim and its choices, not the verdict', () => {
    const a = src.answers.find((x) => x.slug === QUIZ_CARD_CLAIM)!;
    expect(src.today).toContain(a.slug); // it can come up in the quiz
    const { ogAlt } = pageCard('quiz', src);
    expect(ogAlt).toContain(a.heard!);
    expect(pageCardSvg('quiz', src)).not.toContain(a.result);
    expect(texts(pageCardSvg('quiz', src)).map((t) => t.t)).toEqual(expect.arrayContaining(['True', 'Partly true', 'False', 'Nobody knows']));
  });
  it('the claims card counts every checked claim once', () => {
    const svg = pageCardSvg('claims', src);
    expect((svg.match(/rx="3"/g) ?? []).length).toBe(checkedClaims(src).length);
    expect(svg).toContain(`${checkedClaims(src).length} claims about AI, checked.`);
  });
  it('the converter card shows what the converter itself says', () => {
    const svg = pageCardSvg('convert', src);
    for (const l of lines(toWh(START), src.ladder).filter((x) => ['home', 'ai', 'all'].includes(x.key))) expect(svg).toContain(`>${l.big}</text>`);
    expect(svg).toContain('a ceiling');
  });
});

describe('answer cards', () => {
  const words = (svg: string) => texts(svg).map((t) => t.t).join(' ').replace(/CO2/g, 'CO₂').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  it('shows every question and every result whole, inside the picture, in type big enough for a chat', () => {
    for (const a of src.answers) {
      const svg = answerCardSvg(a), said = words(svg);
      expect(said, a.slug).toContain(a.q);
      expect(said, a.slug).toContain(a.result);
      expect(svg, a.slug).not.toMatch(/₂|undefined|NaN/); // the card fonts have no subscript two: it drew as an empty box
      const ys = [...svg.matchAll(/<text x="72" y="(\d+)"/g)].map((m) => Number(m[1])).filter((y) => y !== 594);
      expect(Math.max(...ys), a.slug).toBeLessThanOrEqual(526);
      expect(answerLayout(a).r, a.slug).toBeGreaterThanOrEqual(38);
    }
  });
  it('stops the build rather than cut a result', () => {
    expect(() => answerCardSvg({ slug: 'x', q: 'How much?', result: 'far too many words '.repeat(40) })).toThrow(/shorten the result/);
  });
  it('shows the claim when the question isn’t the thing the verdict judges', () => {
    const a = src.answers.find((x) => x.slug === 'what-can-i-do')!;
    expect(needsClaim(a)).toBe(true);
    expect(words(answerCardSvg(a))).toContain(a.heard!);
    expect(needsClaim(src.answers.find((x) => x.slug === 'flight')!)).toBe(false);
  });
});

describe('what a chat or a search result shows', () => {
  it('says the verdict once and ends each result with one stop', () => {
    const a = { q: 'Is it?', stamp: 'NO' as const, heard: '“It is.”' };
    expect(resultLine({ ...a, result: 'No: an hour is about 27 questions' })).toBe('Hum’s verdict: NO. An hour is about 27 questions.');
    expect(resultLine({ ...a, result: 'No, for ordinary chatting' })).toBe('Hum’s verdict: NO, for ordinary chatting.');
    expect(resultLine({ ...a, result: 'Not on their own' })).toBe('Hum’s verdict: NO. Not on their own.');
    expect(resultLine({ q: 'How much?', result: 'Most places have no figure.' })).toBe('Most places have no figure.');
  });
  it('adds whole sentences until they no longer fit', () => {
    expect(fitSentences('One.', ['Two.', 'Three is far too long.', 'Four.'], 12)).toBe('One. Two.');
  });
  it('every page has its own title and a description that isn’t cut', () => {
    const seen = new Map<string, string>();
    for (const [file, html] of Object.entries(answerPages(src))) {
      const at = (re: RegExp) => re.exec(html)![1]!;
      for (const t of [at(/<title>([^<]*)</), at(/name="description" content="([^"]*)"/)]) { expect(seen.get(t), `${file}: ${t}`).toBeUndefined(); seen.set(t, file); }
      const description = at(/og:description" content="([^"]*)"/).replace(/&[^;]+;/g, "'");
      expect(description.length, `${file}: ${description}`).toBeLessThanOrEqual(160);
      expect(description, file).toMatch(/[.?!]$/);
      expect(description, file).not.toMatch(/\.\.|(?:YES|NO)[.:,] (?:Yes|No)\b/);
    }
    for (const f of ['index', '2030', 'daily', 'earth', 'how-we-know', 'live', 'question', 'today']) {
      const html = readFileSync(`${f}.html`, 'utf8');
      for (const m of html.matchAll(/description" content="([^"]*)"/g)) expect(m[1]!.length, `${f}: ${m[1]}`).toBeLessThanOrEqual(160);
    }
  });
});
