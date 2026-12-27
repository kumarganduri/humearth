import { describe, expect, it } from 'vitest';
import { nearest } from './nearest';

const quote = 'We will match all of our electricity with carbon-free energy by 2030, every hour of every day.';
const page = `Home About Contact. Our approach has many parts. ${'Filler words about nothing in particular. '.repeat(40)}We aim to match our electricity with carbon-free energy by 2035, over the year. Read more in our report. ${'More filler here. '.repeat(40)}`;

describe('what the page says now', () => {
  it('finds the reworded promise, and only that', () => { expect(nearest(page, quote)).toBe('We aim to match our electricity with carbon-free energy by 2035, over the year.'); });
  it('says nothing when nothing is close', () => {
    expect(nearest('A recipe for soup with carrots and salt. '.repeat(30), quote)).toBeNull();
    expect(nearest('', quote)).toBeNull();
    expect(nearest(page, 'the of and')).toBeNull();
  });
  it('stays short enough to quote', () => { expect(nearest(`${quote.replace(/[.,]/g, '')} `.repeat(30), quote.repeat(6))!.split(' ').length).toBeLessThanOrEqual(60); });
});
