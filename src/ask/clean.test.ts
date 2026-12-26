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
  it('takes out addresses and phone numbers written other ways', () => {
    expect(cleanAsk('mail jo@localhost about water')).toBe('mail about water');
    expect(cleanAsk('see foo.xyz/abc please')).toBe('see please');
    expect(cleanAsk('see mail.example.co.uk/jo?id=9 please')).toBe('see please');
    expect(cleanAsk('see (https://example.com/x), please')).toBe('see ( please');
    expect(cleanAsk('call 555/010/2345 now')).toBe('call now');
    expect(cleanAsk('call (555) 010-2345 now')).toBe('call now');
    expect(cleanAsk('call ٠٥٥٥ ٠١٠ ٢٣٤٥ now')).toBe('call now');
    expect(cleanAsk('call ۰۵۵۵۰۱۰۲۳۴۵ now')).toBe('call now');
  });
  it('takes out long numbers joined by commas or underscores, but not ordinary big numbers', () => {
    expect(cleanAsk('card 4111,1111,1111,1111 please')).toBe('card please');
    expect(cleanAsk('id 555_010_2345 please')).toBe('id please');
    for (const q of ['is it 1,000,000,000 kWh', 'about 1,00,00,000 rupees', 'from 12,500 to 100,000 homes']) expect(cleanAsk(q)).toBe(q);
  });
  it('keeps a sentence whose full stop has no space after it', () => {
    expect(cleanAsk('AI uses energy.In 2030 how much')).toBe('AI uses energy.In 2030 how much');
    expect(cleanAsk('see shop.in please')).toBe('see please');
  });
  it('leaves ordinary questions alone', () => {
    for (const q of [
      'Is 1.5% right?',
      'AI/ML energy use',
      'does it run 24/7',
      'how much is 2026/27',
      'how much in 2025/2026?',
      'growth 2024-2030',
      'كم يستهلك في ٢٠٢٤-٢٠٣٠',
      'Three Mile Island',
      '100,000 homes',
      '0.34Wh/query or 1.5GW/year?',
      'U.S./China, e.g./i.e. big users',
      'St.Louis/Missouri power',
      '500 MW @ 24/7/365',
    ]) expect(cleanAsk(q)).toBe(q);
  });
  it('is quick on text made to be slow, however long', () => {
    const t0 = performance.now();
    for (const unit of ['@', 'a@', '@.', 'a.', 'a-', '1(', '1 ', '/', 'www.', 'a.com', 'http://', '\ufdfa'])
      for (const end of ['', ' ', 'x']) expect(cleanAsk(unit.repeat(20_000) + end).length).toBeLessThanOrEqual(ASK_MAX);
    expect(performance.now() - t0).toBeLessThan(500);
  });
  it('a word cut in half by the limit is dropped, so half an address can’t slip through', () => {
    const urls = 'https://example.com/aaaaaaaaaaaaaaaaaaa '.repeat(7); // 280 characters that are all taken out
    expect(cleanAsk(`why ${urls}jo.bloggs.of.london@example.com`)).toBe('why');
  });
});
