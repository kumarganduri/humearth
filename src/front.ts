// The front door (/). Everything is prebuilt by src/answers/pages.ts (homeBody) and reads with scripts off;
// this brings it to life:
//
//   globe ───── the night Earth: countries the world's data centres have passed light up (lazy: map + d3-geo)
//   counter ─── electricity used since the page opened, from the size ladder's yearly total (a derived number)
//   claims ──── tap a claim, Hum's verdict stamps down
//   lookup ──── the list is there before anyone types; it narrows as they type, and never ends at nothing
//   ask ─────── when nothing matches, the visitor may send the question (shown exactly as it would be sent)
//   old globe links (/?year=, /?s=) forward to /earth with everything after the path kept

import './analytics';
import './base.css';
import './answers.css';
import './front.css';
import { homeFor, READ_MAX, searchFromHash, searchHash, timesFit, type LocalHome } from './answers/pure';
import { find, foundNote, FOUND_SHOWN } from './answers/find';
import { energy, esc, findRow, FIND_SHOWN, FIND_START, REPO } from './answers/bits';
import { holdShare, holdWords, homesIn, MAX_LIGHTS } from './answers/hold';
import { carried } from './answers/carried';
import { carry, offerFor } from './answers/onebox';
import { sayer } from './answers/say';
import { bindShares } from './answers/share';
import { cleanAsk } from './ask/clean';
import type { AnswersFile, Findable } from './answers/types';
import type { HubsFile } from './footprint/types';
import type { CountriesFile } from './footprint/series-types';

const loc = globalThis.location;
if (loc.pathname === '/' && /[?&](year|s)=/.test(loc.search)) loc.replace(`/earth${loc.search}${loc.hash}`);

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

async function getJson<T>(name: string): Promise<T> {
  const r = await fetch(`/data/${name}.json`);
  if (!r.ok) throw new Error(`${name}.json ${r.status}`);
  return r.json() as Promise<T>;
}

/* ---------- the live counter ---------- */

function startCounter() {
  const box = $('counter'), out = $('ctr'), hold = $('ctr-hold');
  if (!box || !out) return;
  const kwhPerSecond = Number(box.dataset.whYear) / 1000 / (365 * 24 * 3600);
  const t0 = performance.now();
  const tick = () => { out.textContent = Math.round(((performance.now() - t0) / 1000) * kwhPerSecond).toLocaleString('en-US'); };
  tick();
  let timer = 0;
  const run = () => { timer = window.setInterval(tick, reduceMotion() ? 1000 : 100); };
  run();
  // Numbers that change by themselves need a way to stop them (WCAG 2.2.2), as on /live.
  hold?.addEventListener('click', () => {
    if (timer) { clearInterval(timer); timer = 0; } else { tick(); run(); }
    hold.textContent = timer ? 'Pause counting' : 'Resume counting';
  });
}

/* ---------- press and hold ---------- */

