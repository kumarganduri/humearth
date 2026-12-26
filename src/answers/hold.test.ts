import { describe, expect, it } from 'vitest';
import { holdHtml, holdShare, holdWords, homesIn, plural, SECONDS_PER_YEAR } from './hold';

const us = { label: 'a US home', wh: 10_500_000 }, gb = { label: 'a typical home in Great Britain', wh: 2_500_000 }, ALL = 485e12;

describe('press and hold', () => {
  it('is the yearly total spread over the year, in homes', () => {
    expect(homesIn(SECONDS_PER_YEAR, ALL, us)).toBeCloseTo(ALL / us.wh);
    expect(homesIn(1, ALL, us)).toBeCloseTo(1.465, 2);
    expect(homesIn(1, ALL, gb)).toBeCloseTo(6.15, 2);
  });
  it('says it in a sentence, for any length of hold', () => {
    expect(holdWords(3, ALL, us)).toBe('3 seconds. In that time the world’s data centres used as much electricity as 4.4 US homes use in a year.');
    expect(holdWords(1, ALL, gb)).toBe('1 second. In that time the world’s data centres used as much electricity as 6.2 typical homes in Great Britain use in a year.');
    expect(holdWords(0.1, ALL, us)).toBe('0.1 seconds. In that time the world’s data centres used about 15% of what a US home uses in a year.');
    expect(holdWords(1 / 1.4647, ALL, us)).toContain('as much electricity as a US home uses in a year');
  });
  it('never lets the total pass for AI’s', () => {
    expect(holdShare(2, ALL, us)).toContain('all data centres, not only AI');
    expect(holdHtml(us)).toContain('not only AI');
  });
  it('makes a plural of every home', () => expect([us, gb].map((h) => plural(h.label))).toEqual(['US homes', 'typical homes in Great Britain']));
});
