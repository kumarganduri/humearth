// /read: everything happens here, in the browser. The pasted text is never sent, stored or put in the address.
import './analytics';
import './base.css';
import './answers.css';
import './front.css';
import './read.css';
import { homeFor, type LocalHome } from './answers/pure';
import { EXAMPLE, notesText, read, READ_MAX, readingHtml, type ReadData, type Reading } from './answers/read';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const json = $('read-data')?.textContent, root = $('rd'), box = $<HTMLTextAreaElement>('rd-t'), inn = $('rd-in'), out = $('rd-out'), msg = $('rd-msg');
  if (!json || !root || !box || !inn || !out || !msg) return;
  const d = JSON.parse(json) as ReadData;
  const homes = $('homes-data')?.textContent;
  const home = homes ? homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]) : null;

  const show = (text: string, example = false) => {
    if (text.trim().length < 20) { msg.textContent = 'Paste a sentence or more.'; box.focus(); return; }
    msg.textContent = '';
    const r: Reading = read(text, d, home);
    out.innerHTML = (example ? '<p class="rd-care">An example, made up by Hum from things people say.</p>' : '') + readingHtml(r, d) + (text.length > READ_MAX ? '<p class="muted">Hum read the first 40,000 characters.</p>' : '');
    out.hidden = false; inn.hidden = true;
    root.classList.add('open');
    scrollTo({ top: 0 });
    out.querySelector<HTMLElement>('#rd-sum')!.focus({ preventScroll: true });
    // A tapped number lights its note for a moment's reading, and the note's number leads back.
    out.addEventListener('click', (e) => {
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.rd-n, a.rd-back');
      if (!a) return;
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
    out.querySelector('#rd-again')!.addEventListener('click', () => { out.hidden = true; out.replaceChildren(); inn.hidden = false; root.classList.remove('open'); box.value = ''; box.focus(); });
  };
  $('rd-go')!.addEventListener('click', () => show(box.value));
  $('rd-ex')!.addEventListener('click', () => show(EXAMPLE, true));
}

start();
