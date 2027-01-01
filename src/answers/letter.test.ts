import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { amountText, lines, toWh } from './convert';
import { factsFor, homeAt, letter, letterBody, letterData, mailLink, MAX_FACTS, MAX_FIELD, MAX_MAIL, NO_NAME, paperHtml, placeId, questionsOf, SAMPLE, sizeOf, START_ABOUT, START_LETTER, tidy, TOPICS, WHO, type Choices, type To } from './letter';
import { answerPages, answersFile, sitemapXml } from './pages';
import { plannedBody, QUESTIONS, sizeUrl } from './planned';
import { matches, type LocalHome } from './pure';
import { sentencesOf } from './render';
import type { AnswersSource, Findable } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const data = letterData(src);
const html = letterBody(src);
const get = (slug: string) => src.answers.find((a) => a.slug === slug)!;
const text = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const TOS = Object.keys(TOPICS) as To[];
const gb: LocalHome = { langs: ['en-GB'], label: src.homes![0]!.label, kwh: src.homes![0]!.kwh, year: src.homes![0]!.year, by: 'Ofgem' };

/** Every set of ticks, for every reader, planned and running, bare and with every detail. */
const every: Choices[] = TOS.flatMap((to) => {
  const keys = TOPICS[to].map((t) => t.key);
  return Array.from({ length: 2 ** keys.length }, (_, n) => keys.filter((_, i) => n & (1 << i))).flatMap((about) => [false, true].flatMap((running): Choices[] => [
    { to, about, running },
    { to, about, running, place: 'Ennis, Ireland', project: 'Project Maple', size: { n: 1.2, u: 'GW' }, name: 'A. Reader' },
  ]));
});

