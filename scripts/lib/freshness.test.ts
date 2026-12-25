import { describe, expect, it } from 'vitest';
import { archiveAgeDays, collectQuotes, daysBetween, handDue, HAND_DAYS, isSavedCopy, decide, DOWN_WEEKS, refusesScript, summaryMarkdown, dropRunningHeaders, htmlText, issueBody, lacksArticle, looksBlocked, matchQuote, quotesInLabel, readState, type Result } from './freshness';

// Saved fragments of real pages Hum quotes (trimmed), so the matcher is tested against what sites actually serve.
const BLOGGER = `<html><head><script>var x = "Together with other work";</script></head><body><noscript><div class="post-body">The servers it touches each work on it for just a few thousandths of a second. Together with other work performed before your search even starts (such as building the search index) this amounts to 0.0003 kWh of energy per search, or 1 kJ.&nbsp; For comparison…</div></noscript></body></html>`;
const WIKI = `<p>2,500,000&nbsp;L (2,500&nbsp;m<sup>3</sup>; 660,000&nbsp;US&nbsp;gal), assuming a nominal depth of 2&nbsp;m.</p>`;
const EIA = `<td>U.S. utility-scale net electricity generation and resulting CO<sub>2</sub> emissions by fuel in 2023</td>`;
const HF = `<p>we can see a huge difference: between <strong>150 and 700 times</strong> more energy used by the same model with reasoning enabled compared to without:</p>`;
const MATHML = `<p>generating a single short video with WAN2.1–T2V–1.3B consumes nearly <math><mo>∼</mo><annotation encoding="application/x-tex">\\sim</annotation></math>90 Wh.</p>`;
const EPOCH = `<p>The average US household <sup>2</sup> uses 10,500 kilowatt-hours of electricity per year, or over 28,000 watt-hours per day.</p>`;

describe('matchQuote', () => {
  it('finds quotes through HTML noise: noscript articles, entities, sub/superscripts, MathML', () => {
    expect(matchQuote(htmlText(BLOGGER), 'Together with other work performed before your search even starts (such as building the search index) this amounts to 0.0003 kWh of energy per search, or 1 kJ.')).toBe('found');
    expect(matchQuote(htmlText(WIKI), '2,500,000 L (2,500 m3; 660,000 US gal), assuming a nominal depth of 2 m.')).toBe('found');
    expect(matchQuote(htmlText('<p>three new 1&times;1 CCCT generators</p>'), 'three new 1×1 CCCT generators')).toBe('found');
    expect(matchQuote(htmlText(EIA), 'U.S. utility-scale net electricity generation and resulting CO 2 emissions by fuel in 2023')).toBe('found');
    expect(matchQuote(htmlText(MATHML), 'generating a single short video with WAN2.1–T2V–1.3B consumes nearly ∼90 Wh')).toBe('found');
  });
  it('lets a quote end in a full stop the page doesn’t have, and skip words with an ellipsis', () => {
    expect(matchQuote(htmlText(HF), 'between 150 and 700 times more energy used by the same model with reasoning enabled compared to without.')).toBe('found');
    expect(matchQuote(htmlText(EPOCH), 'The average US household … uses 10,500 kilowatt-hours of electricity per year, or over 28,000 watt-hours per day.')).toBe('found');
    expect(matchQuote(htmlText(EPOCH), 'The average US household uses 10,500 kilowatt-hours of electricity per year')).toBe('changed'); // the footnote marker
  });
  it('says "changed" when a figure is still there but the wording moved, and "missing" when it is gone', () => {
    const page = 'Data centres accounted for roughly 1.5% of global electricity use in 2024, about 415 TWh.';
    expect(matchQuote(page, 'Data centres accounted for around 1.5% of the world’s electricity consumption in 2024, or 415 terawatt-hours (TWh).')).toBe('changed');
    expect(matchQuote(page, 'Data centres accounted for around 1.7% of the world’s electricity consumption in 2024, or 460 terawatt-hours (TWh).')).toBe('missing');
    expect(matchQuote('Our methodology page has moved.', 'the median Gemini Apps text prompt uses 0.24 watt-hours (Wh) of energy')).toBe('missing');
  });
});

