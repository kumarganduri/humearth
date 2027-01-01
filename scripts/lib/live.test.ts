import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript on purpose: the deploy job installs nothing
import { CHECKS, liveErrors } from '../live-check.mjs';

const good = async (path: string): Promise<Response> => {
  if (path === '/n/5AM-07D') return new Response(null, { status: 302, headers: { location: 'https://humearth.org/n/5am07d' } });
  if (path === '/n/5am07d.svg') return new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } });
  if (path === '/mcp') return Response.json({ result: { tools: ['search', 'fetch', 'check_text', 'check_codes'].map((name) => ({ name })) } });
  if (path.startsWith('/2030')) return new Response('<meta property="og:title" content="My 2030: 435 million tonnes">');
  if (path === '/api/grid') return Response.json({ regions: [{}] });
  if (path === '/api/ask') return new Response(null, { status: 405 });
  if (path === '/sw.js') return new Response('', { headers: { 'content-type': 'text/javascript' } });
  if (path === '/share') return new Response(null, { status: 303, headers: { location: 'https://humearth.org/read#again' } });
  if (path === '/no-such-page-here') return new Response('', { status: 404 });
  return new Response('page', { headers: { 'content-security-policy': "default-src 'self'" } });
};

describe('the check on the live site after a deploy', () => {
  it('is quiet when everything answers, and names what doesn’t', async () => {
    expect(await liveErrors(good, { code: '5AM07D' })).toEqual([]);
    // What went out on 31 December 2026: the page is there, and the way to it for people who type isn't.
    const bad = await liveErrors((p: string) => (p === '/n/5AM-07D' ? Promise.resolve(new Response('', { status: 404 })) : good(p)), { code: '5AM07D' });
    expect(bad).toHaveLength(1); expect(bad[0]).toContain('/n/5AM-07D answered 404');
    expect(await liveErrors(() => Promise.reject(new Error('no answer')), { code: '5AM07D' })).toHaveLength(CHECKS.length);
  });
  it('has a check for every server file in git, so none can go missing quietly', () => {
    const files = execFileSync('git', ['ls-files', 'functions'], { encoding: 'utf8' }).split('\n').filter(Boolean);
    expect(CHECKS.map((c: { file?: string }) => c.file).filter(Boolean).sort()).toEqual(files.sort());
  });
});
