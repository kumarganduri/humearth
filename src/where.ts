// /where: everything happens here, in the visitor's browser. The answer is never sent, stored or left in the address; only what
// the visitor marks goes in the notebook, in this browser's own storage.
import './analytics';
import './base.css';
import './answers.css';
import './where.css';
import { browserOf } from './answers/pure';
import { carried } from './answers/carried';
import { sayer } from './answers/say';
import { buttonAddress, buttonSource } from './where/button';
import { toCompare } from './where/compare';
import { bySite, csv, load, mark, markOf, references, save, search, WORDS, type Entry, type Mark } from './where/notebook';
import { claimsIn, markdownOf, MAX_TEXT, readPasted, type Claim } from './where/parse';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const box = $<HTMLTextAreaElement>('wh-in'), out = $('wh-out'), book = $('wh-book'), list = $('wb-list'), q = $<HTMLInputElement>('wb-q'), done = $('wb-done'), say = sayer('wh-say');
const store = (() => { try { return localStorage; } catch { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; } })();
let notes = load(store), shown: Claim[] = [];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const out_ = (href: string, text: string, cls: string) => { const a = el('a', text, cls); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };

function marks(e: Pick<Entry, 'claim' | 'url'>): HTMLElement {
  const g = el('div', '', 'wh-marks'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'What did the source say?');
  for (const m of Object.keys(WORDS) as Mark[]) {
    const b = el('button', WORDS[m], 'wh-m'); b.type = 'button'; b.setAttribute('aria-pressed', String(markOf(notes, e) === m));
    b.addEventListener('click', () => { notes = mark(notes, { ...e, mark: m, day: today() }); if (!save(store, notes)) done.textContent = 'Your browser won’t keep notes for this site.'; for (const x of g.children) x.setAttribute('aria-pressed', String(x === b && markOf(notes, e) === m)); draw(); });
    g.append(b);
  }
  return g;
}
function row(c: Claim, i: number): HTMLElement {
  const s = el('article', '', 'wh-claim'), h = el('p', c.text, 'wh-t'), p = el('p', '', 'wh-go');
  const go = out_(c.href, c.kind === 'none' ? 'Open the source' : 'Show me where', 'btn solid'); go.setAttribute('aria-label', `${c.kind === 'none' ? 'Open the source' : 'Show me where'}: claim ${i + 1}, on ${c.host}`);
  p.append(go, el('span', ` ${c.host}${c.look.length ? `, looking for ${c.look.map((x) => `“${x.length > 50 ? `${x.slice(0, 49)}…` : x}”`).join(' and ')}` : ''}`, 'muted'));
  s.append(h, p);
  if (c.also.length) { const a = el('p', 'Or look for: ', 'wh-also muted'); for (const x of c.also) a.append(out_(x.href, x.look, 'wh-n'), ' '); s.append(a); }
  // The verdict comes after the look: a lit-up number convinces people even when it is about something else.
  const then = el('div', '', 'wh-then'), k = toCompare(c.text, c.look); then.hidden = markOf(notes, { claim: c.text, url: c.url }) === null;
  const ask = el('p', c.kind === 'none' ? 'Read it there. ' : 'Now read the whole sentence that lit up. '); if (k.must.length) { ask.append('Is it also about '); k.must.forEach((x, j) => ask.append(j ? (j === k.must.length - 1 ? ' and ' : ', ') : '', el('b', x))); ask.append('? '); }
  if (k.soft.length) ask.append('Does it say ', el('b', `“${k.soft.join('” and “')}”`), ' too? '); if (c.kind !== 'none') ask.append('If nothing lit up, search the page for it yourself: it may be there in other words. No such page? The AI may have made the link up.');
  then.append(ask, marks({ claim: c.text, url: c.url })); s.append(then);
  const opened = () => { then.hidden = false; }; for (const a of s.querySelectorAll('a')) { a.addEventListener('click', opened); a.addEventListener('auxclick', opened); }
  return s;
}
/** Under each claim that is like one Hum has checked: that claim, Hum's verdict on it, and the way to the sources. The rules
 *  are the news reader's. They are asked for as the page opens, beside its own work, so that from the moment somebody pastes,
 *  this page asks the network for nothing at all (tested). */