describe('PDF text', () => {
  it('drops running headers that cross a sentence at a page break', () => {
    const pages = [1, 2, 3].map((n) => [`Ordinance No. 5033 Page ${n}`, n === 2 ? 'from the Data Center (as determined by a third-party acoustic' : 'Text.']);
    pages[2]!.splice(1, 0, 'engineer) from exceeding the ambient noise levels');
    const text = dropRunningHeaders(pages);
    expect(text).not.toContain('Ordinance No.');
    expect(matchQuote(text, '(as determined by a third-party acoustic engineer) from exceeding the ambient noise levels')).toBe('found');
  });
  it('drops a bare page number at the bottom of a page, but keeps numbers inside the text', () => {
    const pages = [['Opinion text.', '6'], ['Because the circumstances DOE identified do not warrant resort to section 202(c) as', '7'], ['correctly interpreted, we grant the petitions.', '8']];
    const text = dropRunningHeaders(pages);
    expect(matchQuote(text, 'do not warrant resort to section 202(c) as correctly interpreted, we grant the petitions.')).toBe('found');
    expect(dropRunningHeaders([['Table 4', '2,262'], ['754', 'MW'], ['x', 'y']])).toContain('2,262');
  });
  it('removes e-signature stamps', () => {
    expect(dropRunningHeaders([['acoustic DocuSign Envelope ID: A7E42978-D6B7-49C6-A7BD-F602DBAB151F engineer']])).not.toContain('DocuSign');
  });
});

describe('collectQuotes', () => {
  it('takes quotes from answer sources and from labels, skips dataset rows and search summaries, and dedupes', () => {
    const files = {
      answers: { sources: {
        a: { quote: 'a quote that is long enough', url: 'https://x.org/a', checked: 'page' },
        b: { quote: 'a quote that is long enough', url: 'https://x.org/a', checked: 'page' },
        row: { quote: 'France, 2025, 480.6 TWh data row', url: 'https://ember.org/', checked: 'dataset' },
      } },
      constants: { values: { v: { sources: [
        { label: 'IEA (2025): "Data centres accounted for around 1.5%" and "a second quoted phrase"', url: 'https://iea.org/r', checked: 'page' },
        { label: 'Something: "only from a search summary page"', url: 'https://y.org', checked: 'search-summary' },
      ] } } },
    };
    const q = collectQuotes(files);
    expect(q.map((x) => x.quote)).toEqual(['a quote that is long enough', 'Data centres accounted for around 1.5%', 'a second quoted phrase']);
    expect(quotesInLabel('Ember: “Emissions intensity dropped by 2.3% to 473 grams”')).toEqual(['Emissions intensity dropped by 2.3% to 473 grams']);
  });
  it('finds every real quote Hum relies on', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f, JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
    const q = collectQuotes(files);
    expect(q.length).toBeGreaterThan(150);
    expect(q.every((x) => x.url.startsWith('https://'))).toBe(true);
  });
});

