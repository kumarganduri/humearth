import { describe, expect, it } from 'vitest';
import { ASK_MAX, cleanAsk } from './clean';

describe('a question search couldn’t answer, made safe to keep', () => {
  it('keeps an ordinary question as typed', () => {
    expect(cleanAsk('  does   AI use more water in Arizona  ')).toBe('does AI use more water in Arizona');
    expect(cleanAsk('how much is 1000 prompts in 2030?')).toBe('how much is 1000 prompts in 2030?');
  });
  it('drops anything that could identify someone', () => {
    expect(cleanAsk('mail me at jo.bloggs@example.com about Ireland')).toBe('mail me at about Ireland');
    expect(cleanAsk('see https://example.com/x?id=9 and www.foo.org please')).toBe('see and please');
    expect(cleanAsk('is example.com right')).toBe('is right');
    expect(cleanAsk('ping @jo_b on X')).toBe('ping on X');
    expect(cleanAsk('call +1 (555) 010-2345 now')).toBe('call now');
    expect(cleanAsk('card 4111 1111 1111 1111')).toBe('card');
  });
  it('is short, and empty when nothing is left', () => {
    const long = cleanAsk('water '.repeat(60));
    expect(long.length).toBeLessThanOrEqual(ASK_MAX);
    expect(long.endsWith('water')).toBe(true);
    expect(cleanAsk('a@b.co')).toBe('');
    expect(cleanAsk('hi')).toBe('');
    expect(cleanAsk(42)).toBe('');
    expect(cleanAsk('bad\u0000‮text')).toBe('bad text');
  });
});
