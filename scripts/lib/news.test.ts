import { describe, expect, it } from 'vitest';
import type { AnswersSource } from '../../src/answers/types';
import { newsMarkdown, overdue } from './news';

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