describe('decide: what goes in the issue', () => {
  const base = { key: 'k', where: 'answers:sources.k', quote: 'q' };
  const r = (url: string, status: Result['status']): Result => ({ ...base, url, status });

  it('puts missing and changed quotes in the issue at once', () => {
    const d = decide([r('https://a', 'found'), r('https://b', 'missing'), r('https://c', 'changed')], { downWeeks: {} }, '2026-10-26');
    expect(d.problems.map((p) => p.status)).toEqual(['missing', 'changed']);
    expect(d.counts).toEqual({ found: 1, changed: 1, missing: 1, down: 0, saved: 0 });
  });
  it(`keeps a down page out of the issue until it has been down ${DOWN_WEEKS} weeks in a row`, () => {
    let state = { downWeeks: {} as Record<string, number> };
    for (let week = 1; week <= DOWN_WEEKS; week++) {
      const d = decide([r('https://cbre.com/x', 'down')], state, `2026-11-0${week}`);
      expect(d.problems.length).toBe(week >= DOWN_WEEKS ? 1 : 0);
      expect(d.downNotYet.length).toBe(week >= DOWN_WEEKS ? 0 : 1);
      state = d.state;
    }
    expect(decide([r('https://cbre.com/x', 'found')], state, '2026-11-30').state.downWeeks).toEqual({}); // back up: the count resets
    const again = decide([r('https://cbre.com/y', 'down')], { downWeeks: { 'https://cbre.com/y': 1 }, lastRun: '2026-12-07' }, '2026-12-07');
    expect(again.state.downWeeks['https://cbre.com/y']).toBe(1); // a re-run the same day isn't another week
  });
  it('keeps its state in the issue body, and reads it back', () => {
    const d = decide([r('https://cbre.com/x', 'down')], { downWeeks: { 'https://cbre.com/x': 1 } }, '2026-10-26');
    const body = issueBody(d, '2026-10-26');
    expect(readState(body).downWeeks).toEqual({ 'https://cbre.com/x': 2 });
    expect(readState('no state here')).toEqual({ downWeeks: {} });
    expect(issueBody(decide([r('https://a', 'found')], { downWeeks: {} }, '2026-10-26'), '2026-10-26')).toContain('found nothing that needs a person to look');
  });
});

describe('a site that refuses the script', () => {
  const q = (retrieved: string | undefined, note: string, url = 'https://eur-lex.europa.eu/x'): Result => ({ key: 'k', where: 'answers:sources.k', quote: 'a quote long enough', url, status: 'down', note, ...(retrieved ? { retrieved } : {}) });
  const today = '2026-12-28';

  it('tells being turned away from a page that is down or gone', () => {
    for (const note of ['HTTP 403', 'HTTP 403; the Internet Archive isn’t letting the check in', 'HTTP 401', 'HTTP 429', 'HTTP 202, bot check', 'the page that loaded wasn’t the article (a consent or bot page)']) expect(refusesScript(note), note).toBe(true);
    for (const note of ['HTTP 404', 'HTTP 410', 'HTTP 500', 'HTTP 503', 'timed out', 'fetch failed', '', 'HTTP 404; HTTP 403']) expect(refusesScript(note), note).toBe(false);
    expect(refusesScript()).toBe(false);
  });
  it(`a quote is due a re-read by hand after ${HAND_DAYS} days, or when its last read has no date`, () => {
    expect(daysBetween('2026-09-29', today)).toBe(90);
    expect(handDue('2026-09-29', today)).toBe(false); // 90 days: not yet
    expect(handDue('2026-09-28', today)).toBe(true); // 91 days
    expect(handDue('2026-12-25', today)).toBe(false);
    expect(handDue(undefined, today)).toBe(true);
    expect(handDue('not a date', today)).toBe(true);
  });
  it('stays out of the issue while its quote was read by hand recently, however many weeks it has refused', () => {
    const d = decide([q('2026-12-25', 'HTTP 403; the Internet Archive isn’t letting the check in')], { downWeeks: { 'https://eur-lex.europa.eu/x': 7 }, lastRun: '2026-12-21' }, today);
    expect(d.problems).toEqual([]);
    expect(d.downNotYet).toEqual([]);
    expect(d.refused).toHaveLength(1);
    expect(d.refused[0]!.note).toBe('last read by hand 2026-12-25; the site refuses the script (HTTP 403; the Internet Archive isn’t letting the check in)');
    expect(d.counts.down).toBe(1);
    expect(d.state.downWeeks['https://eur-lex.europa.eu/x']).toBe(8); // the weeks are still counted
    const body = issueBody(d, today);
    expect(body).toContain('found nothing that needs a person to look');
    expect(body).toContain(`1 down. Of those, 1 are on sites that refuse the script and were read by hand in the last ${HAND_DAYS} days, so they are not listed`);
    expect(summaryMarkdown(d, today)).toContain(`### The site refuses the script; read by hand in the last ${HAND_DAYS} days (1)`);
  });
  it('joins the issue once its quote was last read more than 90 days ago, in its first week too', () => {
    const d = decide([q('2026-09-01', 'HTTP 202, bot check'), q(undefined, 'HTTP 403', 'https://b.example/y')], { downWeeks: {} }, today);
    expect(d.refused).toEqual([]);
    expect(d.problems.map((p) => p.note)).toEqual([
      'last read by hand 2026-09-01, 118 days ago; the site refuses the script (HTTP 202, bot check)',
      'no date for its last read by hand; the site refuses the script (HTTP 403)',
    ]);
    const body = issueBody(d, today);
    expect(body).toContain('| Re-read by hand | `answers:sources.k` |');
    expect(body).toContain(`it then stays off this list for ${HAND_DAYS} days`);
  });
  it('a page that is down for another reason still waits three weeks, whenever it was last read', () => {
    const gone = q('2026-12-25', 'HTTP 404');
    expect(decide([gone], { downWeeks: {} }, today).downNotYet).toHaveLength(1);
    const d = decide([gone], { downWeeks: { [gone.url]: 2 }, lastRun: '2026-12-21' }, today);
    expect(d.problems).toHaveLength(1);
    expect(d.problems[0]!.refused).toBeUndefined();
    expect(issueBody(d, today)).toContain('| Page down or blocked |');
  });
  it('every quote in the source files carries the day it was last read', async () => {
    const { readFileSync, readdirSync } = await import('node:fs');
    const files = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f, JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
    const undated = collectQuotes(files).filter((x) => !/^\d{4}-\d\d-\d\d$/.test(x.retrieved ?? ''));
    expect(undated.map((x) => x.where)).toEqual([]);
  });
});