/** One light for each home's year the world's data centres get through while the button is down. */
function startHold() {
  const btn = $<HTMLButtonElement>('hold'), box = $('hold-box'), lights = $('hold-lights'), said = $('hold-said'), more = $('hold-more'), share = $('hold-share');
  const allWh = Number($('counter')?.dataset.whYear), data = $('homes-data')?.textContent;
  if (!btn || !box || !lights || !said || !more || !share || !allWh) return;
  const local = data ? homeFor(JSON.parse(data) as LocalHome[], navigator.languages ?? [navigator.language]) : null;
  const home = local ? { label: local.label, wh: local.kwh * 1000 } : { label: box.dataset.home!, wh: Number(box.dataset.homeWh) };
  const first = btn.textContent;
  let since = 0, timer = 0, lastPress = -Infinity;
  /** Started by a tap: it runs until the next press, for hands, switches and screen readers that can't hold. */
  let latched = false;
  /** The finger (or mouse) that is holding: another one touching the button changes nothing. */
  let finger = -1;
  const TAP = .3; // seconds; shorter than this is a tap, not a hold
  const seconds = () => (performance.now() - since) / 1000;
  const light = () => {
    const n = Math.min(MAX_LIGHTS, Math.floor(homesIn(seconds(), allWh, home)));
    while (lights.childElementCount < n) lights.append(document.createElement('i'));
  };
  const down = () => {
    if (since) return;
    since = performance.now();
    lights.replaceChildren(); said.textContent = ''; more.hidden = true;
    btn.classList.add('held'); btn.textContent = 'Let go whenever you like';
    timer = window.setInterval(light, 50);
  };
  const up = () => {
    if (!since) return;
    const s = seconds();
    light(); clearInterval(timer); since = 0;
    latched = false; btn.classList.remove('held'); btn.textContent = 'Hold it again';
    said.textContent = holdWords(s, allWh, home);
    share.dataset.shareText = holdShare(s, allWh, home);
    more.hidden = false;
  };
  /** A swipe that began on the button: the page scrolls, and nothing was held. */
  const forget = () => { clearInterval(timer); since = 0; latched = false; lights.replaceChildren(); btn.classList.remove('held'); btn.textContent = first; };
  const latch = () => { latched = true; btn.textContent = 'Press again to stop'; };
  const press = () => { if (latched) up(); else down(); };
  const letGo = () => { if (!since || latched) return; if (seconds() < TAP) latch(); else up(); };
  btn.addEventListener('pointerdown', (e) => { if (e.button || (since && !latched)) return; finger = e.pointerId; lastPress = performance.now(); btn.setPointerCapture(e.pointerId); press(); });
  for (const t of ['pointerup', 'lostpointercapture'] as const) btn.addEventListener(t, (e) => { if (e.pointerId === finger) letGo(); });
  btn.addEventListener('pointercancel', (e) => { if (e.pointerId === finger && since) (seconds() < TAP ? forget : up)(); });
  btn.addEventListener('blur', up);
  btn.addEventListener('contextmenu', (e) => { if (since) e.preventDefault(); }); // a long press isn't a right click here
  const key = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter';
  btn.addEventListener('keydown', (e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) press(); } });
  btn.addEventListener('keyup', (e) => { if (key(e)) { e.preventDefault(); letGo(); } });
  // Some screen readers send only a click: once starts it, once more stops it.
  btn.addEventListener('click', (e) => { if (e.detail !== 0 || performance.now() - lastPress < 1000) return; if (since) up(); else { down(); latch(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) up(); });
  bindShares(box);
}

/* ---------- the globe ---------- */

const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6v12M15 6v12"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5l11 7-11 7z"/></svg>';

/** The globe is an enhancement: if the map can't load, the headline and the zoom say the same thing. */
async function startGlobe() {
  const host = $('globe');
  if (!host || typeof ResizeObserver === 'undefined') return;
  try {
    const [{ createGlobe }, world, hubs, countries] = await Promise.all([
      import('./globe/earth'),
      getJson<Parameters<typeof import('./globe/earth').createGlobe>[0]['world']>('world'),
      getJson<HubsFile>('hubs'),
      getJson<CountriesFile>('countries'),
    ]);
    const allWh = Number(host.dataset.wh);
    let spinning = !reduceMotion();
    const spin = $<HTMLButtonElement>('globe-spin')!;
    const show = (on: boolean) => { spinning = on; spin.innerHTML = on ? PAUSE_ICON : PLAY_ICON; spin.setAttribute('aria-label', on ? 'Stop turning' : 'Start turning'); };
    const g = createGlobe({
      host, world, hubs: hubs.hubs,
      tracked: new Set(countries.countries.map((c) => c.name)),
      reduceMotion: reduceMotion(),
      centred: true,
      label: 'The Earth at night. Of the big electricity users Hum compares, those that use less than the world’s data centres are lit, and the biggest data-centre hubs glow.',
      onPick: () => {},
      onSpinChange: show,
    });
    // Lit: every country whose yearly electricity use is below what the world's data centres used.
    g.setLit(new Set(countries.countries.filter((c) => c.demandTWh * 1e12 <= allWh).map((c) => c.name)));
    show(spinning);
    spin.addEventListener('click', () => { g.setSpinning(!spinning); show(!spinning); });
    spin.closest<HTMLElement>('.globe-ctrls')!.hidden = false;
  } catch {
    host.classList.add('off');
  }
}