describe('every letter', () => {
  it('reads as a letter: greeting, why, questions, thanks, name', () => {
    expect(every.length).toBe((2 ** 8 + 2 ** 4 + 2 ** 4) * 4);
    for (const c of every) {
      const l = letter(c, data), at = JSON.stringify(c);
      const parts = l.text.split('\n\n');
      expect(parts[0], at).toBe('Hello,');
      expect(parts[1], at).toMatch(/^I am writing /);
      expect(l.text, at).toMatch(/\?/);
      expect(parts.at(-2), at).toMatch(/I would be grateful for a reply in writing\. Thank you for your time\.$/);
      expect(parts.at(-1), at).toBe(`Kind regards,\n${c.name ?? NO_NAME}`);
      for (const q of questionsOf(c)) { expect(l.text, at).toContain(q); expect(q).toMatch(/\?$/); }
      expect(l.text + l.subject, at).not.toMatch(/undefined|null|NaN|Infinity|\[object|  |\n\n\n|\.\.|,,| \./);
      expect(l.subject.length, at).toBeLessThanOrEqual(110);
    }
  });
  it('asks one or two questions for each thing ticked, and one when nothing is', () => {
    for (const to of TOS) for (const t of TOPICS[to]) for (const running of [false, true]) {
      expect([1, 2], `${to}.${t.key}`).toContain(t.ask(running).length);
      expect(t.ask(running).join(' ')).not.toMatch(/\d/);
    }
    for (const to of TOS) expect(questionsOf({ to, about: [] })).toHaveLength(1);
  });
  it('has one or two facts, each an answer’s own words with its link, and never one answer twice', () => {
    for (const c of every) {
      const l = letter(c, data), links = l.text.match(/https:\/\/humearth\.org\/q\/[a-z0-9-]+/g) ?? [];
      expect(links.length, JSON.stringify(c)).toBeLessThanOrEqual(MAX_FACTS);
      expect(new Set(links).size).toBe(links.length);
      if (c.about.length) expect(links.length).toBeGreaterThan(0);
      for (const u of links) expect(get(u.split('/q/')[1]!), u).toBeTruthy();
    }
    const lower = (s: string) => s.toLowerCase();
    for (const [key, facts] of Object.entries(data.facts)) for (const f of facts) {
      const a = get(f.url.split('/q/')[1]!), said = f.text.slice(f.text.indexOf(': ') + 2);
      expect(lower([a.plain, ...a.dontknow].join(' ')), key).toContain(lower(said));
      expect(said.length, key).toBeGreaterThan(40);
      // What is left out is only the verdict: a few words, and no figure.
      if (lower(a.plain).endsWith(lower(said)) && said.length < a.plain.length) {
        const cut = a.plain.slice(0, a.plain.length - said.length).trim();
        expect(cut.split(' ').length, `${key}: ${cut}`).toBeLessThanOrEqual(8);
        expect(sentencesOf(cut), key).toHaveLength(1);
        expect(cut).not.toMatch(/\d/);
      }
    }
  });
  it('every number in it comes from the data or from the visitor’s own size', () => {
    const nums = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,$/, ''));
    for (const c of every) {
      const l = letter(c, data);
      const known = new Set(nums([...factsFor(c, data).map((f) => f.text), ...(c.size ? [amountText(c.size), sizeUrl(c.size), lines(toWh(c.size), data.rungs).find((x) => x.key === 'home')!.big] : [])].join(' ')));
      expect(nums(`${l.subject} ${l.text}`.replace(/^\d\. /gm, '').replace(/^1\d\. /gm, '')).filter((n) => !known.has(n)), JSON.stringify(c)).toEqual([]);
    }
  });
  it('asks, and never demands, accuses, threatens or speaks for others', () => {
    for (const c of every) {
      const l = letter(c, data);
      expect(`${l.subject} ${l.text}`).not.toMatch(/\b(must|I demand|demand that|demanding|insist|outrage\w*|unacceptable|shame\w*|scandal\w*|refuse\w*|fail(?:ed|ure|s)?|greed\w*|destroy\w*|legal action|lawyer|deadline|or else|object to|oppose\w*|stop this|we (?:want|need|ask|demand)|everyone here|on behalf|residents want)\b/i);
      expect(`${l.subject} ${l.text}`).not.toMatch(/!/);
    }
  });
  it('is written like the rest: curly quotes, CO₂, no long dashes', () => {
    for (const c of every) expect(letter(c, data).text).not.toMatch(/[A-Za-z]'[A-Za-z]|"|—|–|CO2/);
    expect(text(html)).not.toMatch(/[A-Za-z]'[A-Za-z]|"|—|CO2/);
    expect(html).not.toMatch(/\sstyle=|\son\w+=/);
  });
  it('stays short', () => {
    for (const to of TOS) expect(letter({ to, about: START_ABOUT[to] }, data).text.split(/\s+/).length).toBeLessThan(230);
    for (const c of every) expect(letter(c, data).text.length).toBeLessThan(2600);
  });
});

describe('the details', () => {
  it('says planned or already there, and names the project and the place once each', () => {
    const c: Choices = { to: 'council', about: ['water'], place: 'Springfield', project: 'Project Maple', size: { n: 300, u: 'MW' } };
    expect(letter(c, data).text).toContain('I am writing about Project Maple, the 300 MW data centre planned in Springfield. I would like to understand what it would mean');
    expect(letter({ ...c, running: true }, data).text).toContain('the 300 MW data centre in Springfield. I would like to understand what it means');
    expect(letter({ ...c, place: 'near Pune' }, data).subject).toMatch(/planned near Pune$/);
    expect(letter({ to: 'council', about: [] }, data).subject).toBe('Questions about the data centre planned near me');
    expect(letter({ ...c, to: 'power' }, data).text).toContain('the grid in Springfield. One example is Project Maple, the 300 MW data centre planned there.');
  });
  it('gives the size in the converter’s own sum, in the visitor’s own homes', () => {
    for (const h of [null, gb]) {
      const own = lines(toWh(SAMPLE.size!), src.ladder, h).find((l) => l.key === 'home')!;
      const t = letter(SAMPLE, data, h).text;
      expect(t).toContain(`about ${own.big} ${own.rest.replace(' for a year', '')}. Real use is usually lower.`);
      expect(t).toContain(sizeUrl(SAMPLE.size!));
    }
  });
  it('leaves a size out when it can’t be right, and says why', () => {
    const { rungs } = data;
    expect(sizeOf('', 'MW', rungs)).toEqual({ size: null, problem: '' });
    expect(sizeOf('1 GW', 'MW', rungs).size).toEqual({ n: 1, u: 'GW' });
    for (const bad of ['abc', '0', '999999999']) { const r = sizeOf(bad, 'GW', rungs); expect(r.size).toBeNull(); expect(r.problem).toBeTruthy(); }
  });
  it('an AI company gets no place, project or size', () => {
    const t = letter({ to: 'ai', about: ['use'], place: 'Ennis', project: 'Project Maple', size: { n: 300, u: 'MW' } }, data);
    expect(t.text + t.subject).not.toMatch(/Ennis|Maple|MW/);
  });
  it('tidies what is typed', () => {
    expect(tidy('  Ennis,\n Ireland. ')).toBe('Ennis, Ireland');
    expect(tidy('x'.repeat(500))).toHaveLength(MAX_FIELD);
    expect(paperHtml(letter({ ...START_LETTER, name: '<img src=x>' }, data))).toContain('&lt;img src=x&gt;');
  });
  it('knows the places with an answer of their own, and isn’t fooled by namesakes', () => {
    const is: [string, string][] = [['Ennis, Ireland', 'ireland'], ['Pune, India', 'india'], ['Slough, UK', 'uk'], ['Austin, TX', 'texas'], ['Ashburn, Virginia, USA', 'virginia'], ['Phoenix, Arizona', 'phoenix'],
      ['Oregon, Ohio', 'ohio'], ['Cape Town, South Africa', 'south-africa'], ['Kulai, Johor, Malaysia', 'johor'], ['Tijuana, Baja California', ''], ['Belfast, Northern Ireland', ''], ['Charleston, West Virginia', ''], ['Sydney, New South Wales', ''], ['Indiana', 'indiana'], ['Idaho', ''], ['Columbus, Ohio', 'ohio'], ['', '']];
    for (const [typed, id] of is) expect(placeId(typed), typed).toBe(id);
    expect(factsFor({ to: 'council', about: ['bills'], place: 'Ennis, Ireland' }, data)[0]!.url).toMatch(/ireland-bills$/);
    expect(factsFor({ to: 'council', about: ['electricity'], place: 'Pune, India' }, data)[0]!.url).toMatch(/india$/);
    for (const id of ['ireland', 'uk', 'india', 'virginia', 'texas', 'oregon', 'canada', 'australia', 'germany', 'spain', 'singapore', 'brazil']) expect(data.facts[`council.electricity@${id}`]![0]!.text, id).toMatch(/^(Share of .+ electricity used by data centres|What data centres use in India): /);
  });
  it('says who has published figures only as far as the answers do', () => {
    expect(letter({ to: 'ai', about: START_ABOUT.ai }, data).text).toContain('OpenAI and Google have published figures for a typical question, and Mistral AI for an answer from its assistant.');
    expect(get('one-question').answer).toMatch(/OpenAI published its own measurements.*the median question/);
    expect(get('one-question').answer).toMatch(/Google’s median for Gemini is/);
    expect(get('what-can-i-do').answer).toMatch(/Mistral AI has published one: .* for an answer from its assistant/);
  });
});

describe('the email link', () => {
  it('holds the whole letter when it fits, and only the subject when it doesn’t', () => {
    for (const c of every) {
      const l = letter(c, data), m = mailLink(l);
      expect(m.href.length).toBeLessThanOrEqual(MAX_MAIL);
      const q = new URL(m.href).searchParams;
      expect(q.get('subject')).toBe(l.subject);
      expect(q.get('body')).toBe(m.whole ? l.text.replace(/\n/g, '\r\n') : null);
    }
    for (const to of TOS) expect(mailLink(letter({ to, about: START_ABOUT[to] }, data)).whole, to).toBe(true);
    expect(mailLink({ subject: 'x', text: 'y'.repeat(3000) }).whole).toBe(false);
  });
});

describe('the page', () => {
  it('starts with two things ticked for each reader, and shows a whole sample with scripts off', () => {
    for (const to of TOS) { expect(START_ABOUT[to]).toHaveLength(2); for (const k of START_ABOUT[to]) expect(TOPICS[to].some((t) => t.key === k)).toBe(true); }
    expect(html).toContain(paperHtml(letter(SAMPLE, data)));
    expect(text(html)).toContain('the 300 MW data centre planned near me');
    for (const [, name, , find] of WHO) { expect(text(html)).toContain(name); expect(find).toMatch(/\.$/); }
    expect(html.match(/<fieldset/g)).toHaveLength(html.match(/<legend/g)!.length);
  });
  it('never gives an address of its own', () => { expect(text(html)).not.toMatch(/@|\b\d{5}\b/); });
  it('shares /planned’s questions', () => {
    const asked = (['council', 'power', 'ai'] as To[]).flatMap((to) => TOPICS[to].flatMap((t) => t.ask(false)));
    expect(asked.filter((q) => QUESTIONS.includes(q)).length).toBeGreaterThanOrEqual(4);
  });
  it('is generated, listed, linked and found by search', () => {
    const pages = answerPages(src);
    expect(pages['letter.html']).toContain('src="/src/letter.ts"');
    expect(sitemapXml(src)).toContain('<loc>https://humearth.org/letter</loc>');
    expect(pages['about.html']).toContain('href="/letter"');
    expect(plannedBody(src)).toContain('href="/letter"');
    expect(pages['q/what-can-i-do.html']).toContain('href="/letter"');
    expect(pages['q/flight.html']).not.toContain('href="/letter"');
    const f = answersFile(src, 'x', 'now');
    const all: Findable[] = [...f.answers, ...f.pages];
    for (const q of ['write a letter', 'write to my council', 'email my council']) expect(matches(q, all)[0]?.href, q).toBe('/letter');
  });
});

describe('whose homes the letter counts in', () => {
  const homes = [{ langs: ['en-GB'], label: 'gb', kwh: 1, year: '', by: '' }, { langs: ['en-IE'], label: 'ie', kwh: 1, year: '', by: '' }], gb = homes[0]!;
  it('the homes of the place typed, whatever the browser says', () => {
    expect(homeAt('Ennis, Ireland', homes, gb)?.label).toBe('ie'); expect(homeAt('Belfast, Northern Ireland', homes, null)?.label).toBe('gb'); expect(homeAt('Ashburn, Virginia', homes, gb)).toBeNull(); expect(homeAt('Gary, IN', homes, gb)).toBeNull();
    expect(homeAt('Upper Marling', homes, gb)).toBe(gb); expect(homeAt('', homes, null)).toBeNull();
  });
});