describe('looksBlocked', () => {
  it('treats errors and bot challenges as down, not as a missing quote', () => {
    expect(looksBlocked(403, '')).toBe(true);
    expect(looksBlocked(200, '<title>Just a moment...</title>')).toBe(true);
    expect(looksBlocked(200, `<p>${'A normal article about data centres. '.repeat(10)}</p>`)).toBe(false);
    expect(looksBlocked(202, '')).toBe(true); // EUR-Lex answers a script with 202 and an empty page
    expect(looksBlocked(200, '<html><body><script>challenge()</script></body></html>')).toBe(true);
  });
});

describe('pages that send cloud servers something else', () => {
  it('tells a placeholder page from an article whose quote is gone', () => {
    const quote = 'We estimate that less than 16% of the carbon credits issued to the investigated projects constitute real emission reductions';
    expect(lacksArticle('Your privacy, your choice. We use essential cookies to make sure the site can function. Accept all cookies', quote)).toBe(true);
    expect(lacksArticle('Carbon credits issued to investigated projects: the share of real emission reductions was estimated at 12%.', quote)).toBe(false);
  });
  it('knows a cited Internet Archive copy, which never changes, from a live page', () => {
    expect(isSavedCopy('https://web.archive.org/web/20251231092219/https://jlarc.virginia.gov/pdfs/reports/Rpt598.pdf')).toBe(true);
    expect(isSavedCopy('https://web.archive.org/web/20251231092219id_/https://x.org/a')).toBe(true);
    expect(isSavedCopy('https://web.archive.org/web/2025*/https://x.org/a')).toBe(false); // a list of captures, not one
    expect(isSavedCopy('https://x.org/?u=https://web.archive.org/web/20251231092219/')).toBe(false);
  });
  it('a saved copy is counted on its own: never a problem, never down, never found', () => {
    const url = 'https://web.archive.org/web/20251231092219/https://x.org/a';
    const d = decide([{ key: 'k', where: 'k', url, quote: 'a quote long enough', status: 'saved' }], { downWeeks: { [url]: 5 }, lastRun: '2026-12-07' }, '2026-12-14');
    expect(d.counts).toEqual({ found: 0, changed: 0, missing: 0, down: 0, saved: 1 });
    expect(d.problems).toEqual([]);
    expect(d.downNotYet).toEqual([]);
    expect(d.state.downWeeks).toEqual({});
  });
  it('dates archive copies', () => {
    expect(archiveAgeDays('20260918120000', '2026-10-25')).toBe(37);
  });
});