/* ---------- your own country's home ---------- */

/** A browser set to Spanish gets one line, in Spanish, above everything else. Nobody is sent anywhere by themselves. */
function offerSpanish() {
  if (!/^es\b/i.test(navigator.languages?.[0] ?? navigator.language)) return;
  const p = document.createElement('p'), a = document.createElement('a');
  p.className = 'fd-lang'; p.lang = 'es'; a.href = '/es'; a.textContent = 'Hum también está en español'; p.append(a);
  document.querySelector('.fd-text')?.prepend(p);
}

/** Swap the zoom's US home for a typical home in the visitor's country, where Hum has a sourced figure. */
function localizeHomes() {
  const data = $('homes-data')?.textContent;
  const list = $('zoom-steps');
  if (!data || !list) return;
  const home = homeFor(JSON.parse(data) as LocalHome[], navigator.languages ?? [navigator.language]);
  if (!home) return;
  const li = (k: string) => list.querySelector<HTMLElement>(`li[data-key="${k}"]`);
  const day = li('home'), year = li('homeyear'), all = li('all'), phone = li('phone');
  if (!day || !year || !all || !phone) return;
  const yearWh = home.kwh * 1000, dayWh = yearWh / 365, name = home.label.replace(/^an? /, '').replace(/\bhome\b/, 'homes'); // "a typical home in Great Britain" -> "typical homes in Great Britain"
  const set = (el: HTMLElement, wh: number, what: string, line: string) => {
    el.dataset.wh = String(wh); el.dataset.val = energy(wh);
    el.querySelector('.what')!.textContent = what;
    el.querySelector('.val')!.textContent = energy(wh);
    el.querySelector('.line')!.textContent = line;
  };
  set(year, yearWh, `${home.label[0]!.toUpperCase()}${home.label.slice(1)} for a year`, `About ${home.kwh.toLocaleString('en-US')} kWh (${home.by}, ${home.year}).`);
  set(day, dayWh, `${home.label[0]!.toUpperCase()}${home.label.slice(1)} for a day`, `About ${energy(dayWh)}: a year’s use spread over 365 days (Hum’s sum). About ${timesFit(dayWh / Number(phone.dataset.wh))} phone charges.`);
  all.querySelector('.line')!.textContent = all.querySelector('.line')!.textContent!.replace(/About [\d.,]+ (million )?US homes for a year\./, `About ${timesFit(Number(all.dataset.wh) / yearWh)} ${name} for a year.`);
}

/* ---------- claims: tap to stamp ---------- */

function startClaims() {
  const cards = [...document.querySelectorAll<HTMLElement>('#claims .fd-claim')];
  const score = $('score');
  let opened = 0;
  for (const card of cards) {
    const tap = card.querySelector<HTMLButtonElement>('.tap')!;
    const open = () => {
      if (card.classList.contains('open')) return;
      card.classList.add('open');
      tap.setAttribute('aria-expanded', 'true');
      opened++;
      if (score) score.textContent = opened < cards.length ? `${opened} of ${cards.length} checked.` : `All ${cards.length} checked. Every verdict links to its sources.`;
      card.querySelector<HTMLElement>('.more')?.focus({ preventScroll: true });
    };
    tap.addEventListener('click', open);
    card.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('a')) open(); });
  }
}

/* ---------- the takeaway ---------- */

function startTakeaway() {
  const btn = $('copy-take'), out = $('copied');
  if (!btn || !out) return;
  btn.addEventListener('click', async () => {
    const lines = [...document.querySelectorAll('#take > div')].map((d) => `• ${d.querySelector('.big')!.textContent} ${d.querySelector('.src')!.textContent}`);
    const text = `Three things to remember, from Hum:\n${lines.join('\n')}\nhttps://humearth.org`;
    try { await navigator.clipboard.writeText(text); out.textContent = 'Copied. Paste it anywhere.'; }
    catch { out.textContent = 'Couldn’t copy here. Select the three lines above instead.'; }
  });
}

