// The notebook: what this person checked, kept in this browser and nowhere else. Pure, apart from the storage it is handed.
export type Mark = 'yes' | 'partly' | 'no';
export interface Entry { claim: string; url: string; mark: Mark; day: string; note?: string }
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export const KEY = 'hum-notebook', MAX = 2000;
export const WORDS: Record<Mark, string> = { yes: 'It says so', partly: 'Not quite', no: 'It doesn’t say that' };
const ok = (x: unknown): x is Entry => typeof x === 'object' && x !== null && ['claim', 'url', 'day'].every((k) => typeof (x as Record<string, unknown>)[k] === 'string') && /^https?:\/\//.test((x as Entry).url) && Object.hasOwn(WORDS, (x as Entry).mark);

/** A blocked or broken storage is an empty notebook, never an error in somebody's way. */
export function load(s: Store): Entry[] { try { const v = JSON.parse(s.getItem(KEY) ?? '[]') as unknown; return Array.isArray(v) ? v.filter(ok) : []; } catch { return []; } }
export function save(s: Store, e: Entry[]): boolean { try { if (e.length) s.setItem(KEY, JSON.stringify(e.slice(0, MAX))); else s.removeItem(KEY); return true; } catch { return false; } }
const same = (a: Pick<Entry, 'claim' | 'url'>, b: Pick<Entry, 'claim' | 'url'>) => a.claim === b.claim && a.url === b.url;
export const markOf = (l: Entry[], c: Pick<Entry, 'claim' | 'url'>): Mark | null => l.find((x) => same(x, c))?.mark ?? null;
/** Newest first; the same claim and source again replaces the old mark, and the same mark twice takes it off. */
export function mark(l: Entry[], e: Entry): Entry[] { const was = l.find((x) => same(x, e)), rest = l.filter((x) => !same(x, e)); return was?.mark === e.mark ? rest : [e, ...rest]; }
export const search = (l: Entry[], q: string): Entry[] => { const w = q.toLowerCase().split(/\s+/).filter(Boolean); return l.filter((e) => { const t = `${e.claim} ${e.url} ${WORDS[e.mark]}`.toLowerCase(); return w.every((x) => t.includes(x)); }); };

/** What the weeks add up to: which sites kept backing what they were cited for, and which didn't. At least three checks each. */
export function bySite(l: Entry[]): { host: string; yes: number; of: number }[] {
  const m = new Map<string, { yes: number; of: number }>();
  for (const e of l) { const h = new URL(e.url).hostname.replace(/^www\./, ''), x = m.get(h) ?? { yes: 0, of: 0 }; x.of++; if (e.mark === 'yes') x.yes++; m.set(h, x); }
  return [...m].map(([host, x]) => ({ host, ...x })).filter((x) => x.of >= 3).sort((a, b) => b.of - a.of || a.host.localeCompare(b.host));
}
/** Ready to paste under a text: only what held. */
export const references = (l: Entry[]): string => l.filter((e) => e.mark === 'yes').map((e) => `${e.claim} ${e.url} (checked ${e.day})`).join('\n');
/** For a spreadsheet. A cell that starts like a formula is defused. */
export const csv = (l: Entry[]): string => { const c = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; return ['claim,source,what the source says,checked', ...l.map((e) => [e.claim, e.url, WORDS[e.mark], e.day].map(c).join(','))].join('\r\n') + '\r\n'; };
