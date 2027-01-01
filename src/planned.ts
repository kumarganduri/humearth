// /planned: the sheet is prebuilt for one size (src/answers/planned.ts); this wakes the box and the buttons.
//
//   number + unit / a size button / a shared #n=..&u=.. link ──► the same pure functions ──► size, quotable text, link
//
// Nothing typed here is sent anywhere: there is no request, and the shared link keeps it after the #.
import './analytics';
import './base.css';
import './answers.css';
import './year.css';
import './planned.css';
import { amountText, convertHash, type Amount } from './answers/convert';
import { plannedData, readSize, sheetShare, sheetTitle, sizeCardHtml, sizeFromHash, sizeProblem, sizeUrl, storyHtml, yardstickLine } from './answers/planned';
import { homeFor, type LocalHome } from './answers/pure';
import { cardSays, sayer } from './answers/say';
import { bindShares } from './answers/share';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const raw = $('planned-data')?.textContent, num = $<HTMLInputElement>('pl-n'), unit = $<HTMLSelectElement>('pl-u'), card = $('pl-card'), title = $('pl-title'), notes = $('pl-notes'), from = $('pl-from'), take = $('pl-take'), url = $('pl-url'), story = $('pl-story'), share = $('pl-share'), done = $('pl-done');
  if (!raw || !num || !unit || !card || !title || !notes || !from || !take || !url || !story || !share || !done) return;
  const data = JSON.parse(raw) as ReturnType<typeof plannedData>;
  const homes = $('homes-data')?.textContent;
  const home = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;
  const presets = [...document.querySelectorAll<HTMLButtonElement>('.planned .preset')];
  const say = sayer('pl-say');
  let linkTimer = 0;
  /** The size the address should carry, once there is one to keep. */
  let kept = '';
  const keepLink = () => { try { history.replaceState(history.state, '', kept); } catch { /* some browsers limit how often */ } };

  const update = (keep = true) => {
    clearTimeout(linkTimer);
    const a = readSize(num.value, unit.value);
    if (a) unit.value = a.u; // "1 GW" typed whole
    const ok = !!a && !sizeProblem(a, data.rungs, home);
    card.innerHTML = sizeCardHtml(a, data.rungs, home, num.value);
    if (keep) say(cardSays(card));
    title.textContent = ok ? sheetTitle(a) : 'How big is it?';
    notes.hidden = take.hidden = !ok; $('pl-jump')!.querySelector<HTMLElement>('[href="#take"]')!.hidden = !ok;
    num.setAttribute('aria-invalid', String(!ok));
    for (const b of presets) b.setAttribute('aria-pressed', String(!!a && b.textContent === amountText(a)));
    if (!ok) return;
    from.innerHTML = yardstickLine(data.from, home);
    story.innerHTML = storyHtml(a, data.rungs, home);
    $<HTMLAnchorElement>('pl-letter')!.href = `/letter${convertHash(a)}`; // the letter starts with this size
    share.dataset.shareText = sheetShare(a, data.rungs, home);
    share.dataset.shareUrl = url.textContent = sizeUrl(a);
    share.querySelector('.share-done')!.textContent = done.textContent = '';
    if (keep) { kept = convertHash(a); linkTimer = window.setTimeout(keepLink, 300); }
  };
  const set = (a: Amount, keep = true) => { num.value = String(a.n); unit.value = a.u; update(keep); };

  num.addEventListener('input', () => update());
  unit.addEventListener('change', () => { num.value = num.value.replace(/[\s-]*(?:[mg]w|(?:mega|giga)watts?)\s*$/i, ''); update(); }); // the menu wins over a unit typed in the box
  for (const b of presets) b.addEventListener('click', () => set({ n: Number(b.dataset.n), u: b.dataset.u as Amount['u'] }));
  const fromLink = () => { const a = sizeFromHash(location.hash); if (a) { set(a, false); kept = convertHash(a); } return !!a; };
  // A jump down the page (#ask) takes the size out of the address: put it back, or a reload would lose it.
  addEventListener('hashchange', () => { if (!fromLink() && kept) keepLink(); });

  $('pl-copy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(story.textContent ?? ''); done.textContent = 'Copied, with the link.'; }
    catch { getSelection()?.selectAllChildren(story); done.textContent = 'Selected. Copy it from here.'; }
  });
  $('pl-print')?.addEventListener('click', () => print());

  num.disabled = unit.disabled = false;
  if (!fromLink()) update(false); // the visitor's own country's home, where Hum has one
  bindShares();
}

start();
