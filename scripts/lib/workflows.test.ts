import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = '.github/workflows';

describe('the workflows', () => {
  it('pin every action that isn’t GitHub’s own to a full commit, with its version beside it', () => {
    const uses = readdirSync(DIR).flatMap((f) => [...readFileSync(`${DIR}/${f}`, 'utf8').matchAll(/uses: (.+)/g)].map((m) => m[1]!));
    const others = uses.filter((u) => !u.startsWith('actions/'));
    expect(others.length).toBeGreaterThan(0);
    for (const u of others) expect(u).toMatch(/^[\w-]+\/[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  });
});
