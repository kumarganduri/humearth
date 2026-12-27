// /anywhere: the page is prebuilt (src/answers/anywhere.ts); this opens the visitor's own instructions, copies the
// code, and says "drag me" when the button is pressed here, where the site's own security rules won't let it run.
import './analytics';
import './base.css';
import './answers.css';
import './anywhere.css';
import { buttonAddress, buttonSource, demoHref } from './answers/anywhere';
import { browserOf, READ_MIN } from './answers/pure'; // not from read.ts: which pages share which files decides the built CSS order (e2e/layout.spec.ts)

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const drag = $<HTMLAnchorElement>('any-drag'), copy = $('any-copy'), code = $<HTMLTextAreaElement>('any-code'), said = $('any-said'), how = $('any-how'), demo = $<HTMLAnchorElement>('any-demo'), source = $('any-source');
  if (!drag || !copy || !code || !said || !how || !demo || !source) return;

  // While Hum is being worked on, the button opens this machine's /read instead of the real one.
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    drag.href = code.value = buttonAddress(location.origin);
    source.textContent = buttonSource(location.origin);
  }

  const mine = browserOf(navigator.userAgent, navigator.maxTouchPoints), fold = $<HTMLDetailsElement>(`how-${mine}`);
  if (fold) { fold.open = true; how.prepend(fold); }

  drag.addEventListener('click', (e) => {
    e.preventDefault();
    said.textContent = mine === 'iphone' || mine === 'android'
      ? 'This button works from your bookmarks, not here. Press “Copy the code”, then follow the steps below.'
      : 'This button works from your bookmarks bar, not here. Drag it up to the bar, then press it on a news story.';
  });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.value);
      said.textContent = 'Copied. Now paste it over a bookmark’s address, as in the steps below.';
    } catch {
      $<HTMLDetailsElement>('any-code-fold')!.open = true;
      code.focus();
      code.select();
      said.textContent = 'Your browser didn’t allow copying. The code is selected near the end of this page: copy it from there.';
    }
  });
  // The demo reads a selected sentence, as the real button does.
  demo.addEventListener('click', () => {
    const s = getSelection(), text = s && $('any-news')!.contains(s.anchorNode) && $('any-news')!.contains(s.focusNode) ? String(s).trim() : '';
    demo.href = demoHref(text.length >= READ_MIN ? text : undefined);
  });
}

start();
