import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateTraces } from './schema';
import { traceCites, tracedBody, traceHtml } from './traced';
import type { AnswersSource, TraceEntry } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, slugs = new Set(src.answers.map((a) => a.slug));
const spoil = (f: (t: TraceEntry) => void) => { const c = structuredClone(src); f(c.traces![0]!); return validateTraces(c, slugs).join('\n'); };

it('the real chains hold', () => { expect(validateTraces(src, slugs)).toEqual([]); expect(src.traces!.length).toBeGreaterThan(0); });
describe('the build stops on a chain', () => {
  it('with a number that is in none of its quotes', () => { expect(spoil((t) => { t.steps[1]!.said = 'It gave 777 TWh.'; })).toContain('777 is not in any'); });
  it('without a quote for a step', () => { expect(spoil((t) => { t.steps[1]!.cites = []; })).toContain('at least one quote'); });
  it('that runs backwards in time', () => { expect(spoil((t) => { t.steps[1]!.date = '2001'; })).toContain('before the step above it'); });
  it('whose first step isn’t the start, or whose later one is', () => { expect(spoil((t) => { t.steps[0]!.link = 'proven'; })).toContain('“start” for the first step'); expect(spoil((t) => { t.steps[1]!.link = 'start'; })).toContain('“start” for the first step'); });
  it('that names a step which comes later', () => { expect(spoil((t) => { t.steps[1]!.from = 1; })).toContain('number of an earlier step'); });
  it('of one step', () => { expect(spoil((t) => { t.steps.length = 1; })).toContain('at least two'); });
});
it('the page shows every step with its quotes, and never calls a likely link proven', () => {
  const html = tracedBody(src);
  for (const t of src.traces!) { expect(html).toContain(`id="${t.id}"`); expect(traceHtml(t, src).match(/class="tr-step /g)).toHaveLength(t.steps.length); for (const s of t.steps) if (s.link === 'likely') expect(traceHtml(t, src)).toContain('Very likely from'); }
  for (const k of traceCites(src)) expect(src.sources[k], k).toBeDefined(); expect(html).not.toMatch(/undefined|\sstyle=/);
});
