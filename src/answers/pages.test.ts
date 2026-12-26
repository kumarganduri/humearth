import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASK_MAX } from '../ask/clean';
import { homeBody } from './pages';

const home = homeBody(JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')));

describe('the front door’s search', () => {
  it('takes no more text than a question Hum would keep', () => {
    expect(home.match(/<input id="q"[^>]*>/)![0]).toContain(`maxlength="${ASK_MAX}"`);
  });
  it('asks people to leave personal details out, rather than promising there are none', () => {
    expect(home).toContain('Nothing else about you or your device is kept. Please leave out names and other personal details.');
    expect(home).not.toContain('Not your name');
  });
});
