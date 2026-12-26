// /convert: the page is prebuilt with one example (src/answers/convert.ts); this wakes the box.
//
//   number + unit / an example button / a shared #n=..&u=.. link ──► the same pure functions ──► card, note, Share
//
// Nothing typed here is sent anywhere: there is no request, and the shared link keeps it after the #.
import './analytics';
import './base.css';
import './answers.css';
import './year.css';
import { cardSays, sayer } from './answers/say';
import { bindShares } from './answers/share';
import { homeFor, type LocalHome } from './answers/pure';
import { amountFromHash, CONVERT_PATH, convertCardHtml, convertHash, isPower, readAmount, shareText, type Amount } from './answers/convert';
import type { Rung } from './answers/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const raw = $('convert-data')?.textContent, num = $<HTMLInputElement>('cv-n'), unit = $<HTMLSelectElement>('cv-u'), card = $('cv-card'), note = $('cv-note'), share = $('cv-share');
  if (!raw || !num || !unit || !card || !note) return;
  const { rungs } = JSON.parse(raw) as { rungs: Rung[] };
  const homes = $('homes-data')?.textContent;
  const home = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;
  const presets = [...document.querySelectorAll<HTMLButtonElement>('.convert .preset')];
  const say = sayer('cv-say');
  let linkTimer = 0;
  const update = (keep = true) => {
    const a = readAmount(num.value, unit.value);
    card.innerHTML = convertCardHtml(a, rungs, home);
    if (keep) say(cardSays(card));
    note.hidden = !a || !isPower(a.u);
    for (const b of presets) b.setAttribute('aria-pressed', String(!!a && Number(b.dataset.n) === a.n && b.dataset.u === a.u));
    if (share && a) {
      share.dataset.shareText = shareText(a, rungs);
      share.dataset.shareUrl = `https://humearth.org${CONVERT_PATH}${convertHash(a)}`;
      share.querySelector('.share-done')!.textContent = '';
    }
    if (share) share.hidden = !a;
    if (!keep || !a) return;
    clearTimeout(linkTimer);
    linkTimer = window.setTimeout(() => { try { history.replaceState(history.state, '', convertHash(a)); } catch { /* some browsers limit how often */ } }, 300);
  };
  const set = (a: Amount, keep = true) => { num.value = String(a.n); unit.value = a.u; update(keep); };
  num.addEventListener('input', () => update());
  unit.addEventListener('change', () => update());
  for (const b of presets) b.addEventListener('click', () => set({ n: Number(b.dataset.n), u: b.dataset.u as Amount['u'] }));
  const fromLink = () => { const a = amountFromHash(location.hash); if (a) set(a, false); return !!a; };
  addEventListener('hashchange', fromLink);
  num.disabled = unit.disabled = false;
  if (!fromLink()) update(false); // the visitor's own country's home, where Hum has one
  bindShares();
}

start();
