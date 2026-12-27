import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { missingBody, missingCites, missingLine, missingWith, tellUrl } from './missing';
import { validateAnswersSource } from './schema';
import type { AnswersSource, MissingNumber } from './types';

const real = () => JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const src = real(), all = src.missing!.numbers;
const broken = (change: (m: MissingNumber, s: AnswersSource) => void) => { const s = real(); change(s.missing!.numbers.find((m) => m.status === 'open')!, s); return validateAnswersSource(s).filter((e) => e.startsWith('missing')).join('\n'); };

describe('the missing numbers', () => {
  it('the real ledger passes, and has something to ask for and something that came out', () => {
    expect(validateAnswersSource(src)).toEqual([]);
    expect(missingWith(src, 'open').length).toBeGreaterThan(0);
    expect(missingWith(src, 'released').length).toBeGreaterThan(0);
  });
  it('the build stops on a figure without a quote, an office without a source, and a letter on a card already asked', () => {
    expect(broken((m) => { m.known = 'About 777 million litres.'; })).toContain('.known: 777 is not in any');
    expect(broken((m) => { m.cites = []; })).toContain('.cites: at least one source');
    expect(broken((m) => { m.ask!.law = 'none'; })).toContain('unknown law "none"');
    expect(broken((m) => { m.ask!.letter = 'Hello'; })).toContain('[Your name]');
    expect(broken((m) => { m.status = 'waiting'; m.date = '2027-01-04'; m.url = 'https://x.example/1'; m.due = '2027-02-01'; })).toContain('.ask: a request on an open card, and on no other');
    expect(broken((m) => { m.status = 'waiting'; delete m.ask; })).toContain('needs its public page (url) and its last day (due)');
  });
  it('the letters are polite, ask for records that exist, and accuse nobody', () => {
    for (const m of all) if (m.ask) {
      const t = `${m.ask.letter} ${m.ask.english ?? ''}`;
      expect(t.replace(/business secrets?/g, ''), m.id).not.toMatch(/\b(?:demand|insist|immediately|refuse|secret|hid(?:e|ing|den)|scandal|cover[- ]up)\b/i);
      expect(t.length, m.id).toBeLessThan(5000);
      expect(m.ask.letter, m.id).not.toMatch(/@|\bHum\b/); // nobody writes in Hum's name
    }
  });
  it('every card shows its office, its state and its sources, and only open ones offer a letter', () => {
    const html = missingBody(src);
    for (const m of all) { expect(html).toContain(`id="${m.id}"`); for (const c of m.cites) expect(html, c).toContain(src.sources[c]!.url.replace(/&/g, '&amp;')); }
    expect(html.match(/class="mi-ask"/g)).toHaveLength(missingWith(src, 'open').length);
    expect(html).toContain('Hum sends nothing.');
    expect(html).not.toMatch(/style=|[a-z]'[a-z]|—/);
  });
  it('its sources know where they are used, and answers link to their missing number', () => {
    for (const k of missingCites(src)) expect(src.sources[k], k).toBeDefined();
    const m = missingWith(src, 'open')[0]!;
    expect(missingLine(m.slug, src)).toContain('/missing#');
    expect(missingLine('netflix', src)).toBe('');
    expect(decodeURIComponent(tellUrl(m))).toContain('Please leave out names and addresses.');
  });
});
