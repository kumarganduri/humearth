// /europe: the page is prebuilt (src/answers/europe.ts). This shows one country's card when it is picked on the map, in the
// list or in the address (#italy, or what somebody searched for on the front page). Nothing is sent.
import './analytics';
import './base.css';
import './answers.css';
import './states.css';
import { countryHtml, countrySays, pickCountry, type CountryFacts, type EuropeData } from './answers/europe';
import { searchFromHash } from './answers/pure';
import { sayer } from './answers/say';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const d = JSON.parse($('eu-data').textContent!) as EuropeData, card = $('eu-card'), pick = $<HTMLSelectElement>('eu-pick'), say = sayer('eu-say');

function show(f: CountryFacts, move: boolean): void {
  card.innerHTML = countryHtml(f, d); card.hidden = false; pick.value = f.code;
  for (const a of document.querySelectorAll<HTMLElement>('.st-t')) if (a.dataset.eu === f.code) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  history.replaceState(null, '', `#${f.slug}`);
  if (move) { card.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('eu-name').focus({ preventScroll: true }); } else say(`${f.name}. ${countrySays(f, d)}`);
}
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLElement>('.st-t'), f = a && d.all.find((x) => x.code === a.dataset.eu);
  if (!f || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); show(f, true);
});
pick.addEventListener('change', () => { const f = d.all.find((x) => x.code === pick.value); if (f) { show(f, false); card.scrollIntoView({ block: 'nearest' }); } else { card.hidden = true; document.querySelector('.st-t[aria-current]')?.removeAttribute('aria-current'); history.replaceState(null, '', location.pathname); } });
const fromHash = () => { const f = pickCountry(searchFromHash(location.hash) || location.hash.slice(1), d.all); if (f) show(f, true); };
fromHash();
addEventListener('hashchange', fromHash);
