// /states: the page is prebuilt (src/answers/states.ts). This shows one state's card when it is picked on the map, in the
// list or in the address (#iowa, or what somebody searched for on the front page). Nothing is sent.
import './analytics';
import './base.css';
import './answers.css';
import './states.css';
import { searchFromHash } from './answers/pure';
import { sayer } from './answers/say';
import { pickState, stateHtml, stateSays, type StateFacts, type StatesData } from './answers/states';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const d = JSON.parse($('st-data').textContent!) as StatesData, card = $('st-card'), pick = $<HTMLSelectElement>('st-pick'), say = sayer('st-say');

function show(f: StateFacts, move: boolean): void {
  card.innerHTML = stateHtml(f, d); card.hidden = false; pick.value = f.code;
  for (const a of document.querySelectorAll('.st-t')) if ((a as HTMLElement).dataset.st === f.code) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  history.replaceState(null, '', `#${f.slug}`);
  if (move) { card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('st-name').focus({ preventScroll: true }); } else say(stateSays(f));
}
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLElement>('.st-t'), f = a && d.all.find((x) => x.code === a.dataset.st);
  if (!f || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); show(f, true);
});
pick.addEventListener('change', () => { const f = d.all.find((x) => x.code === pick.value); if (f) { show(f, false); card.scrollIntoView({ block: 'nearest' }); } else { card.hidden = true; document.querySelector('.st-t[aria-current]')?.removeAttribute('aria-current'); history.replaceState(null, '', location.pathname); } });
const fromHash = () => { const f = pickState(searchFromHash(location.hash) || location.hash.slice(1), d.all); if (f) show(f, true); };
fromHash();
addEventListener('hashchange', fromHash);
