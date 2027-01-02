// What an assistant can ask Hum for: every answer with its quotes, sums and gaps, in one file (public/data/machine.json,
// written by build-data). The server (functions/mcp.ts) reads it from the site itself, so it can never say something the site doesn't.
import { PLACES } from '../answers/places';
import { europeData, type EuropeData } from '../answers/europe';
import { statesData, type StatesData } from '../answers/states';
import { readData, type ReadData } from '../answers/read';
import { shown } from '../lots/code';
import type { Lot } from '../lots/ledger';
import type { NightData } from '../night/page';
import { markOf, MARKS } from '../answers/forecasts';
import type { AnswersSource, ForecastEntry, MissingNumber, PromiseEntry, Stamp } from '../answers/types';

export const HOME = 'https://humearth.org';
export interface MachineSource { publisher: string; quote: string; url: string; checked: string; kind: string }
export interface MachineAnswer {
  slug: string; url: string; q: string; topic: string; keys?: string;
  /** For a claim people repeat: the words, and Hum's verdict on them. */
  claim?: string; verdict?: Stamp;
  /** The code of its number: say it with the number, and it can be checked for ever (/code). */
  code?: string;
  plain: string; answer: string; compared: string; why?: string; unknown: string[]; /** The day Hum last searched for what `unknown` says is not published. */ searched?: string; sums: string[]; sources: MachineSource[];
  added: string; news?: string;
}
export interface MachineData {
  built: string; answers: MachineAnswer[]; read: ReadData;
  places: { slug: string; name: string; region: string; names: string[]; near: string[]; answers: string[] }[];
  lots: Lot[];
  forecasts: (Omit<ForecastEntry, 'cites'> & { mark: string; sources: MachineSource[] })[];
  /** The night floor of US grid zones (/night). Never an amount of data-centre electricity. */
  night?: NightData;
  /** Every US state's share of electricity used by data centres, and the computers in it (/states). */
  states?: StatesData;
  /** What each European country told Eurostat (/europe). */
  europe?: EuropeData;
  missing: Pick<MissingNumber, 'id' | 'where' | 'what' | 'holder' | 'status' | 'known' | 'figure' | 'happened' | 'date'>[];
  promises: (Omit<PromiseEntry, 'cites' | 'slug'> & { sources: MachineSource[] })[];
}

export function machineData(src: AnswersSource, built: string, night?: MachineData['night'], lots: Lot[] = []): MachineData {
  const cite = (k: string): MachineSource => { const s = src.sources[k]!; return { publisher: s.publisher, quote: s.quote, url: s.url, checked: s.retrieved, kind: s.kind }; };
  return {
    built, lots, read: readData(src), ...(night ? { night } : {}), ...(src.states ? { states: statesData(src) } : {}), ...(src.europe ? { europe: europeData(src) } : {}),
    answers: src.answers.map((a) => ({
      slug: a.slug, url: `${HOME}/q/${a.slug}`, q: a.q, topic: a.cat, keys: a.keys, ...(a.stamp ? { claim: a.heard, verdict: a.stamp } : {}), ...(src.codes?.[a.slug] ? { code: shown(src.codes[a.slug]!) } : {}),
      plain: a.plain, answer: a.answer, compared: a.world, ...(a.why ? { why: a.why } : {}), unknown: a.dontknow, ...(a.searched ? { searched: a.searched } : {}), sums: a.calcs.map((k) => src.calcs[k]!.text),
      sources: a.cites.map(cite),
      added: a.added, ...(a.news ? { news: a.news } : {}),
    })),
    places: PLACES.map((p) => ({ slug: p.slug, name: p.name, region: p.region, names: p.names, near: p.near ?? [], answers: [...new Set([p.main, ...(p.also ?? []), ...p.rows.map((r) => r[1])])] })),
    forecasts: (src.forecasts ?? []).map(({ cites, ...f }) => ({ ...f, mark: MARKS[markOf(f as ForecastEntry)][1], sources: cites.map(cite) })),
    promises: (src.promises ?? []).map(({ cites, slug: _, ...p }) => ({ ...p, sources: cites.map(cite) })),
    missing: (src.missing?.numbers ?? []).map(({ id, where, what, holder, status, known, figure, happened, date }) => ({ id, where, what, holder, status, known, ...(figure ? { figure } : {}), ...(happened ? { happened } : {}), ...(date ? { date } : {}) })),
  };
}
