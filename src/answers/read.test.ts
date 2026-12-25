import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXAMPLE, markedHtml, notesText, PLACES, read, readBody, readData, READ_MAX, readingHtml, RULES, summary, unitOf, WORDS } from './read';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const d = readData(src);
const notes = (t: string) => read(t, d).paragraphs.flatMap((p) => p.notes);
const claims = (t: string) => notes(t).filter((n) => n.kind === 'claim').map((n) => n.slug);
/** Claims too short or too loose to tell from ordinary sentences: left out on purpose. */
const TOO_LOOSE = ['smaller-models', 'what-can-i-do'];

describe('reading a story: claims', () => {
  it('knows every claim as people say it', () => {
    for (const a of src.answers.filter((x) => x.heard && !TOO_LOOSE.includes(x.slug))) expect(claims(a.heard!.replace(/[“”]/g, '')), a.slug).toContain(a.slug);
  });
  it('knows them in a reporter’s words too', () => {
    const said: [string, string][] = [
      ['A single ChatGPT query consumes nearly ten times the electricity of a Google search, analysts say.', 'google-search'],
      ['Researchers found the chatbot effectively “drinks” a 500ml bottle of water for each email.', 'bottle-of-water'],
      ['Residents blame the server farms for soaring power bills, and say AI is to blame.', 'bills'],
      ['Microsoft’s emissions have risen 29% since 2020 as it builds AI data centers.', 'big-tech-emissions'],
      ['The coal plant was due to close, but data center demand has kept it open.', 'coal-kept-open'],
      ['The data center will use up to five million gallons of water a day.', 'drinking-water'],
      ['Data centres now consume about 2 per cent of the world’s electricity.', 'world-share'],
      ['AI already uses as much electricity as the Netherlands.', 'ai-total'],
      ['The data centre is vast. It will create thousands of jobs.', 'jobs'], // “data centre” is a sentence earlier
    ];
    for (const [t, slug] of said) expect(claims(t), t).toContain(slug);
  });
  it('remembers what the story is about, paragraphs later', () => {
    const t = 'A company plans a 300 MW data center outside Millbrook.\n\nOpponents fear their electricity bills will rise. The site would use 1.2 million gallons of water a day.\n\nThe developer says it will run on 100% renewable energy and bring 150 permanent jobs.\n\nThe basketball team won on Friday. Volunteers baked cookies.';
    const r = read(t, d);
    expect(r.paragraphs.map((p) => p.notes.filter((n) => n.kind === 'claim').map((n) => n.slug))).toEqual([[], ['bills', 'drinking-water'], ['renewable-claims', 'jobs'], []]);
  });
  it('says nothing about sentences it has no business with', () => {
    for (const t of [
      'The council approved its budget on Tuesday. Jobs in retail fell by 200, and the mayor thanked staff.',
      'OpenAI released a new model that makes images faster and answers questions in more languages.',
      'Microsoft said revenue rose 12% to a record, helped by its cloud business.',
      'A power outage closed the school for a day after a storm brought down a line.',
      'Please send your photos of the garden, and thank you to everyone who came.',
      'Congress passed the Infrastructure and Jobs Act as data centers spread.',
      'The museum uses AI to sort its pictures.', 'Preheat the oven to 200C and bake for 30 minutes.',
    ]) expect(notes(t), t).toEqual([]);
  });
  it('gives each claim one note in the whole story, and a sentence two at most', () => {
    const twice = 'Data centres push up electricity bills.\nAnd again: data centres push up electricity bills.';
    expect(claims(twice)).toEqual(['bills']);
    expect(claims(EXAMPLE).length).toBe(new Set(claims(EXAMPLE)).size);
  });
  it('every rule, place and word points at something Hum has', () => {
    for (const [slug] of [...RULES, ...PLACES]) expect(src.answers.some((a) => a.slug === slug), slug).toBe(true);
    for (const [id] of WORDS) expect(src.glossary!.some((g) => g.id === id), id).toBe(true);
  });
});

