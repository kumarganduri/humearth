// A whole text at once: every code in it, what each says today, and whether the number beside it is the code's own. Pure.
import { near, shown, tidy, valid } from './code';
import { heir, numbersOf, stateOf, type Lot, type State } from './ledger';

export type Seen =
  | { kind: 'lot'; code: string; at: number; lot: Lot; state: State; now: Lot | null; /** The numbers next to the code, when none of them is the code's. */ odd?: string[] }
  | { kind: 'slip'; code: string; at: number; near: Lot[] }
  | { kind: 'unknown'; code: string; at: number };

// Only what is written as Hum's: its address, or the word before the code. "COP-26" and "747-400" are nobody's lots.
const WRITTEN = /(?:humearth\.org\/n\/|#n-|\bhum(?:earth)?(?:\.org)?(?: code| no\.?| lot)?[\s:#(]{1,3})([0-9a-z]{3}[-‐-―\s]?[0-9a-z]{3})(?![0-9a-z])/giu;

// A code on its own ("5AM-07D and XRP-M57") counts only with its dash, and only when Hum really gave it out.
const ALONE = /(^|[^0-9a-z\-‐-―/#])([0-9a-z]{3}[-‐-―][0-9a-z]{3})(?![0-9a-z\-‐-―])/giu;
interface Spot { index: number; length: number; typed: string; address: boolean }
function spotsIn(text: string, ledger: Lot[], alone: boolean): Spot[] {
  const spots: Spot[] = [...text.matchAll(WRITTEN)].map((m) => ({ index: m.index, length: m[0].length, typed: m[1]!, address: /humearth\.org\/n\/|#n-/i.test(m[0]) }));
  if (alone) for (const m of text.matchAll(ALONE)) { const at = m.index + m[1]!.length, code = tidy(m[2]!); if (code && ledger.some((l) => l.code === code) && !spots.some((s) => at < s.index + s.length && at + m[2]!.length > s.index)) spots.push({ index: at, length: m[2]!.length, typed: m[2]!, address: false }); }
  return spots.sort((a, b) => a.index - b.index);
}

/** One code, typed or found. */
export function look(typed: string, ledger: Lot[], at = 0): Seen | null {
  const code = tidy(typed); if (!code) return null;
  const lot = ledger.find((l) => l.code === code);
  if (lot) return { kind: 'lot', code, at, lot, state: stateOf(lot, ledger), now: heir(lot, ledger) };
  if (valid(code)) return { kind: 'unknown', code, at };
  return { kind: 'slip', code, at, near: near(code, ledger.map((l) => l.code)).map((c) => ledger.find((l) => l.code === c)!) };
}

/** The sentence a code ends or stands in, without the code and its address. */
function beside(text: string, at: number, end: number): string {
  const before = text.slice(Math.max(0, at - 400), at), after = text.slice(end, end + 200);
  const start = Math.max(...[...before.matchAll(/[.!?]["”’)]?\s+(?=[\p{Lu}\d“"])|\n+/gu)].map((m) => m.index + m[0].length), 0);
  // "… about 23%. (Hum 7K4-9MQ)": the code after the full stop belongs to the sentence before it.
  let own = before.slice(start); if (!/[\p{L}\d]{2}/u.test(own.replace(/https?:\/\/\S*$|[(\[]\s*$/u, ''))) own = before.trimEnd().replace(/[(\[]?$/, '').replace(/([.!?])\s+(?=[\p{Lu}\d“"])/gu, '$1\n').split(/\n+/).filter(Boolean).at(-1) ?? '';
  return `${own} ${/^[\s)\].]*(?:$|\n|\p{Lu})/u.test(after) ? '' : after.split(/[.!?](?:\s|$)|\n/)[0]}`;
}
const WORDS: Record<string, string> = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', twenty: '20', half: '50', quarter: '25', third: '33' };

/** `alone`: on /code, where people come to check codes, one without “Hum” before it counts too. A news story gets no such benefit of the doubt. */
export function scan(text: string, ledger: Lot[], max = 100, alone = false): Seen[] {
  const out: Seen[] = [], done = new Set<string>();
  const spots = spotsIn(text, ledger, alone), bare = spots.reduce((t, s) => t.slice(0, s.index) + ' '.repeat(s.length) + t.slice(s.index + s.length), text); // the 57 in another code, XRP-M57, is not a number beside this one
  for (const m of spots) {
    if (out.length >= max) break;
    const { typed } = m, s = look(typed, ledger, m.index); if (!s) continue;
    // Without its address, a word that happens to be six characters long ("Hum should") isn't a code: a real one has a digit or a dash.
    if (!m.address && s.kind !== 'lot' && !(/\d/.test(typed) && (/[-‐-―]/.test(typed) || valid(s.code) || (s.kind === 'slip' && s.near.length > 0)))) continue;
    if (s.kind === 'lot') {
      const said = beside(bare, m.index, m.index + m.length), found = numbersOf(said), own = new Set([...numbersOf(`${s.lot.result} ${s.lot.plain}`), ...(s.now ? numbersOf(`${s.now.result} ${s.now.plain}`) : [])]);
      const spelt = (said.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => WORDS[w]).filter((x): x is string => !!x);
      const years = (n: string) => /^(?:19|20)\d\d$/.test(n);
      const told = found.filter((n) => !years(n));
      if (told.length && ![...told, ...spelt].some((n) => own.has(n)) && own.size) s.odd = told;
    }
    const k = `${s.code}|${s.kind === 'lot' && s.odd ? s.odd.join() : ''}`; if (done.has(k)) continue;
    done.add(k); out.push(s);
  }
  return out;
}
/** One line for a result, as an assistant or a screen reader would get it. */
export function sayLot(l: Lot, state: State, now: Lot | null): string {
  const what = `${shown(l.code)} stands for: ${l.stamp ? `${l.claim} ${l.stamp}. ` : `${l.q} `}${l.result}.`;
  const tail = state === 'holds' ? 'It still holds.' : state === 'gone' ? `Hum took this answer down on ${l.to}.` : `${state === 'wrong' ? 'RECALLED: Hum was wrong.' : 'It has changed.'} From ${l.from} to ${l.to}. Now: ${now ? `${now.stamp && now.stamp !== l.stamp ? `${now.stamp}. ` : ''}${now.result}.` : 'nothing.'}`;
  return `${what} ${tail}`;
}
