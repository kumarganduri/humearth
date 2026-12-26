import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOIL_C, degrees, TAP_C, warm, warmHtml, warmRange, warmSentence } from './warm';
import type { Constants } from '../footprint/types';

const c = JSON.parse(readFileSync('public/data/constants.json', 'utf8')) as Constants;
const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as { calcs: Record<string, { expr: string; result: number }>; ladder: { key: string; wh: number }[] };
const boilWh = src.ladder.find((r) => r.key === 'kettle')!.wh;

describe('put the kettle on', () => {
  it('uses the same two temperatures as Hum’s sum for boiling a litre', () => {
    expect(src.calcs.kettle_wh!.expr).toContain(`(${BOIL_C}-${TAP_C})`);
    expect(boilWh).toBe(src.calcs.kettle_wh!.result);
  });
  it('nothing leaves it cold, the sum’s own electricity boils it, and it never passes boiling', () => {
    expect(warm(0, boilWh).celsius).toBe(TAP_C);
    expect(warm(boilWh, boilWh)).toEqual({ celsius: BOIL_C, litresBoiled: 1 });
    expect(warm(boilWh * 9, boilWh)).toEqual({ celsius: BOIL_C, litresBoiled: 9 });
  });
  it('a question barely shows, a video nearly boils it', () => {
    expect(degrees(warm(c.values.textPromptWh.mid, boilWh).celsius)).toBe('15.3 °C');
    expect(degrees(warm(c.values.videoClipWh.mid, boilWh).celsius)).toBe('92 °C');
    expect(warmSentence('question', c, boilWh)).toContain('from 15 °C to about <b class="derived">15.3 °C</b>');
  });
  it('gives the published range, in litres once it is past boiling', () => {
    expect(warmRange([0.24, 0.33, 2.9], boilWh)).toBe('Published figures: 15.2 to 17.5 °C');
    expect(warmRange([25.3, 90, 944], boilWh)).toBe('Published figures differ a lot: from 37 °C to enough to boil 9.6 litres');
  });
  it('says it is heat, not water used, and has no inline styles', () => {
    const h = warmHtml(c, boilWh);
    expect(h).toContain('not the water a data centre uses');
    expect(h).not.toMatch(/style=|NaN|undefined/);
    expect(h).toContain('about <span class="derived">300</span> typical questions, or about <span class="derived">1.1</span> short AI videos');
  });
});
