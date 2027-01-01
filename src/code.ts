// /code: check one code, or every code in a pasted text. The ledger is loaded when it is first needed; what is typed goes nowhere.
import './analytics';
import './base.css';
import './answers.css';
import './code.css';
import { READ_MAX } from './answers/pure';
import { sayer } from './answers/say';
import { shown, tidy } from './lots/code';
import type { Lot } from './lots/ledger';
import { look, sayLot, scan, type Seen } from './lots/scan';
import { lotPath, STATES } from './lots/words';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const box = $<HTMLTextAreaElement>('cd-in'), out = $('cd-out'), say = sayer('cd-say');
let ledger: Promise<Lot[]> | null = null;
const load = () => { ledger ??= fetch('/data/lots.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<Lot[]>; }); ledger.catch(() => { ledger = null; }); return ledger; };
const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const link = (l: Lot, text: string) => { const a = document.createElement('a'); a.href = lotPath(l.code); a.textContent = text; return a; };

function card(s: Seen): HTMLElement {
  const c = el('section', '', `lot-card ${s.kind === 'lot' ? `lot-${s.odd ? 'odd' : s.state}` : 'lot-odd'}`);
  if (s.kind === 'lot') {
    c.append(el('p', `${s.odd ? '!' : STATES[s.state][0]} ${s.odd ? 'The number beside it isn’t Hum’s' : STATES[s.state][1]}`, 'lot-h'));
    if (s.odd) c.append(el('p', `Your text says ${s.odd.join(', ')} next to Hum ${shown(s.code)}. That code doesn’t stand for ${s.odd.length === 1 ? 'that' : 'those'}.`));
    c.append(el('p', sayLot(s.lot, s.state, s.now)), (() => { const p = el('p'); p.append(link(s.lot, `Everything about Hum ${shown(s.code)}`)); return p; })());
  } else if (s.kind === 'slip') {
    c.append(el('p', `Hum ${shown(s.code)} has a slip in it`, 'lot-h'), el('p', s.near.length ? 'Is it one of these?' : 'No code of Hum’s is one character away from it. Please look at it again.'));
    if (s.near.length) { const ul = el('ul', '', 'plain'); for (const l of s.near) { const li = el('li'); li.append(link(l, `Hum ${shown(l.code)}: ${l.q}`)); ul.append(li); } c.append(ul); }
  } else c.append(el('p', `Hum ${shown(s.code)} isn’t one of Hum’s`, 'lot-h'), el('p', 'It is well formed, but Hum never gave it out. Whoever wrote it may have made it up.'));
  return c;
}
async function check(typed: string): Promise<void> {
  const text = typed.trim(); if (!text) { out.replaceChildren(el('p', 'Type or paste a code first. They look like Hum 5AM-07D.')); say('Type or paste a code first.'); box.focus(); return; }
  let l: Lot[]; try { l = await load(); } catch { out.replaceChildren(el('p', 'The list of codes didn’t load. Check your connection and try again.')); say('The list didn’t load.'); return; }
  const one = tidy(text.replace(/^\s*(?:https?:\/\/)?(?:humearth\.org\/n\/|hum\s+)/i, '')), found = one ? [look(one, l)!] : scan(text.slice(0, READ_MAX), l, 100, true);
  if (!found.length) { out.replaceChildren(el('p', 'No code of Hum’s in there. They look like Hum 5AM-07D, or humearth.org/n/5am07d.')); say('No code found.'); return; }
  const bad = found.filter((s) => s.kind !== 'lot' || s.odd || s.state !== 'holds').length;
  if (found.length > 1) out.replaceChildren(el('p', `${found.length} codes. ${bad ? `${bad} need${bad === 1 ? 's' : ''} a look.` : 'All of them still hold.'}`, 'lot-h'), ...found.sort((a, b) => Number(a.kind === 'lot' && !a.odd && a.state === 'holds') - Number(b.kind === 'lot' && !b.odd && b.state === 'holds')).map(card)); else out.replaceChildren(card(found[0]!));
  say(out.textContent!.slice(0, 300));
}
$('cd-form').addEventListener('submit', (e) => { e.preventDefault(); void check(box.value); });
box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && box.value.length < 40) { e.preventDefault(); void check(box.value); } });
const sent = /^#([0-9a-z-]{6,8})$/i.exec(location.hash); // from a mistyped humearth.org/n/ address
if (sent) { box.value = `Hum ${sent[1]}`; void check(box.value); }