const rules = import('./where/rules').catch(() => null);
async function known(text: string, rows: HTMLElement[]): Promise<void> {
  try {
    const r = await rules; if (!r) return;
    const { checkedAmong } = r, d = JSON.parse($('wh-checked').textContent!) as import('./answers/read').ReadData;
    checkedAmong(shown.map((c) => c.text), text, d).forEach((n, i) => {
      const a = n && d.answers.find((x) => x.slug === n.slug); if (!a || !rows[i]?.isConnected) return;
      const p = el('p', '', 'wh-known'), link = el('a', n.turned || !a.heard ? a.q : a.heard); link.href = `/q/${a.slug}`;
      p.append(n.turned || !a.stamp ? 'Hum has a page on this: ' : 'Hum has checked a claim like this: ', link); if (!n.turned && a.stamp) p.append(' ', el('span', a.stamp, `rd-stamp s-${a.stamp === 'NOBODY KNOWS' ? 'nobody' : a.stamp.toLowerCase()}`), ` ${a.plain}`);
      rows[i]!.append(p);
    });
  } catch { /* the page does its own job without it */ }
}
/** The request for sources, ready to paste back to the AI. */
async function copyAsk(done: HTMLElement): Promise<void> {
  try { await navigator.clipboard.writeText($('wh-ask').textContent!); done.textContent = 'Copied. Paste it into your chat, then bring the new answer back here.'; }
  catch { getSelection()?.selectAllChildren($('wh-ask')); done.textContent = 'Your browser didn’t allow it. Select the words and copy them.'; }
}
$('wh-copy').addEventListener('click', () => void copyAsk($('wh-copied')));
/** The request, with its button. */
function askAgain(words = true): HTMLElement {
  const w = el('div'), b = el('button', 'Copy the request', 'btn solid'), p = el('p', '', 'wh-do'), d = el('span', '', 'muted'); b.type = 'button'; d.setAttribute('role', 'status');
  b.addEventListener('click', () => void copyAsk(d)); p.append(b, ' ', d); w.append(...(words ? [el('blockquote', $('wh-ask').textContent!, 'wh-ask')] : []), p); return w;
}
/** The same text in the news reader, which needs no links. It travels after the #, which browsers never send to a server. */
function toRead(text: string): HTMLElement {
  const p = el('p', 'Hum can still look for claims it has checked: '), a = el('a', 'read this answer with Hum'); a.addEventListener('click', carried); a.href = `/read#t=${encodeURIComponent(text.slice(0, 20_000))}`; p.append(a, '.'); return p;
}
const plural = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
function show(text: string, focus = true): void {
  const { claims, of, bare, broken } = readPasted(text); shown = claims; out.hidden = false; const rows = shown.map(row), rest: HTMLElement[] = [];
  const h = el('h2', shown.length ? `${plural(of, 'claim')} with a link` : 'No links in there'); h.tabIndex = -1;
  if (of > shown.length) rest.push(el('p', `These are the first ${shown.length}. Paste the rest of the answer on its own to see the others.`));
  if (broken.length) { const w = el('section', '', 'wh-rest'), u = el('ul', '', 'plain'); u.append(...broken.slice(0, 10).map((x) => el('li', x.slice(0, 200)))); w.append(el('h3', `${plural(broken.length, 'link')} that can’t be opened`), el('p', 'An address like this leads nowhere, so it backs up nothing.'), u); rest.push(w); }
  if (shown.length && bare.length) { const w = el('section', '', 'wh-rest'), u = el('ul', '', 'plain'); u.append(...bare.slice(0, 20).map((x) => el('li', x))); w.append(el('h3', `${plural(bare.length, 'statement')} with a number and no link`), u, ...(bare.length > 20 ? [el('p', `And ${bare.length - 20} more.`)] : []), el('p', 'The source may be a link nearby. If not, ask the AI for one. Hum has the words ready:'), askAgain(false)); rest.push(w); }
  out.replaceChildren(h, ...(shown.length ? rows : [el('p', 'Copy the answer from the page itself, so its links come along. If it had none, ask again with this:'), askAgain(), toRead(text)]), ...rest);
  void known(text, rows);
  if (focus) { h.focus({ preventScroll: true }); h.scrollIntoView({ block: 'start' }); }
  say([h.textContent!, ...[...out.querySelectorAll('.wh-rest h3')].map((x) => x.textContent!)].join('. '));
}
function draw(): void {
  book.hidden = !notes.length; if (!notes.length) return;
  const n = (m: Mark) => notes.filter((e) => e.mark === m).length, found = search(notes, q.value);
  $('wb-sum').textContent = `${notes.length} checked: ${n('yes')} held, ${n('partly')} not quite, ${n('no')} didn’t. It’s kept in this browser only.`;
  list.replaceChildren(...found.slice(0, 50).map((e) => { const li = el('li'), d = el('span', ` ${WORDS[e.mark]}. ${new URL(e.url).hostname.replace(/^www\./, '')}, ${e.day}`, 'muted'); li.append(out_(claimsIn(`${e.claim} ${e.url}`)[0]?.href ?? e.url, e.claim, ''), d); return li; }), ...(found.length > 50 ? [el('li', `${found.length - 50} more. Type a word to find one.`, 'muted')] : found.length ? [] : [el('li', 'Nothing with those words.', 'muted')]));
  const s = bySite(notes); $('wb-sites').replaceChildren(...(s.length ? [el('h3', 'Sites you have checked three times or more'), (() => { const u = el('ul', '', 'plain'); u.append(...s.slice(0, 10).map((x) => el('li', `${x.host}: said what was claimed ${x.yes} of ${x.of} times`))); return u; })()] : []));
}

