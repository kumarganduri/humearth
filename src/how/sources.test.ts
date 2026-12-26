import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { collectQuotes, freshnessFile, type Result } from '../../scripts/lib/freshness';
import { describe as describeSource, quoteRows, sourcesBody, whyDown } from './sources';

const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f.replace('.source.json', ''), JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
const quotes = collectQuotes(files);
/** A week where one quote went missing, one page was down and the rest were found. */
const week = freshnessFile(quotes.map((q, i): Result => ({ ...q, status: i === 0 ? 'missing' : i === 1 ? 'down' : 'found', ...(i === 1 ? { note: 'HTTP 403' } : {}) })), '2026-12-14');

describe('/sources: the weekly source check', () => {
  it('joins every quote the check reads with its result', () => {
    const rows = quoteRows(files, week);
    expect(rows.length).toBe(quotes.length);
    expect(rows.filter((r) => r.status === 'found').length).toBe(quotes.length - 2);
    expect(rows[0]!.status).toBe('missing');
    expect(rows[1]).toMatchObject({ status: 'down', note: 'HTTP 403' });
  });
  it('a quote added since the check is never shown as found', () => {
    const older = { ...week, results: week.results.slice(1) };
    const rows = quoteRows(files, older);
    expect(rows.filter((r) => r.status === 'new').length).toBe(1);
  });
  it('says what each quote backs and when its quote was checked', () => {
    const a = describeSource('answers:sources.nber', files);
    expect(a.title).toMatch(/^NBER/);
    expect(a.used.some((u) => u.href === '/q/my-year')).toBe(true);
    expect(a.retrieved).toMatch(/^\d{4}-\d\d-\d\d$/);
    const c = describeSource('constants:values.textPromptWh.sources[0]#0', files);
    expect(c.used[0]).toEqual({ href: '/how-we-know#numbers', label: 'Electricity per text answer' });
    expect(describeSource('hubs:hubs[0].sources[0]#0', files).used[0]!.label).toMatch(/^Data-centre hub: /);
  });
  it('puts what needs another look first, and every status in words', () => {
    const html = sourcesBody(quoteRows(files, week), week);
    expect(html).toContain('This is what it found on 14 Dec 2026.');
    expect(html).toContain('Needs another look (1)');
    expect(html).toContain('Couldn’t be read this week (1)');
    expect(html.indexOf('Needs another look')).toBeLessThan(html.indexOf('Every page Hum quotes'));
    expect(html).toMatch(/<span class="fs fs-missing"><span aria-hidden="true">✕<\/span> Not found<\/span>/);
    expect(html).not.toMatch(/style=/);
  });
  it('separates a site that refused the check from a page that was down, and says when each quote was last read by hand', () => {
    // Three quotes down: two refused (one read long ago, one recently), one gone.
    const dated = quotes.map((q, i) => ({ ...q, retrieved: i === 0 ? '2026-08-01' : i === 1 ? '2026-12-10' : q.retrieved }));
    const w = freshnessFile(dated.map((q, i): Result => ({ ...q, status: i < 3 ? 'down' : 'found', ...(i < 2 ? { note: 'HTTP 403' } : i === 2 ? { note: 'HTTP 404' } : {}) })), '2026-12-14');
    const rows = quoteRows(files, w).map((r, i) => (i < 2 ? { ...r, retrieved: dated[i]!.retrieved } : r));
    const html = sourcesBody(rows, w);
    expect(html).toContain('Couldn’t be read this week (3)');
    expect(html).toContain('<b>The site refused the check</b> (2 of the 3)');
    expect(html).toContain('once it was last read more than 90 days ago. 1 is due this week.');
    expect(html).toContain('<b>The page was down, gone or too slow</b> (1)');
    expect(html).toContain('The site refused the automated check (HTTP 403). Last read on the page itself on 1 Aug 2026.');
    expect(html).toContain('Last read on the page itself on 10 Dec 2026.');
    const none = sourcesBody(quoteRows(files, week), week); // one refused quote, read within 90 days
    expect(none).toMatch(/\(1 of the 1\)[^<]*(None is due this week\.|1 is due this week\.)/);
  });
  it('says in plain words why a page couldn’t be read', () => {
    expect(whyDown('HTTP 403')).toBe('The site refused the automated check (HTTP 403).');
    expect(whyDown('HTTP 403; the Internet Archive isn’t letting the check in')).toBe('The site refused the automated check (HTTP 403), and the Internet Archive isn’t letting the check in this week.');
    expect(whyDown('HTTP 202, bot check')).toMatch(/^The site showed the check a cookie or bot page/);
    expect(whyDown('HTTP 404')).toBe('The page wasn’t there (HTTP 404).');
    expect(whyDown('HTTP 500')).toBe('The site had an error (HTTP 500).');
    expect(whyDown('timed out')).toBe('The page took too long to load.');
    expect(whyDown()).toBe('The page didn’t load.');
  });
  it('labels an Internet Archive copy as saved, with the date it was last checked', () => {
    const saved = freshnessFile(quotes.map((q): Result => ({ ...q, status: q.url.startsWith('https://web.archive.org/') ? 'saved' : 'found' })), '2026-12-14');
    const rows = quoteRows(files, saved);
    expect(rows.filter((r) => r.status === 'saved').length).toBe(saved.counts.saved);
    expect(saved.counts.saved).toBeGreaterThan(0);
    const html = sourcesBody(rows, saved);
    expect(html).toContain('Needs another look (0)');
    expect(html).toMatch(/fs-saved"><span aria-hidden="true">=<\/span> Saved copy<\/span><p><a href="https:\/\/web\.archive\.org[^]*?added or re-checked \d+ \w+ \d{4}/);
  });
  it('before the first weekly result, lists the pages without claiming any status', () => {
    const html = sourcesBody(quoteRows(files, null), null);
    expect(html).toContain('The first weekly result will appear here after the next check.');
    expect(html).not.toContain('class="fs ');
  });
});
