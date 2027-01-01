// /night: the page is prebuilt (src/night/page.ts). This shows another zone when one is picked, and plays its note.
import './analytics';
import './base.css';
import './answers.css';
import './night.css';
import { browserOf } from './answers/pure';
import { sayer } from './answers/say';
import { findZones } from './night/find';
import { notesOf, sayZone, zoneHtml, type NightData, type ZoneRow } from './night/page';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const d = JSON.parse($('nt-data').textContent!) as NightData, stage = $('nt-zone'), play = $<HTMLButtonElement>('nt-play'), q = $<HTMLInputElement>('nt-q'), hits = $('nt-hits'), say = sayer('nt-say');
const places = [...d.isles, ...d.zones], byId = new Map(places.map((z) => [z.id, z])), slug = (id: string) => id.toLowerCase().replace(' ', '-');
let now: ZoneRow = byId.get('PJM DOM')!, stop: (() => void) | null = null;

function show(z: ZoneRow, move = true): void {
  stop?.(); now = z; stage.innerHTML = zoneHtml(z, d);
  hits.hidden = true; q.value = '';
  history.replaceState(null, '', `#${slug(z.id)}`);
  if (move) { stage.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); play.focus({ preventScroll: true }); }
  say(sayZone(z, d));
}
const row = (z: ZoneRow) => { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.className = 'nt-row'; b.dataset.zone = z.id; s.textContent = z.name; b.append(s); li.append(b); return li; };
document.addEventListener('click', (e) => { const b = (e.target as Element).closest<HTMLElement>('.nt-row'); const z = b && byId.get(b.dataset.zone!); if (z) show(z); });
const NONE = 'Hum has no night figures for a place with that name. In the US, much of the south-east and the west isn’t split up. In Europe, the smallest countries and Switzerland are left out.';
q.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing) return; e.preventDefault(); const z = findZones(q.value, places)[0]; if (z) show(z); });
q.addEventListener('input', () => {
  const found = findZones(q.value, places); hits.hidden = !q.value.trim();
  if (found.length) hits.replaceChildren(...found.map(row)); else { const li = document.createElement('li'); li.className = 'muted'; li.textContent = NONE; hits.replaceChildren(li); }
  if (q.value.trim()) say(found.length ? `${found.length} places: ${found.slice(0, 3).map((z) => z.name).join(', ')}.` : NONE);
});

/** One note a year. Phone speakers can't play 60 Hz, so the note's own overtones carry it, as they do in a real transformer. */
play.addEventListener('click', () => {
  if (stop) { stop(); return; }
  const Audio = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) { say('This browser can’t play it.'); return; }
  const ctx = new Audio(), notes = notesOf(now), bars = [...stage.querySelectorAll('.nt-bar')], small = ['iphone', 'android'].includes(browserOf(navigator.userAgent, navigator.maxTouchPoints)), step = 0.85, t0 = ctx.currentTime + 0.08, end = t0 + notes.length * step;
  const out = ctx.createGain(); out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(small ? 0.32 : 0.22, t0 + 0.15); out.gain.setValueAtTime(small ? 0.32 : 0.22, end); out.gain.linearRampToValueAtTime(0, end + 0.5); out.connect(ctx.destination);
  for (const [k, g] of [[1, 0.5], [2, 1], [4, 0.45], [6, 0.2]] as const) {
    const o = ctx.createOscillator(), v = ctx.createGain(); v.gain.value = g / 2.15; o.connect(v).connect(out);
    notes.forEach((f, i) => { const at = t0 + i * step; o.frequency.setValueAtTime(f * k, at); if (i + 1 < notes.length) { o.frequency.setValueAtTime(f * k, at + step - 0.12); o.frequency.linearRampToValueAtTime(notes[i + 1]! * k, at + step); } });
    o.start(t0); o.stop(end + 0.6);
  }
  const timers = bars.map((b, i) => setTimeout(() => { for (const x of bars) x.classList.toggle('on', x === b); }, i * step * 1000 + 80)), over = setTimeout(() => stop?.(), (end - ctx.currentTime + 0.6) * 1000);
  play.textContent = 'Stop';
  stop = () => { stop = null; for (const t of timers) clearTimeout(t); clearTimeout(over); for (const b of bars) b.classList.remove('on'); play.textContent = 'Hear it rise'; void ctx.close(); };
});
addEventListener('pagehide', () => stop?.());

const open = [...byId.values()].find((z) => `#${slug(z.id)}` === location.hash);
if (open) show(open, false);
