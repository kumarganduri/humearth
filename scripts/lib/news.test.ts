import { describe, expect, it } from 'vitest';
import type { AnswersSource } from '../../src/answers/types';
import { newsMarkdown, overdue, SEARCH_SHOWN, unsearched, unsearchedMarkdown } from './news';

const src = { answers: [
  { slug: 'old', q: 'Old?', cat: 'Near you', added: '2026-11-01' }, { slug: 'older', q: 'Older?', cat: 'Power sources', added: '2026-10-01' },
  { slug: 'looked', q: 'Looked?', cat: 'Near you', added: '2026-10-01', news: '2026-12-20' }, { slug: 'slow', q: 'Slow?', cat: 'Comparisons and myths', added: '2026-10-01' }, { slug: 'edge', q: 'Edge?', cat: 'Water', added: '2026-11-28' },
] } as unknown as AnswersSource;

describe('overdue for news', () => {
  it('lists fast-moving answers nobody has looked at in 30 days, longest first', () => {
    expect(overdue(src, '2026-12-28').map((a) => [a.slug, a.days])).toEqual([['older', 88], ['old', 57]]);
    expect(newsMarkdown(overdue(src, '2026-12-28'))).toContain('- `older`: Older? (88 days)');
    expect(newsMarkdown([])).toBe('');
  });
});

describe('what Hum says is not published', () => {
  const a = (slug: string, dontknow: string, more = {}) => ({ slug, q: `${slug}?`, cat: 'Water', added: '2026-10-01', answer: 'About 5%.', plain: 'A little.', dontknow: [dontknow], ...more });
  const s = { answers: [
    a('stale', 'Microsoft doesn’t publish the split.'), a('fresh', 'Nobody publishes this.', { searched: '2026-12-31' }), a('caveat', 'The figure is for 2024.'), a('words', 'Hum found no newer figure.', { searched: '2026-10-05' }),
  ], missing: { laws: {}, numbers: [{ id: 'card', what: 'How much?', status: 'open', searched: '2026-10-02' }, { id: 'out', what: 'Out?', status: 'released' }] } } as unknown as AnswersSource;
  it('lists what nobody has searched for in 90 days, longest first, and leaves out plain caveats', () => {
    expect(unsearched(s, '2027-01-04').map((x) => [x.id, x.days])).toEqual([['stale', 95], ['missing: card', 94], ['words', 91]]);
    expect(unsearchedMarkdown(unsearched(s, '2027-01-04'))).toContain('- `stale`: stale? (last searched 95 days ago)');
    expect(unsearchedMarkdown([])).toBe('');
  });
  it('asks for a few a week, never the whole pile', () => {
    const many = { answers: Array.from({ length: 30 }, (_, i) => a(`n${i}`, 'Nobody knows.')) } as unknown as AnswersSource, m = unsearchedMarkdown(unsearched(many, '2027-03-01'));
    expect(m).toContain(`(${SEARCH_SHOWN} of 30)`); expect(m.split('\n- ').length - 1).toBe(SEARCH_SHOWN);
  });
});
