// /read: everything happens here, in the browser. The text is never sent or stored. A pasted story is never put in the
// address; one from the Hum button (/anywhere) arrives there, after the #, and is taken out before anything else runs.
import './analytics';
import './base.css';
import './answers.css';
import './front.css';
import './read.css';
import { homeFor, READ_MAX, READ_MIN, type LocalHome } from './answers/pure';
import { cameFromHum } from './answers/carried';
import { textFromHash } from './answers/read-hash';
import type { ReadData, Reading } from './answers/read';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

const FROM = {
  box: '',
  front: '<p class="rd-care">From the page you were on. It hasn’t left your browser.</p>',
  example: '<p class="rd-care">An example, made up by Hum from things people say.</p>',
  // Anyone can write a link that does the same, so the page says whose words these aren't.
  button: '<p class="rd-care">Sent here by your Hum button. It hasn’t left your browser. <span class="muted">Didn’t press it? Then this text came in a link, and Hum didn’t write it.</span></p>',
};

interface Came { from: keyof typeof FROM; y: number }

/** The reader itself (every claim Hum knows) is the heavy part. It is fetched as soon as the page is there, so it is ready by
 *  the time anyone has pasted something. Chrome remembers a failed load until the page is opened again, and Safari
 *  for as long as the tab is open, so the message asks for a new tab. */
let reader: Promise<typeof import('./answers/read')> | null = null;
const load = () => (reader ??= import('./answers/read').catch((e: unknown) => { reader = null; throw e; }));

/** A story that quotes Hum with a number's code: whether each still holds goes on top. Loaded only then. */
const HAS_CODE = /humearth\.org\/n\/|#n-[0-9a-z]{6}|\bhum\W{1,3}[0-9a-z]{3}-?[0-9a-z]{3}\b/i;
function start() {
  const json = $('read-data')?.textContent, root = $('rd'), box = $<HTMLTextAreaElement>('rd-t'), inn = $('rd-in'), out = $('rd-out'), msg = $('rd-msg');
  if (!json || !root || !box || !inn || !out || !msg) return;
  const d = JSON.parse(json) as ReadData;
  const homes = $('homes-data')?.textContent;
  const home = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;

  // Kept with this page's place in the browser's history, for coming back to it: never the text itself.
  const remember = (from: keyof typeof FROM, y = 0) => history.replaceState({ from, y } satisfies Came, '');

  let turn = 0;
  const show = async (typed: string, from: keyof typeof FROM = 'box', cut = typed.length > READ_MAX) => {
    if (from !== 'example' && typed.trim().length < READ_MIN) { msg.textContent = 'Paste a sentence or more.'; box.focus(); return; }
    msg.textContent = '';
    const mine = ++turn;
    let m: typeof import('./answers/read');
    try { m = await load(); } catch { msg.textContent = 'Hum couldn’t load the part that reads. Check your connection, copy your text from the box, then open this page in a new tab.'; return; }
    if (mine !== turn) return;
    const { notesText, read, readingHtml } = m, text = from === 'example' ? m.EXAMPLE : typed;
    const r: Reading = read(text, d, home);
    out.innerHTML = FROM[from] + readingHtml(r, d) + (cut ? '<p class="muted">This story is very long. Hum read the first 40,000 characters.</p>' : '');
    if (HAS_CODE.test(text)) void import('./lots/read').then((m) => m.addCodes(out, text)).catch(() => {});
    remember(from);
    out.hidden = false; inn.hidden = true;
    root.classList.add('open');
    scrollTo({ top: 0 });
    out.querySelector<HTMLElement>('#rd-sum')!.focus({ preventScroll: true });
    // A tapped number lights its note for a moment's reading, and the note's number leads back.
    out.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a');
      if (a && !a.matches('.rd-n, .rd-back')) remember(from, scrollY);
      if (!a?.matches('.rd-n, .rd-back')) return;
      e.preventDefault();
      const to = document.getElementById(a.hash.slice(1));
      out.querySelector('.rd-now')?.classList.remove('rd-now');
      to?.classList.add('rd-now');
      to?.scrollIntoView({ block: 'nearest' });
      (to?.matches('a') ? to : to?.querySelector<HTMLElement>('a'))?.focus({ preventScroll: true });
    });
    out.querySelector('#rd-copy')!.addEventListener('click', async () => {
      const done = out.querySelector('#rd-done')!;
      try { await navigator.clipboard.writeText(notesText(r, d)); done.textContent = 'Copied.'; } catch { done.textContent = 'Couldn’t copy here.'; }
    });
    out.querySelector('#rd-again')!.addEventListener('click', () => { out.hidden = true; out.replaceChildren(); inn.hidden = false; root.classList.remove('open'); history.replaceState(null, ''); box.value = ''; box.focus(); });
  };
  $('rd-go')!.addEventListener('click', () => void show(box.value));
  $('rd-ex')!.addEventListener('click', () => void show('', 'example'));

  // Only on a tap, and only where the browser can: some ask first, and "no" leaves the box to paste into by hand.
  const paste = $('rd-paste')!;
  if (!navigator.clipboard?.readText) paste.hidden = true;
  paste.addEventListener('click', async () => {
    try { box.value = await navigator.clipboard.readText(); } catch { msg.textContent = 'Your browser didn’t allow it. Paste into the box instead.'; box.focus(); return; }
    void show(box.value);
  });

  // Share to Hum (public/sw.js): most apps share only a link, and Hum never opens one.
  const SHARED: Record<string, string> = {
    '#link': 'Your phone shared a link, not the words, and Hum never opens links. Open the story, select its text, and share that.',
    '#again': 'Hum wasn’t awake yet, and didn’t read what you shared. Please share it once more.',
  };
  const arrive = () => {
    const sent = textFromHash(location.hash), note = SHARED[location.hash];
    if (!sent && !note) return;
    history.replaceState(null, '', location.pathname + location.search);
    if (!sent) { msg.textContent = note!; return; }
    box.value = sent.text;
    void show(sent.text, cameFromHum() ? 'front' : 'button', sent.cut);
  };
  arrive();
  load().catch(() => {});
  addEventListener('hashchange', arrive);

  // Back from an answer: the browser puts the text back in the box, and the notes come back with it.
  addEventListener('pageshow', async () => {
    const came = history.state as Partial<Came> | null;
    if (!out.hidden || !came?.from || !(came.from in FROM)) return;
    if (came.from !== 'example' && box.value.trim().length < READ_MIN) return;
    const y = came.y ?? 0;
    await show(box.value, came.from);
    if (y) requestAnimationFrame(() => scrollTo({ top: y }));
  });
}

start();
