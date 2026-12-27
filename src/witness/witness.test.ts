import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { audit, covered, EMPTY, lineText, witness, type Look, type Status } from './log';
import { exact, normalise } from './words';
import { inTree, merkleProof, merkleRoot, sha256 } from './merkle';

const words = (i: number) => `The site used ${i} MW in July`, print = (t: string) => createHash('sha256').update(t).digest('hex');
const line = (i: number, seen: Status = 'found'): Look => ({ where: `answers:sources.k${i}`, url: `https://a.example/${i}`, q: print(words(i)), words: words(i), seen });

describe('the tree', () => {
  it('matches the published RFC 6962 test vectors', async () => {
    // Certificate Transparency's own reference values: the empty tree, and a tree of one empty leaf.
    expect(await merkleRoot([])).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(await merkleRoot([''])).toBe('6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d');
    expect(await sha256('Hum')).toBe(createHash('sha256').update('Hum').digest('hex'));
  });
  it('proves every leaf of every size up to 33, and nothing else', async () => {
    for (let n = 1; n <= 33; n++) {
      const leaves = Array.from({ length: n }, (_, i) => `leaf ${i}`), root = await merkleRoot(leaves);
      for (let i = 0; i < n; i++) {
        const p = await merkleProof(leaves, i);
        expect(await inTree(leaves[i]!, i, n, p, root), `${i} of ${n}`).toBe(true);
        expect(await inTree('another', i, n, p, root)).toBe(false);
        if (n > 1) expect(await inTree(leaves[i]!, (i + 1) % n, n, p, root), `${i} passed off as ${(i + 1) % n} of ${n}`).toBe(false);
        if (p.length) expect(await inTree(leaves[i]!, i, n, p.slice(1), root)).toBe(false);
        expect(await inTree(leaves[i]!, i, n, [...p, p[0] ?? '0'.repeat(64)], root)).toBe(false);
      }
    }
  });
});

describe('the log', () => {
  it('writes down what changed, and only that', async () => {
    let w = await witness(EMPTY, [line(1), line(2), line(3)], '2026-12-28');
    expect(w.events).toEqual([]);
    w = await witness(w, [line(1), line(2, 'changed'), line(3, 'down')], '2027-01-04', () => 'the new words');
    expect(w.events).toMatchObject([{ kind: 'changed', was: 'The site used 2 MW in July', now: 'the new words', where: 'answers:sources.k2' }]);
    w = await witness(w, [line(1, 'missing'), line(2, 'changed'), line(3)], '2027-01-11');
    w = await witness(w, [line(1), line(2, 'down'), line(4)], '2027-01-18');
    expect(w.events.slice(1).map((e) => [e.kind, e.where.at(-1)])).toEqual([['gone', '1'], ['back', '1'], ['first', '4'], ['dropped', '3']]);
    // Down for a week isn't "back": the last thing seen of quote 2 is still "changed".
    expect(w.lines.find((h) => h.where.endsWith('k2'))).toMatchObject({ state: 'changed', first: '2026-12-28', last: '2026-12-28', found: 1 });
    expect(await audit(w)).toEqual([]);
  });
  it('breaks when anything already written is changed', async () => {
    let w = await witness(EMPTY, [line(1), line(2)], '2026-12-28');
    w = await witness(w, [line(1), line(2, 'changed')], '2027-01-04', () => 'new words');
    w = await witness(w, [line(1), line(2)], '2027-01-11');
    const forge = async (change: (x: typeof w) => void) => { const x = structuredClone(w); change(x); return audit(x); };
    expect(await forge((x) => { x.checkpoints[0]!.date = '2026-12-01'; })).not.toEqual([]);
    expect(await forge((x) => { x.checkpoints[1]!.root = '1'.repeat(64); })).not.toEqual([]);
    expect(await forge((x) => { x.checkpoints.splice(1, 1); })).not.toEqual([]);
    expect(await forge((x) => { x.lines[0]!.seen = 'missing'; })).not.toEqual([]);
    expect(await forge((x) => { x.lines.pop(); })).not.toEqual([]);
    // The first design left these open: the dates a quote was seen, and the list of what changed.
    expect(await forge((x) => { x.lines[0]!.first = '2020-01-01'; })).not.toEqual([]);
    expect(await forge((x) => { x.lines[0]!.found = 99; })).not.toEqual([]);
    expect(await forge((x) => { x.events.pop(); })).not.toEqual([]);
    expect(await forge((x) => { x.events[0]!.now = 'kinder words'; })).not.toEqual([]);
    expect(await forge((x) => { x.events.push({ ...x.events[0]!, n: 9 }); })).not.toEqual([]);
    expect(await forge((x) => { x.events[0]!.was = 'other old words'; })).not.toEqual([]);
    expect(await forge((x) => { x.lines[0]!.words = 'The site used 9 MW in July'; })).not.toEqual([]);
    expect(await forge(() => {})).toEqual([]);
  });
  it('only grows: no second check on a day, no check in the past, no empty check', async () => {
    const w = await witness(EMPTY, [line(1)], '2026-12-28');
    await expect(witness(w, [line(1)], '2026-12-28')).rejects.toThrow('only grows');
    await expect(witness(w, [line(1)], '2026-12-01')).rejects.toThrow('only grows');
    await expect(witness(w, [], '2027-01-04')).rejects.toThrow('nothing');
  });
  it('a line can’t smuggle in another: the order of the quotes never matters', async () => {
    const a = await witness(EMPTY, [line(1), line(2)], '2026-12-28'), b = await witness(EMPTY, [line(2), line(1), line(1)], '2026-12-28');
    expect(a.checkpoints).toEqual(b.checkpoints);
    expect(lineText(a.lines[0]!)).not.toBe(lineText(a.lines[1]!));
    // Moving a quote inside Hum's own files is not a change on anybody's page.
    const moved = await witness(a, [{ ...line(1), where: 'elsewhere' }, line(2)], '2027-01-04');
    expect(moved.events).toEqual([]);
  });
  it('keeps the old words of a quote Hum stops using', async () => {
    const a = await witness(EMPTY, [line(1), line(2)], '2026-12-28'), b = await witness(a, [line(1)], '2027-01-04');
    expect(b.events).toMatchObject([{ kind: 'dropped', was: 'The site used 2 MW in July' }]);
  });
});

describe('the outside clock', () => {
  const weeks = [{ date: '2026-12-28' }, { date: '2027-01-04' }, { date: '2027-01-11' }];
  it('covers earlier checks with a later signature, because each check holds the one before', () => {
    expect(covered(weeks, [null, '2027-01-04T06:00:00Z', null], '2027-01-12')).toEqual([{ by: '2027-01-04T06:00:00Z', late: false }, { by: '2027-01-04T06:00:00Z', late: false }, { by: null, late: false }]);
  });
  it('shows a log that was rewritten later with Hum’s own tools, whether or not it was signed again', () => {
    expect(covered(weeks, [null, null, null], '2027-06-01').every((c) => c.late)).toBe(true);
    expect(covered(weeks, weeks.map(() => '2027-06-01T10:00:00Z'), '2027-06-01').every((c) => c.late)).toBe(true);
  });
});

describe('a fingerprint', () => {
  it('counts every letter, capital and digit, and forgives only the shape of the type', () => {
    expect(exact('  “360 MW”\n– it’s  big ')).toBe(exact('"360 MW" - it\'s big'));
    expect(exact('360 mW')).not.toBe(exact('360 MW'));
    expect(normalise('360 mW')).toBe(normalise('360 MW')); // the weekly look for the words forgives more
  });
});
