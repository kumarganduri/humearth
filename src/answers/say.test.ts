import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAY_WAIT, sayer } from './say';

describe('sayer: a screen reader hears where the visitor stopped, not every step', () => {
  const heard: string[] = [];
  beforeEach(() => {
    heard.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal('document', { getElementById: (id: string) => (id === 'line' ? { set textContent(t: string) { heard.push(t); } } : null) });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('says the last of a run of texts, once', () => {
    const say = sayer('line');
    for (const t of ['2', '25', '250']) { say(t); vi.advanceTimersByTime(200); }
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(SAY_WAIT);
    expect(heard).toEqual(['250']);
  });
  it('does nothing on a page without the line', () => {
    sayer('elsewhere')('x');
    expect(() => vi.runAllTimers()).not.toThrow();
  });
});
