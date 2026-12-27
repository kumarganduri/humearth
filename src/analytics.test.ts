import { afterEach, describe, expect, it, vi } from 'vitest';
import { beaconConfig, carriesText, shouldCount, startAnalytics } from './analytics';

describe('visitor counting', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('loads nothing beside a story sent by the Hum button', () => {
    expect(carriesText('#t=A%20story')).toBe(true);
    for (const h of ['', '#q=water', '#n=2.5&u=GW']) expect(carriesText(h), h).toBe(false);
    const append = vi.fn(), doc = { querySelector: () => null, createElement: () => ({ dataset: {} }), head: { append } } as unknown as Document;
    vi.stubGlobal('location', { hash: '#t=A%20story' });
    startAnalytics(doc, 'humearth.org', 'abc');
    expect(append).not.toHaveBeenCalled();
    vi.stubGlobal('location', { hash: '' });
    startAnalytics(doc, 'humearth.org', 'abc');
    expect(append).toHaveBeenCalledTimes(1);
  });
  it('only the real site counts, and only once a token is set', () => {
    expect(shouldCount('humearth.org', 'abc')).toBe(true);
    expect(shouldCount('www.humearth.org', 'abc')).toBe(true);
    for (const h of ['localhost', '127.0.0.1', 'hum-v2.humearth.pages.dev', 'humearth.pages.dev', 'evilhumearth.org']) expect(shouldCount(h, 'abc')).toBe(false);
    expect(shouldCount('humearth.org', '')).toBe(false);
    expect(shouldCount('humearth.org', 'abc', true)).toBe(false); // an automated browser (a test agent) isn't a visitor
  });
  it('an address that changes within a page (a search after the #) isn’t another visit', () => {
    expect(JSON.parse(beaconConfig('abc'))).toEqual({ token: 'abc', spa: false });
  });
});
