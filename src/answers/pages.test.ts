import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kindOf, WORDS_MAX } from './onebox';
import { cleanAsk, ASK_MAX } from '../ask/clean';
import { homeBody } from './pages';

const home = homeBody(JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')));

describe('the front door’s search', () => {
  it('may hold a whole story, but only ever shows and sends a question Hum would keep', () => {
    expect(home).toContain('<textarea id="q"');
    for (const t of ['why '.repeat(50), 'x'.repeat(WORDS_MAX)]) { expect(kindOf(t)).toBe('words'); expect(cleanAsk(t).length).toBeLessThanOrEqual(ASK_MAX); }
    const front = readFileSync('src/front.ts', 'utf8');
    expect(front).toMatch(/text = cleanAsk\(v\)/); // the words shown in the quote are the cleaned ones, and those are what is sent
    expect(front).toMatch(/if \(more\(v\)\) \{ keepLink\(''\); ask\.hide\(\);/); // a pasted story is never offered to be sent
  });
  it('asks people to leave personal details out, rather than promising there are none', () => {
    expect(home).toContain('Nothing else about you or your device is kept. Please leave out names and other personal details.');
    expect(home).not.toContain('Not your name');
  });
});