$('wh-form').addEventListener('submit', (e) => { e.preventDefault(); if (box.value.trim()) show(box.value); else box.focus(); });
// Links in something copied from a web page are only in its HTML: a plain paste would lose them.
box.addEventListener('paste', (e) => {
  const html = e.clipboardData?.getData('text/html'); if (!html || !/<a\s/i.test(html)) { setTimeout(() => { if (box.value.length > 40) show(box.value, false); }); return; }
  e.preventDefault(); const md = markdownOf(new DOMParser().parseFromString(html, 'text/html').body).slice(0, MAX_TEXT);
  box.setRangeText(md, box.selectionStart, box.selectionEnd, 'end'); show(box.value, false);
});
$('wh-try').addEventListener('click', () => { box.value = JSON.parse($('wh-example').textContent!) as string; show(box.value); });
q.addEventListener('input', draw);
const copied = async (text: string, ok: string) => { try { await navigator.clipboard.writeText(text); done.textContent = ok; } catch { done.textContent = 'Your browser didn’t allow copying.'; } };
$('wb-refs').addEventListener('click', () => { const r = references(notes); void copied(r, r ? 'Copied: every claim that held, with its source.' : ''); if (!r) done.textContent = 'Nothing has held yet.'; });
$('wb-csv').addEventListener('click', () => { const a = el('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', csv(notes)], { type: 'text/csv' })); a.download = 'checked-claims.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
$('wb-clear').addEventListener('click', () => { if (confirm(`Throw away all ${notes.length} checks? This can’t be undone.`)) { notes = []; save(store, notes); draw(); if (shown.length) for (const b of out.querySelectorAll('.wh-m')) b.setAttribute('aria-pressed', 'false'); } });
addEventListener('storage', () => { notes = load(store); draw(); }); // marked in another tab

const site = /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? location.origin : undefined, drag = $<HTMLAnchorElement>('wh-button');
drag.href = buttonAddress(site); $('wh-code').textContent = buttonSource(site);
drag.addEventListener('click', (e) => { e.preventDefault(); drag.nextElementSibling!.textContent = ['iphone', 'android'].includes(browserOf(navigator.userAgent, navigator.maxTouchPoints)) ? 'On a phone, paste the answer above instead.' : 'It works from your bookmarks bar, not here. Drag it up there first.'; });

// Opened by the button: take the text out of the address before anything else can see it.
if (location.hash.startsWith('#t=')) {
  let t = ''; try { t = decodeURIComponent(location.hash.slice(3)); } catch { /* cut in the middle of a letter */ }
  history.replaceState(null, '', location.pathname);
  if (t) { box.value = t; show(t); }
}
draw();
