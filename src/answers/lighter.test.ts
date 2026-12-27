import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHAT, CHAT_TEXT, CODE, CODE_TEXT, lighterBody, WHY } from './lighter';
import { numbersIn } from './schema';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const all = [WHY, ...CHAT, ...CODE];

describe('/lighter', () => {
  it('every number in a tip is in one of its quotes or sums', () => {
    for (const t of all) {
      const known = new Set([...t.cites.flatMap((k) => numbersIn(`${src.sources[k]!.quote} ${src.sources[k]!.publisher}`)), ...(t.calcs ?? []).flatMap((k) => [...numbersIn(src.calcs[k]!.text), src.calcs[k]!.result])]);
      for (const n of numbersIn(`${t.h} ${t.p}`)) expect(known.has(n), `${t.h}: ${n}`).toBe(true);
    }
  });
  it('every tip names a source, and all of them are shown with the day they were read', () => {
    const html = lighterBody(src);
    for (const t of all) { expect(t.cites.length, t.h).toBeGreaterThan(0); for (const k of t.cites) expect(html, k).toContain(src.sources[k]!.url.replace(/&/g, '&amp;')); }
    expect(html.match(/quote checked \d+ \w+ 20\d\d/g)!.length).toBeGreaterThanOrEqual(all.length);
  });
  it('says how small chatting is, how big agents are, and what nobody has measured', () => {
    const html = lighterBody(src);
    expect(html).toContain('makes about 0.2 kg of CO₂');
    expect(html).toContain('makes about 520 kg of CO₂');
    expect(html).toContain('Nobody has measured what these habits save in the big apps');
  });
  it('the text to paste is short, plain and holds no figures', () => {
    expect(CHAT_TEXT.length).toBeLessThan(1_500); // ChatGPT's limit for free accounts
    for (const t of [CHAT_TEXT, CODE_TEXT]) expect(t).not.toMatch(/\d|“|—/);
  });
  it('is written like the rest: curly quotes, no inline styles', () => {
    expect(all.map((t) => t.h + t.p).join(' ')).not.toMatch(/[a-z]'[a-z]|"|—|CO2/);
    expect(lighterBody(src)).not.toMatch(/style=/);
  });
});
