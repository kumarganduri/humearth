// /place and /place/{slug}: everything is prebuilt (src/answers/place.ts). On the index this wakes the filter and puts
// the visitor's own country first, from the browser's language, like the front door's homes. Nothing is asked or sent.
import './analytics';
import './base.css';
import './answers.css';
import './place.css';
import { askToAdd, findPlaces, nextToWorld, STATES, withThe, type PlaceData } from './answers/places';
import { homeFor, searchHash } from './answers/pure';
import { sayer } from './answers/say';

const REPO = 'https://github.com/kumarganduri/humearth';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const link = (href: string, text: string) => { const a = document.createElement('a'); a.href = href; a.textContent = text; return a; };
const para = (...parts: (string | Node)[]) => { const p = document.createElement('p'); p.append(...parts); return p; };

function start() {
  const raw = $('place-data')?.textContent, input = $<HTMLInputElement>('pf'), note = $('pf-note'), own = $('pf-own'), list = $('pf-list');
  if (!raw || !input || !note || !own || !list) return;
  const data = JSON.parse(raw) as PlaceData;
  const rows = [...list.querySelectorAll<HTMLElement>('li[data-place]')], groups = [...list.querySelectorAll<HTMLElement>('[data-region]')];
  const nameOf = (slug: string) => rows.find((r) => r.dataset.place === slug)!.querySelector('span')!.textContent!;
  const say = sayer('pf-say');

  const here = homeFor(data.places, navigator.languages ?? [navigator.language]);
  if (here) {
    const row = rows.find((r) => r.dataset.place === here.slug)!, ul = document.createElement('ul'), why = para('First, because of your browser’s language. Nothing is sent.');
    ul.className = 'rows';
    ul.append(row.cloneNode(true));
    why.className = 'muted';
    own.replaceChildren(ul, why);
  }

  const update = (aloud = true) => {
    const typed = input.value.trim(), { slugs, within, country } = findPlaces(typed, data);
    for (const r of rows) r.hidden = !slugs.includes(r.dataset.place!);
    for (const g of groups) g.hidden = !g.querySelector('li:not([hidden])');
    own.hidden = !!typed;
    $('pf-key')!.hidden = !slugs.length;
    const said: (string | Node)[][] = [], missing = country ? withThe(country.name) : within ?? typed;
    if (typed && (country || within || !slugs.length)) {
      said.push([slugs.length && !within ? `Hum has no answer about all of ${missing} yet, only the place below.` : within ? `Hum has no answer about ${within} alone yet. The closest is below.` : country ? `Hum has no answer about ${missing} yet.` : `Hum has nothing on “${typed}” yet.`]);
      if (within && Object.values(STATES).includes(within.toLowerCase())) said.push([link(`/states#${within.toLowerCase().replace(/ /g, '-')}`, `${within}’s share of electricity`), ' is on the map of US states.']);
      const eu = data.europe?.find((n) => n.toLowerCase() === (country?.name ?? within ?? typed).toLowerCase());
      if (eu) said.push([link(`/europe#${eu.toLowerCase().replace(/ /g, '-')}`, `What ${withThe(eu)} told the EU`), ' is on the map of Europe.']);
      if (country) said.push([nextToWorld(country, data.world, data.year)]);
      if (typed.length > 2) said.push([link(`/${searchHash(askToAdd(missing))}`, `Ask Hum to add ${missing}`), ', or ', link(`${REPO}/issues/new`, 'ask on GitHub'), '. The first opens the question box: nothing is sent until you press its button.']);
    }
    note.replaceChildren(...said.map((s) => para(...s)));
    note.hidden = !said.length;
    if (!aloud) return;
    const found = !typed ? '' : slugs.length === 1 ? `One place: ${nameOf(slugs[0]!)}.` : slugs.length ? `${slugs.length} places.` : '';
    say([...said.slice(0, 2).map((s) => s[0]).filter((s) => typeof s === 'string'), found].filter(Boolean).join(' '));
  };
  input.addEventListener('input', () => update());
  update(false); // the browser may have kept what was typed
}

start();
