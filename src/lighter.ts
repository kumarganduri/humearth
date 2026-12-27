// /lighter: the page is prebuilt (src/answers/lighter.ts); this only wakes the two Copy buttons.
import './analytics';
import './base.css';
import './answers.css';
import './lighter.css';
import { browserOf } from './answers/pure';

const onPhone = ['iphone', 'android'].includes(browserOf(navigator.userAgent, navigator.maxTouchPoints));

for (const b of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  const box = document.getElementById(b.dataset.copy!) as HTMLTextAreaElement | null, said = b.parentElement?.querySelector('[role=status]');
  b.addEventListener('click', async () => {
    if (!box || !said) return;
    try { await navigator.clipboard.writeText(box.value); said.textContent = 'Copied. Paste it into your settings or file.'; }
    catch { box.focus(); box.select(); said.textContent = onPhone ? 'Couldn’t copy. Hold the text and choose Copy.' : 'Couldn’t copy, so the text is selected. Press Ctrl+C, or ⌘C on a Mac.'; }
  });
}
