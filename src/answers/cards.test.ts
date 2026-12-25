import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARD_PAGES, pageCard, pageCardSvg, QUIZ_CARD_CLAIM, topicCardSvg } from './cards';
import { lines, START, toWh } from './convert';
import { checkedClaims } from './extra';
import { answerPages } from './pages';
import { topicSlug } from './render';
import { CATEGORIES, type AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const texts = (svg: string) => [...svg.matchAll(/<text x="([\d.]+)"([^>]*)>([^<]*)<\/text>/g)].map((m) => ({ x: Number(m[1]), attrs: m[2]!, size: Number(/font-size="(\d+)"/.exec(m[2]!)![1]), t: m[3]! }));

describe('cards for the generated pages', () => {
  it('each page points at its own card, with words for people who can’t see it', () => {
    const pages = answerPages(src);
    for (const p of CARD_PAGES.filter((x) => !['open-data', 'today', 'guess'].includes(x))) { // written by build-data; a page of its own
      expect(pages[`${p}.html`], p).toContain(`content="https://humearth.org/og/${p}.png"`);
      expect(pages[`${p}.html`], p).not.toContain('/og/home.png');
    }
    const alts = CARD_PAGES.map((p) => pageCard(p, src).ogAlt);
    expect(new Set(alts).size).toBe(alts.length);
    for (const a of alts) expect(a).not.toMatch(/undefined|NaN/);
  });
  it('is a 1200x630 SVG with escaped text that stays inside the picture', () => {
    for (const p of CARD_PAGES) {
      const svg = pageCardSvg(p, src);
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"')).toBe(true);
      expect(svg).not.toMatch(/&(?!amp;|lt;|gt;|quot;|#39;)|undefined|NaN/);
      expect(svg).not.toContain('₂'); // not in the card fonts
      for (const t of texts(svg)) if (t.attrs.includes('Mono')) expect(t.x + t.t.length * t.size * 0.63, `${p}: ${t.t}`).toBeLessThan(1140);
      for (const m of svg.matchAll(/<rect x="([\d.]+)"[^>]*? width="([\d.]+)"/g)) expect(Number(m[1]) + Number(m[2]), p).toBeLessThanOrEqual(1140);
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
