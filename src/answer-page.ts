// Answer and topic pages: everything is prebuilt HTML; this brings the shared styles, visit counts, the Share
// button, and (where an answer has one) its comparison restated in the visitor's own country.
import './analytics';
import './base.css';
import './answers.css';
import { bindShares } from './answers/share';
import { startReply } from './reply';
import { homeFor, localLine, searchHash, wordsFromPath, type LocalHome } from './answers/pure';

bindShares();
startReply();

const line = document.getElementById('local');
const homes = document.getElementById('homes-data')?.textContent;
if (line && homes) {
  const home = homeFor(JSON.parse(homes) as LocalHome[], navigator.languages ?? [navigator.language]);
  if (home) {
    line.textContent = localLine({ kwh: Number(line.dataset.kwh), as: line.dataset.as as 'homes' | 'share', what: line.dataset.what! }, home);
    line.hidden = false;
  }
}

// A link somebody was sent carries the code of the number as it was that day (#n-5am07d). When it has changed since, say so first.
const had = /^#n-([0-9a-z]{6})$/i.exec(location.hash)?.[1]?.toUpperCase(), mine = document.querySelector<HTMLElement>('[data-lot]');
if (had && mine && had !== mine.dataset.lot) void import('./lots/sent').then((m) => m.tell(had, mine.dataset.lot!)).catch(() => {});

// A page that isn't there: offer the words in its address as a search.
const tryIt = document.getElementById('try-search');
const lost = tryIt ? wordsFromPath(location.pathname) : '';
if (tryIt && lost) {
  const a = document.createElement('a');
  a.className = 'btn solid';
  a.href = `/${searchHash(lost)}`;
  a.textContent = `Search Hum for “${lost}”`;
  tryIt.append(a);
  tryIt.hidden = false;
}

// "Copy the code" under "Put this on your site".
for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-copy]')) {
  b.addEventListener('click', async () => {
    const from = document.getElementById(b.dataset.copy!), done = document.getElementById('embed-done');
    if (!from || !done) return;
    try { await navigator.clipboard.writeText(from.textContent ?? ''); done.textContent = 'Copied.'; }
    catch { getSelection()?.selectAllChildren(from); done.textContent = 'Selected. Copy it from here.'; }
  });
}

// On paper the folds (sources, sums, what nobody knows) are open: a closed <details> prints empty whatever the CSS says.
let openedForPrint: HTMLDetailsElement[] = [];
addEventListener('beforeprint', () => {
  openedForPrint = [...document.querySelectorAll<HTMLDetailsElement>('.folds details:not([open])')];
  for (const d of openedForPrint) d.open = true;
});
addEventListener('afterprint', () => {
  for (const d of openedForPrint) d.open = false;
  openedForPrint = [];
});
