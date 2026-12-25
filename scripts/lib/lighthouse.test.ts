import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { groupOf, readGroup } from './lighthouse';

const pages = (JSON.parse(readFileSync('lighthouserc.json', 'utf8')) as { ci: { collect: { url: string[] } } }).ci.collect.url;

describe('sharing out the Lighthouse pages', () => {
  it('puts every page in exactly one group, with sizes at most one apart', () => {
    for (const n of [1, 2, 3, 4, 5, pages.length]) {
      const groups = Array.from({ length: n }, (_, k) => groupOf(pages, k + 1, n));
      expect(groups.flat().sort()).toEqual([...pages].sort());
      const sizes = groups.map((g) => g.length);
      expect(Math.max(...sizes) - Math.min(...sizes), `${n} groups`).toBeLessThanOrEqual(1);
    }
  });
  it('reads a group, and refuses one that does not exist', () => {
    expect(readGroup('2/4')).toEqual([2, 4]);
    for (const bad of [undefined, '', '0/4', '5/4', '2', 'a/b', '1/0']) expect(readGroup(bad)).toBeNull();
  });
  it('CI runs every group, and only deploys when they all pass', () => {
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
    const groups = /group: \[([^\]]+)\]/.exec(ci)![1]!.split(',').map((g) => readGroup(g.trim().replace(/'/g, ''))!);
    const n = groups[0]![1];
    expect(groups).toEqual(Array.from({ length: n }, (_, k) => [k + 1, n]));
    expect(ci).toMatch(/needs: \[test, lighthouse\]/);
  });
});