/* ---------- the lookup ---------- */

type Data = AnswersFile;

function startLookup() {
  const input = $<HTMLTextAreaElement>('q'), list = $('picks'), note = $('q-note');
  if (!input || !list || !note) return;
  let data: Data | null = null;
  const first = note.textContent ?? '';
  const ask = askBox(), more = moreBox(input, () => none);
  // The count changes with every letter: a screen reader hears it once, when the typing stops.
  const say = sayer('q-say');
  const tell = (text: string, aloud = true) => { note.textContent = text; if (aloud) say(text); };
  let none = false; // nothing was found: Enter goes to the line that says so, not to an answer about something else
  let like: ((t: string) => string[]) | null = null; // the news reader's rules, once they are here
  const rules = () => (like ? Promise.resolve() : import('./where/rules').then((m) => { like = m.claimsLike; }, () => {}));
  const load = () => (data ? Promise.resolve(data) : getJson<Data>('answers').then((d) => (data = d)));
  input.addEventListener('focus', () => { void load().catch(() => {}); void rules(); }, { once: true });
  // On a phone the box sits low on the first screen, so results would land out of sight: bring the box to the top.
  input.addEventListener('focus', () => {
    if (matchMedia('(max-width: 760px)').matches) input.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' });
  });
  // On a laptop the results can land below the fold too: once there are some, the box goes to the top.
  const inSight = () => { if (list.getBoundingClientRect().top > innerHeight - 200) input.scrollIntoView({ block: 'start', behavior: reduceMotion() ? 'auto' : 'smooth' }); };
  // The address follows the search ("#q=water"), so a search can be sent as a link. It is after the #: never sent to a server.
  let linkTimer = 0;
  const keepLink = (v: string) => {
    clearTimeout(linkTimer);
    linkTimer = window.setTimeout(() => {
      if (!v && !location.hash.startsWith('#q=')) return; // leave another anchor (#zoom) alone
      try { history.replaceState(history.state, '', v ? searchHash(v) : location.pathname + location.search); } catch { /* some browsers limit how often */ }
    }, 300);
  };
  const fromLink = () => {
    const v = searchFromHash(location.hash);
    if (!v || v === input.value.trim()) return;
    input.value = v;
    input.dispatchEvent(new Event('input'));
    if (matchMedia('(max-width: 760px)').matches) input.scrollIntoView({ block: 'start' });
  };
  addEventListener('hashchange', fromLink);
  // "/" jumps to the box, as on many sites (not while typing somewhere else).
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement | null;
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
    e.preventDefault();
    input.focus();
  });
  // "A random answer": any one of them. With scripts off the link goes to the list of topics.
  $('lucky')?.addEventListener('click', (e) => {
    e.preventDefault();
    void load().then((d) => { location.href = `/q/${d.answers[Math.floor(Math.random() * d.answers.length)]!.slug}`; }).catch(() => { location.href = '/topics'; });
  });
  const clear = $<HTMLButtonElement>('q-clear'), empty = () => { input.value = ''; input.dispatchEvent(new Event('input')); input.focus(); };
  clear?.addEventListener('click', empty);
  // Escape empties a search, never a pasted story. The arrow keys walk from the box into the results and back.
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && input.value && !list.hidden) { e.preventDefault(); empty(); }
    else if (e.key === 'ArrowDown' && !list.hidden && !e.shiftKey && !input.value.slice(input.selectionEnd).includes('\n')) { const a = list.querySelector('a'); if (a) { e.preventDefault(); a.focus(); } }
  });
  list.addEventListener('keydown', (e) => {
    const all = [...list.querySelectorAll<HTMLElement>('a, button')], i = all.indexOf(document.activeElement as HTMLElement), step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (i < 0 || !step || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); (i + step < 0 ? input : all[i + step])?.focus();
  });
  input.addEventListener('input', async () => {
    const v = input.value.trim(); if (clear) clear.hidden = !input.value;
    // A whole text is never put in the address, never searched for, and never offered to be sent.
    if (more(v)) { keepLink(''); ask.hide(); list.hidden = true; note.hidden = true; none = false; say([$('one-say')?.textContent, ...['one-go', 'one-or'].map((i) => $<HTMLButtonElement>(i)).filter((b) => b && !b.hidden).map((b) => `Button: ${b!.textContent}.`)].join(' ')); return; }
    list.hidden = false; note.hidden = false;
    keepLink(v);
    if (!data && v) tell('Looking…', false);
    const [d] = await Promise.all([load().catch(() => null), v ? rules() : null]);
    if (input.value.trim() !== v) return;
    if (!d) {
      if (!v) return tell(first, false);
      const sorry = 'Couldn’t load Hum’s answers just now. Type again in a moment, or see all topics.';
      tell(sorry);
      note.innerHTML = sorry.replace('all topics', '<a href="/topics">$&</a>');
      return;
    }
    if (!v) { ask.hide(); none = false; }
    const bySlug = new Map(d.answers.map((a) => [a.slug, a]));
    const start = FIND_START.map((s) => bySlug.get(s)).filter((a): a is Data['answers'][number] => !!a);
    if (!v) { list.innerHTML = start.slice(0, FIND_SHOWN).map(findRow).join(''); tell(`${d.answers.length} checked answers. Some people start with these:`, false); say(''); return; }
    const all: Findable[] = [...d.answers, ...(d.pages ?? [])];
    const found = find(v, all, navigator.languages ?? [navigator.language], like ? (like as (t: string) => string[])(v) : []), { hits } = found;
    none = !hits.length || found.near;
    if (hits.length) {
      const row = (h: Findable) => (h.href ? `<li><a href="${esc(h.href === '/states' || h.href === '/europe' ? h.href + searchHash(v) : h.href)}"${h.lang ? ' lang="es" hreflang="es"' : ''}><span class="q">${esc(h.q)}</span><span></span><span class="r">${esc(h.sub ?? '')}</span></a></li>` : findRow(bySlug.get(h.slug!)!));
      const show = (n: number) => {
        const cut = n < hits.length;
        list.innerHTML = hits.slice(0, n).map(row).join('') + (cut && !found.near ? `<li><button type="button" class="btn quiet" id="q-all">Show all ${hits.length}</button></li>` : '');
        tell(foundNote(v, found, Math.min(n, hits.length)));
        $('q-all')?.addEventListener('click', () => { show(hits.length); list.querySelectorAll('a')[n]?.focus(); }); // the first new one, so the keyboard keeps its place
      };
      show(FOUND_SHOWN);
      inSight();
      if (found.near) ask.offer(v, list); else ask.hide(); // the closest answers first, then the offer
    } else {
      list.innerHTML = start.slice(0, FIND_SHOWN).map(findRow).join('');
      tell(OURS.test(v) ? `Hum hasn’t checked “${v}” yet. People often start with these:` : `Hum checks claims about the electricity, water and CO₂ of AI and data centres, so there’s nothing on “${v}” yet. People often start with these:`);
      ask.offer(v);
    }
  });
  fromLink();
  // Typed or pasted before this script came, or put back by the browser after Back: look at it now.
  const waiting = () => { if (input.value.trim() && !searchFromHash(location.hash)) input.dispatchEvent(new Event('input')); };
  waiting(); addEventListener('pageshow', waiting);
}

