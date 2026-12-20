import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { collectQuotes, freshnessFile, type Result } from '../../scripts/lib/freshness';
import { describe as describeSource, quoteRows, sourcesBody } from './sources';

const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f.replace('.source.json', ''), JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
const quotes = collectQuotes(files);
/** A week where one quote went missing, one page was down and the rest were found. */
const week = freshnessFile(quotes.map((q, i): Result => ({ ...q, status: i === 0 ? 'missing' : i === 1 ? 'down' : 'found', ...(i === 1 ? { note: 'HTTP 403' } : {}) })), '2026-12-14');

describe('/sources: every source, checked every week', () => {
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
    expect(c.used[0]).toEqual({ href: '/how-we-know.html#numbers', label: 'Electricity per text answer' });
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
  it('before the first weekly result, lists the pages without claiming any status', () => {
    const html = sourcesBody(quoteRows(files, null), null);
    expect(html).toContain('The first weekly result will appear here after the next check.');
    expect(html).not.toContain('class="fs ');
  });
});
