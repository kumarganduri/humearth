// /letter: the letter is prebuilt (src/answers/letter.ts); this redraws it as the visitor chooses, and wakes the buttons.
//
//   a choice / a typed detail ──► the same pure functions ──► the letter in the box, unless the visitor has edited it:
//                                                              then Hum asks first, and leaves their words alone
//   /letter#place=Ireland (from /place) ──► the place filled in, and what Hum has facts on there ticked
//
// Nothing here is sent, stored or put in the address.
import './analytics';
import './base.css';
import './answers.css';
import './letter.css';
import { aboutFor, homeAt, letter, mailLink, NO_NAME, paperHtml, placeFromHash, questionsOf, sizeOf, WHO, type Choices, type Letter, type LetterData, type To } from './answers/letter';
import { sizeFromHash } from './answers/planned';
import { homeFor, type LocalHome } from './answers/pure';
import { sayer } from './answers/say';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function start() {
  const form = $<HTMLFormElement>('lt-form'), box = $<HTMLTextAreaElement>('lt-text');
  const data = JSON.parse($('letter-data').textContent!) as LetterData;
  const homes = $('homes-data')?.textContent;
  const all = homes ? (JSON.parse(homes) as LocalHome[]) : [], own = homeFor(all, navigator.languages ?? [navigator.language]);
  const here = () => homeAt($<HTMLInputElement>('lt-place').value, all, own);
  const num = $<HTMLInputElement>('lt-n'), unit = $<HTMLSelectElement>('lt-u'), sizeSay = $('lt-size-say'), ask = $('lt-ask'), subject = $('lt-subject'), mail = $<HTMLAnchorElement>('lt-mail'), done = $('lt-done');
  const say = sayer('lt-say');
  const value = (id: string) => $<HTMLInputElement>(id).value;
  const picked = (name: string) => [...form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]:checked`)].map((i) => i.value);
  /** The text Hum last put in the box: anything else there is the visitor's own. It starts as the page's own letter, not as what is in
   *  the box: after Back, a browser puts an edited letter there again, and taking that for Hum's own once let the next tick wipe it. */
  let written = box.defaultValue;

  const choices = (): Choices => {
    const to = picked('to')[0] as To;
    return { to, about: picked(to), running: picked('when')[0] === 'running', place: value('lt-place'), project: value('lt-project'), name: value('lt-name'), size: sizeOf(num.value, unit.value, data.rungs, here()).size };
  };
  const inBox = (): Letter => ({ subject: subject.textContent!, text: box.value });
  /** The box has changed: its height, the copy for paper, the email link. */
  const follow = () => {
    const at = scrollY;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 4}px`;
    if (scrollY !== at) scrollTo({ top: at, behavior: 'instant' });
    $('lt-paper').innerHTML = paperHtml(inBox());
    const link = mailLink(inBox());
    mail.href = link.href;
    $('lt-long').hidden = link.whole;
    done.textContent = '';
  };
  const write = () => {
    const l = letter(choices(), data, here());
    subject.textContent = l.subject;
    box.value = l.text;
    written = box.value;
    ask.hidden = true;
    follow();
  };
  const change = () => {
    const c = choices(), { problem } = sizeOf(num.value, unit.value, data.rungs, here()), n = questionsOf(c).length;
    for (const t of form.querySelectorAll<HTMLElement>('.lt-topics')) t.hidden = t.dataset.to !== c.to;
    $('lt-site').hidden = c.to === 'ai';
    $('lt-find').textContent = WHO.find(([to]) => to === c.to)![3];
    sizeSay.textContent = problem && `${problem} The letter leaves the size out for now.`;
    sizeSay.hidden = !problem;
    num.setAttribute('aria-invalid', String(!!problem));
    if (box.value !== written) { ask.hidden = false; say('You changed the letter yourself, so Hum left your words alone. You can replace it with a new letter below.'); return; }
    write();
    say(problem && c.to !== 'ai' ? sizeSay.textContent! : `The letter has changed. It asks ${n} ${n === 1 ? 'question' : 'questions'}.`);
  };

  /** A link from a place's page: its name in the box, and what Hum has facts on there ticked. */
  const fromLink = () => {
    const size = sizeFromHash(location.hash); if (size) { num.value = String(size.n); unit.value = size.u; } // from /planned
    const place = placeFromHash(location.hash);
    if (!place) return !!size;
    $<HTMLInputElement>('lt-place').value = place;
    for (const to of ['council', 'power'] as const) {
      const about = aboutFor(to, place, data);
      for (const i of form.querySelectorAll<HTMLInputElement>(`input[name="${to}"]`)) i.checked = about.includes(i.value);
    }
    return true;
  };

  form.addEventListener('input', change);
  addEventListener('hashchange', () => { if (fromLink()) change(); });
  form.addEventListener('submit', (e) => e.preventDefault());
  box.addEventListener('input', () => { if (box.value === written) ask.hidden = true; follow(); });
  $('lt-new').addEventListener('click', () => { write(); box.focus(); say('This is a new letter from your choices.'); });
  $('lt-keep').addEventListener('click', () => { ask.hidden = true; box.focus(); });

  const reminder = () => (box.value.includes(NO_NAME) ? ` Put your name where it says ${NO_NAME}.` : '');
  const copy = async () => {
    try { await navigator.clipboard.writeText(box.value); return true; }
    catch { box.focus(); box.select(); return false; }
  };
  $('lt-copy').addEventListener('click', async () => { done.textContent = (await copy() ? 'Copied.' : 'Selected. Copy it from the box.') + reminder(); });
  mail.addEventListener('click', async () => {
    if (mailLink(inBox()).whole) { done.textContent = `If nothing opened, copy the letter and paste it into an email.${reminder()}`; return; }
    done.textContent = (await copy() ? 'Copied. Paste it into the empty email.' : 'Selected. Copy it from the box and paste it into the empty email.') + reminder();
  });
  $('lt-print').addEventListener('click', () => print());

  for (const f of form.querySelectorAll('fieldset')) f.disabled = false;
  box.disabled = false;
  box.rows = 8; // from here on its height follows the text
  const edited = box.value !== written;
  if (edited) { fromLink(); ask.hidden = false; follow(); } else if (fromLink()) write(); else follow();
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; const said = done.textContent; follow(); done.textContent = said; } });
}

start();
