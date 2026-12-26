// /your-ai-year: the page is prebuilt with an average user's year (src/present/year.ts); this wakes the sliders.
//
//   sliders / presets / a shared #q=..&p=..&v= link ──► yearResult (same engine) ──► card, breakdown, Share text
//   the visitor's country (browser languages) ──► the home the card compares with, when Hum has one
//
// Nothing the visitor sets is sent anywhere: there is no request, and the shared link keeps it after the #.
import './analytics';
import './base.css';
import './answers.css';
import './year.css';
import { cardSays, sayer } from './answers/say';
import { bindShares } from './answers/share';
import { homeFor, type LocalHome } from './answers/pure';
import { breakdown, shareHash, shareText, usageFromHash, yearCardHtml, yearResult, YEAR_PATH, type YearCompare } from './present/year';
import { afterLine, changeHtml, type ChangeKey } from './present/change';
import { formatNumber, esc } from './present/format';
import type { Constants, Usage } from './footprint/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const raw = $('year-data')?.textContent;
  if (!raw) return;
  const { values, cmp } = JSON.parse(raw) as { values: Constants['values']; cmp: YearCompare };
  const c = { values } as Constants;
  const homes = $('homes-data')?.textContent;
  const local = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;
  if (local) {
    cmp.home = { label: local.label, kwh: local.kwh, basis: `${local.by}, ${local.year}` };
    const src = $('y-home-src');
    if (src) src.innerHTML = `${esc(local.label)} (${formatNumber(local.kwh)} kWh a year, ${esc(cmp.home.basis)})`;
  }

  const inputs = [...document.querySelectorAll<HTMLInputElement>('.year input[type=range]')];
  const presets = [...document.querySelectorAll<HTMLButtonElement>('.year .preset')];
  const share = $('y-share');
  const read = (): Usage => Object.fromEntries(inputs.map((i) => [i.dataset.k!, Number(i.value)])) as unknown as Usage;
  const say = sayer('y-live');
  /** The changes switched on. They stay on while the sliders move, as long as they still make sense. */
  const on = new Set<ChangeKey>();
  const box = $('y-change');
  box?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.chg');
    if (!b) return;
    const k = b.dataset.change as ChangeKey;
    if (!on.delete(k)) on.add(k);
    b.setAttribute('aria-pressed', String(on.has(k)));
    const line = afterLine(read(), [...on], c); // only the line changes, so the keyboard keeps its place
    $('y-after')!.textContent = line;
    say(line);
  });
  const update = (aloud = true) => {
    const y = yearResult(read(), c);
    for (const i of inputs) $(`v-${i.dataset.k}`)!.textContent = i.value;
    $('y-card')!.innerHTML = yearCardHtml(y, cmp);
    if (aloud) say(cardSays($('y-card')!));
    $('y-say')!.textContent = breakdown(y, c);
    if (box) box.innerHTML = changeHtml(y.usage, [...on], c, cmp.burgerKg);
    for (const b of presets) b.setAttribute('aria-pressed', String(Number(b.dataset.q) === y.usage.questionsPerDay && Number(b.dataset.p) === y.usage.picturesPerWeek && Number(b.dataset.v) === y.usage.videosPerWeek));
    if (share) {
      share.dataset.shareText = shareText(y, cmp);
      share.dataset.shareUrl = `https://humearth.org${YEAR_PATH}${shareHash(y.usage)}`;
      share.querySelector('.share-done')!.textContent = '';
    }
  };
  const set = (u: Usage, aloud = true) => {
    for (const i of inputs) i.value = String(u[i.dataset.k as keyof Usage]);
    update(aloud);
  };
  for (const i of inputs) {
    i.addEventListener('input', () => update());
    i.disabled = false;
  }
  for (const b of presets) b.addEventListener('click', () => set({ questionsPerDay: Number(b.dataset.q), picturesPerWeek: Number(b.dataset.p), videosPerWeek: Number(b.dataset.v) }));
  const shared = usageFromHash(location.hash);
  if (shared) set(shared, false);
  else update(false); // the visitor's own country's home, where Hum has one
  // Coming back to the page, some browsers put the sliders where they were only after this has run.
  addEventListener('pageshow', () => update(false));
  bindShares();
}

start();