/** A search about what Hum is about, even when it has nothing on it. */
const OURS = /electric|energy|power|water|watt|carbon|co2|co₂|emission|climate|planet|data[ -]?cent|\bA\.?I\b|chat ?gpt/i;

/** The box holds a story or an answer with links: say what Hum can do with it, and take it there after the #. */
function moreBox(input: HTMLTextAreaElement, nothing: () => boolean): (v: string) => boolean {
  const box = $('one'), said = $('one-say'), go = $<HTMLButtonElement>('one-go'), or = $<HTMLButtonElement>('one-or');
  if (!box || !said || !go || !or) return () => false;
  let offer: ReturnType<typeof offerFor> = null;
  const take = (x: { path: '/read' | '/where' } | null | undefined) => { if (!x) return; if (x.path === '/read') carried(); location.href = carry(x.path, input.value, READ_MAX); };
  go.addEventListener('click', () => take(offer?.go)); or.addEventListener('click', () => take(offer?.or));
  // Enter is for the lookup's first answer, or for taking a text where it belongs. Shift and Enter still make a new line.
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault(); if (offer) take(offer.go); else if (nothing()) $('q-note')?.focus(); else $('picks')?.querySelector('a')?.focus();
  });
  // Links in something copied from a page are only in its HTML: a plain paste would lose them, and with them the sources.
  input.addEventListener('paste', (e) => {
    const html = e.clipboardData?.getData('text/html'); if (!html || !/<a\s[^>]*href=["']?https?:/i.test(html)) return;
    e.preventDefault(); const plain = e.clipboardData!.getData('text/plain'), at = [input.selectionStart, input.selectionEnd] as const;
    const put = (t: string) => { input.setRangeText(t, at[0], at[1], 'end'); input.dispatchEvent(new Event('input')); };
    void import('./where/parse').then(({ markdownOf }) => put(markdownOf(new DOMParser().parseFromString(html, 'text/html').body).slice(0, READ_MAX)), () => put(plain));
  });
  return (v) => {
    offer = offerFor(v); box.hidden = !offer; if (!offer) return false;
    if (said.textContent !== offer.say) said.textContent = offer.say;
    go.hidden = !offer.go; or.hidden = !offer.or; go.textContent = offer.go?.label ?? ''; or.textContent = offer.or?.label ?? '';
    return true;
  };
}

/** "Send this question": nothing leaves the page until the visitor presses it, and only the text shown is sent. */
function askBox() {
  const box = $('ask'), quote = $('ask-text'), send = $<HTMLButtonElement>('ask-send'), done = $('ask-done');
  const sent = new Set<string>(), sending = new Set<string>();
  let text = '';
  const off = (on: boolean) => send?.setAttribute('aria-disabled', String(on)); // not `disabled`: that throws the keyboard off the button
  if (box && quote && send && done) {
    send.addEventListener('click', async () => {
      if (!text || sent.has(text) || send.getAttribute('aria-disabled') === 'true') return;
      const asked = text; // the box may hold another question by the time this one is answered
      sending.add(asked);
      off(true);
      done.textContent = 'Sending…';
      try {
        const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: asked }) });
        if (!r.ok) throw new Error(String(r.status));
        sent.add(asked);
        if (text !== asked) return;
        done.textContent = 'Sent. Thank you: the questions people send decide what Hum checks next.';
      } catch {
        if (text !== asked) return;
        off(false);
        done.innerHTML = `Couldn’t send it just now. You can <a href="${REPO}/issues/new" rel="noopener noreferrer">ask on GitHub</a> instead.`;
      } finally {
        sending.delete(asked);
      }
    });
  }
  return {
    offer(v: string, below?: HTMLElement) {
      if (!box || !quote || !send || !done) return;
      text = cleanAsk(v);
      if (!text) return void (box.hidden = true);
      quote.textContent = `“${text}”`;
      off(sent.has(text) || sending.has(text));
      done.textContent = sent.has(text) ? 'Sent. Thank you.' : sending.has(text) ? 'Sending…' : '';
      if (below) below.after(box); else $('q-note')?.before(box);
      box.hidden = false;
    },
    hide() { if (box) box.hidden = true; },
  };
}

if (typeof document !== 'undefined') {
  startCounter();
  startHold();
  offerSpanish();
  localizeHomes();
  startClaims();
  startTakeaway();
  startLookup();
  void startGlobe();
}
