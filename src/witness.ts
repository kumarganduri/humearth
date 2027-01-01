// /witness: the page is prebuilt (src/witness/page.ts). This wakes "Try to cheat": the record is loaded when it is first
// needed, and the visitor's own browser works out whether it holds the words in the box. What they type goes nowhere.
import './analytics';
import './base.css';
import './answers.css';
import './witness.css';
import { READ_MAX } from './answers/pure';
import { sayer } from './answers/say';
import type { WitnessFile } from './witness/page';
import { findQuotes, prove } from './witness/prove';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const box = $<HTMLTextAreaElement>('wi-words'), out = $('wi-out'), hits = $('wi-hits'), find = $<HTMLInputElement>('wi-find'), reset = $<HTMLButtonElement>('wi-reset'), say = sayer('wi-say');
let file: Promise<WitnessFile> | null = null, at = Number(box.dataset.line), checked = false, turn = 0;
let theirs = box.value;
const load = () => { file ??= fetch('/data/witness.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<WitnessFile>; }); file.catch(() => { file = null; }); return file; };
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const el = (tag: string, text: string, cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
/** A fingerprint in groups of eight, with those that differ from the other marked. */
function print(label: string, mine: string, other: string): HTMLElement {
  const p = el('p', '', 'wi-print'); p.append(el('span', label));
  const c = el('code', '');
  for (let i = 0; i < 64; i += 8) { const g = mine.slice(i, i + 8); c.append(el('span', g, g === other.slice(i, i + 8) ? '' : 'off'), ' '); }
  p.append(c); return p;
}

async function check(): Promise<void> {
  const mine = ++turn;
  let f: WitnessFile;
  try { f = await load(); } catch { out.hidden = false; out.className = 'wi-out'; out.replaceChildren(el('p', 'The record didn’t load. Check your connection and try again.')); say('The record didn’t load.'); return; }
  const r = await prove(f, at, box.value.slice(0, READ_MAX)); if (mine !== turn) return;
  const l = f.lines[at]!, c = f.checkpoints.at(-1)!;
  checked = true; out.hidden = false; reset.hidden = box.value === theirs;
  out.className = `wi-out ${r.ok ? 'ok' : 'no'}`;
  const seen = l.last ? `They were on the page on ${day(l.last)}${l.found > 1 ? `, and in ${l.found} checks since ${day(l.first)}` : ''}.` : l.seen === 'saved' ? 'They come from a saved copy that never changes.' : 'The site turns Hum’s script away, so the record says they couldn’t be checked there.';
  const other = r.why === 'words' ? f.lines.findIndex((x) => x.q === r.print) : -1;
  const head = r.ok ? 'In the record.' : other >= 0 ? 'Not this source’s words.' : r.why === 'words' ? 'Not in the record.' : 'The record itself doesn’t add up.';
  const why = r.ok ? `These are the words Hum quotes. ${seen}` : r.why === 'words' ? (other >= 0 ? `They are a quote Hum holds, but from another source: ${f.titles[other]}. Here they don’t match.` : 'These aren’t the words Hum wrote down. The fingerprint is a different number.') : 'Something in it was changed after it was written. Please tell Hum.';
  out.replaceChildren(el('p', head, 'wi-head'), el('p', why), print('These words', r.print, r.wants), print('The record', r.wants, r.print),
    ...(r.ok ? [el('p', `Your browser followed ${r.steps} steps from these words to the fingerprint of check ${c.n}, which covers ${c.count.toLocaleString('en-US')} quotes.${c.signed ? ` An outside clock signed it on ${day(c.signed.slice(0, 10))}.` : ''}`, 'muted')] : []));
  say(`${head} ${why}`);
}

function show(f: WitnessFile, i: number): void {
  at = i; theirs = f.lines[i]!.words; box.value = theirs; box.dataset.line = String(i); reset.hidden = true;
  const a = document.createElement('a'); a.href = f.lines[i]!.url; a.rel = 'noopener noreferrer'; a.textContent = f.titles[i]!; $('wi-from').replaceChildren(a);
  hits.hidden = true; hits.replaceChildren(); find.value = ''; box.focus({ preventScroll: true });
  out.hidden = true; checked = false; turn++;
}
let wait: ReturnType<typeof setTimeout> | undefined;
find.addEventListener('input', () => {
  clearTimeout(wait);
  wait = setTimeout(async () => {
    const q = find.value; if (!q.trim()) { hits.hidden = true; return; }
    let f: WitnessFile; try { f = await load(); } catch { hits.hidden = false; hits.replaceChildren(el('li', 'The record didn’t load.')); return; }
    if (q !== find.value) return;
    const found = findQuotes(f, q);
    hits.hidden = false;
    hits.replaceChildren(...(found.length ? found.map((i) => { const li = el('li', ''), b = document.createElement('button'); b.type = 'button'; b.append(el('b', f.titles[i]!), ` ${f.lines[i]!.words.slice(0, 110)}${f.lines[i]!.words.length > 110 ? '…' : ''}`); b.addEventListener('click', () => show(f, i)); li.append(b); return li; }) : [el('li', 'No source with those words.')]));
    say(found.length ? `${found.length} sources below.` : 'No source with those words.');
  }, 150);
});
$('wi-check').addEventListener('click', () => void check());
reset.addEventListener('click', () => { box.value = theirs; box.focus(); void check(); });
box.addEventListener('input', () => { reset.hidden = box.value === theirs; if (checked) void check(); });
