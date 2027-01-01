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
import { amountFromHash, CONVERT_PATH, convertCardHtml, convertHash, isPower, shareText, type Amount } from './answers/convert';
import { readTyped } from './answers/typed';
import { isWater, WATER_NOTE, waterCardHtml, waterFromHash, waterHash, waterShare, type Water } from './answers/water';
import { CO2_NOTE, co2CardHtml, co2FromHash, co2Hash, co2Share, isCo2, type Co2 } from './answers/co2';
import type { Co2Data, Rung, WaterData } from './answers/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const raw = $('convert-data')?.textContent, num = $<HTMLInputElement>('cv-n'), unit = $<HTMLSelectElement>('cv-u'), card = $('cv-card'), note = $('cv-note'), share = $('cv-share');
  if (!raw || !num || !unit || !card || !note) return;
  const { rungs, water } = JSON.parse(raw) as { rungs: Rung[]; water: WaterData & { co2: Co2Data } }, powerNote = note.textContent;
  const homes = $('homes-data')?.textContent;
  const home = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;
  const presets = [...document.querySelectorAll<HTMLButtonElement>('.convert .preset')];
  const say = sayer('cv-say');
  let linkTimer = 0, own = '';
  const update = (keep = true) => {
    const a = readTyped(num.value, unit.value); if (a && a.u !== unit.value) unit.value = own = a.u; // "300 MW" names its own unit
    const wet = isWater(unit.value), gas = isCo2(unit.value), w = a && wet ? (a as Water) : null, c = a && gas ? (a as Co2) : null, e = a && !wet && !gas ? (a as Amount) : null;
    card.innerHTML = wet ? waterCardHtml(w, water) : gas ? co2CardHtml(c, water.co2) : convertCardHtml(e, rungs, home);
    if (keep) say(cardSays(card));
    note.hidden = !w && !c && (!e || !isPower(e.u)); note.textContent = wet ? WATER_NOTE : gas ? CO2_NOTE : powerNote;
    const hash = w ? waterHash(w) : c ? co2Hash(c) : e ? convertHash(e) : '';
    for (const b of presets) b.setAttribute('aria-pressed', String(!!a && Number(b.dataset.n) === a.n && b.dataset.u === a.u));
    if (share && a) {
      share.dataset.shareText = w ? waterShare(w, water) : c ? co2Share(c, water.co2) : shareText(e!, rungs);
      share.dataset.shareUrl = `https://humearth.org${CONVERT_PATH}${hash}`;
      share.querySelector('.share-done')!.textContent = '';
    }
    if (share) share.hidden = !a;
    if (!keep || !a) return;
    clearTimeout(linkTimer);
    linkTimer = window.setTimeout(() => { try { history.replaceState(history.state, '', hash); } catch { /* some browsers limit how often */ } }, 300);
  };
  const set = (a: Amount | Water | Co2, keep = true) => { num.value = String(a.n); unit.value = a.u; update(keep); };
  num.addEventListener('input', () => update());
  // Choosing another unit overrules one typed in the box, so only the number stays there.
  unit.addEventListener('change', () => { if (own) { const m = /[\d.,\s]*\d(?:\s*(?:thousand|million|billion))?/i.exec(num.value); if (m) num.value = m[0].trim(); own = ''; } update(); });
  for (const b of presets) b.addEventListener('click', () => set({ n: Number(b.dataset.n), u: b.dataset.u } as Amount | Water | Co2));
  const fromLink = () => { const a = waterFromHash(location.hash) ?? co2FromHash(location.hash) ?? amountFromHash(location.hash); if (a) set(a, false); return !!a; };
  addEventListener('hashchange', fromLink);
  num.disabled = unit.disabled = false;
  if (!fromLink()) update(false); // the visitor's own country's home, where Hum has one
  bindShares();
}

start();
