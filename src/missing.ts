// /missing: the page is prebuilt (src/answers/missing.ts). This opens the card a link points at and wakes the Copy buttons.
// What the visitor writes in a request is never sent, stored or put in the address.
import './analytics';
import './base.css';
import './answers.css';
import './missing.css';
import { browserOf } from './answers/pure';

const onPhone = ['iphone', 'android'].includes(browserOf(navigator.userAgent, navigator.maxTouchPoints));

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const box = document.getElementById(b.dataset.copy!) as HTMLTextAreaElement | null, said = b.parentElement?.querySelector('[role=status]');
  b.addEventListener('click', async () => {
    if (!box || !said) return;
    try { await navigator.clipboard.writeText(box.value); said.textContent = 'Copied. Now open the office’s page, and put your name in.'; }
    catch { box.focus(); box.select(); said.textContent = onPhone ? 'Couldn’t copy. Hold the text and choose Copy.' : 'Couldn’t copy, so the text is selected. Press Ctrl+C, or ⌘C on a Mac.'; }
  });
}

const open = () => {
  const card = /^#[a-z0-9-]+$/.test(location.hash) ? document.getElementById(location.hash.slice(1)) : null, ask = card?.querySelector<HTMLDetailsElement>('.mi-ask');
  if (ask) ask.open = true;
};
open();
addEventListener('hashchange', open);