describe('reading a story: sizes and slips', () => {
  it('reads units however they are written', () => {
    const u: Record<string, string> = { MW: 'MW', megawatts: 'MW', Gigawatt: 'GW', 'gigawatt-hours': 'GWh', 'kilowatt hours': 'kWh', kWh: 'kWh', 'watt-hours': 'Wh', 'terawatt-hour': 'TWh' };
    for (const [w, unit] of Object.entries(u)) expect(unitOf(w), w).toBe(unit);
    for (const w of ['mw', 'miles', 'terawatt', 'watts']) expect(unitOf(w), w).toBeNull();
  });
  it('puts a size in homes or phone charges, with the converter’s own sums', () => {
    expect(notes('The site would draw 1 GW.')[0]!.text).toBe('At that rate all year, about 830,000 US homes for a year, or 1.8% of what all the world’s data centres use in a year. A real site runs below its full size.');
    expect(notes('It used 190 Wh of power.')[0]!.text).toBe('About 10 phone charges.');
    expect(notes('Demand fell to 96,205 MW.')[0]!.text).not.toContain('real site'); // a whole grid, not one site
    expect(notes('They bought 3 million kWh.')[0]!.quote).toBe('3 million kWh');
  });
  it('catches a rate given a second time, and leaves honest rates alone', () => {
    for (const t of ['It draws 50 megawatts per hour.', 'It draws 50 MW/h at peak.', 'It uses 50 MW an hour.']) { const n = notes(t); expect(n.map((x) => x.kind), t).toEqual(['slip']); expect(n[0]!.text).toContain('MWh'); }
    for (const t of ['It draws 50 MW.', 'It uses 50 MWh per hour.', 'The state adds 50 MW a year of solar.']) expect(notes(t).map((x) => x.kind), t).not.toContain('slip');
  });
});

describe('reading a story: on the page', () => {
  it('keeps every letter of the story, and escapes it', () => {
    const plain = (h: string) => h.replace(/<a class="rd-n"[^>]*>\d+<\/a>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const nasty = 'A 1.2 GW data centre <img src=x onerror=alert(1)> will create jobs & "push up" electricity bills with 50 megawatts per hour.';
    for (const t of [EXAMPLE, nasty]) for (const p of read(t, d).paragraphs) { const h = markedHtml(p.text, p.notes); expect(plain(h)).toBe(p.text); expect(h).not.toContain('<img'); expect((h.match(/<(span|mark)/g) ?? []).length).toBe((h.match(/<\/(span|mark)>/g) ?? []).length); }
  });
  it('numbers the notes in reading order, and says what it is and isn’t', () => {
    const r = read(EXAMPLE, d), html = readingHtml(r, d);
    expect(r.paragraphs.flatMap((p) => p.notes).map((n) => n.n)).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
    expect(summary(r)).toBe('10 notes: 5 claims Hum has looked into, 1 unit that looks wrong, 1 size and 3 words.');
    expect(html).toContain('Hum has checked a claim like this');
    expect(html).toContain('it doesn’t judge the article');
    expect(html).not.toMatch(/this (article|sentence|claim) is (wrong|false)/i);
    expect(html).not.toMatch(/\sstyle=|undefined/);
    expect(notesText(r, d)).toContain('https://humearth.org/q/bottle-of-water');
  });
  it('has something honest to say when it has nothing', () => {
    expect(summary(read('AI is changing how museums sort pictures.', d))).toBe('Hum has no notes on this one.');
    expect(summary(read('Bake the bread for thirty minutes.', d))).toBe('This doesn’t seem to be about AI or data centres.');
  });
  it('reads a very long paste quickly, and stops at its limit', () => {
    const t0 = performance.now(), r = read(`${EXAMPLE}\n`.repeat(200), d);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(r.paragraphs.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(READ_MAX);
  });
  it('promises privacy, and the page has no form or address to leak through', () => {
    const html = readBody(src);
    expect(html).toContain('The text stays in your browser.');
    expect(html).not.toMatch(/<form|action=/);
    const code = readFileSync('src/read.ts', 'utf8');
    expect(code).not.toMatch(/fetch\(|sendBeacon|localStorage|sessionStorage|XMLHttpRequest|history\.|location\.(hash|href|search)\s*=/);
  });
});
