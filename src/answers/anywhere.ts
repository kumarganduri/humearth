// /anywhere ("Hum on any page"): a bookmark that opens the story you are reading in /read, with Hum's notes beside it.
// Pure (no DOM); src/anywhere.ts wakes the page.
//
//   press the bookmark ─► BUTTON_CODE runs on the news page ─► picks the text ─► opens /read#t=<text> in a new tab
//                                                                                      └─► src/read.ts reads it and
//                                                                                          takes it out of the address
//
// history.replaceState cleans the address and the Back button, not the browser's own history list: Chromium keeps the
// first address however long, Firefox if it is under 2,000 characters (both checked 2026-12-26). The page says so.
// What follows a # is never sent to a server. BUTTON_CODE is the whole program: the page shows it as it is here, and
// the bookmark is the same text with its comments and line breaks taken out (tested). It loads nothing, so a news
// site's Content-Security-Policy has nothing to refuse, and it keeps the text away from the site's own scripts: the
// tab opens empty and the address is only ever set inside it, where the site's click counters don't look.

import { READ_MAX, READ_MIN, READ_PATH, type Browser } from './pure';
import { esc, SITE } from './bits';

export const ANYWHERE_PATH = '/anywhere';
export const BUTTON_NAME = 'Read with Hum';
/** Where the code lives, for anyone who wants to check it. */
const CODE_URL = 'https://github.com/kumarganduri/humearth/blob/main/src/answers/anywhere.ts';

/* Rules for this text: a comment has a line to itself, and every statement ends in ; or }, because line breaks go. */
const BUTTON_CODE = String.raw`(() => {
  const READ = '{READ}', MAX = {MAX}, ENOUGH = {MIN};
  const SKIP = 'nav,footer,aside,form,script,style,noscript,template,iframe,svg,button,input,select,textarea,dialog,[role=navigation],[role=contentinfo],[role=complementary],[role=dialog],[aria-hidden=true]';

  // The words people can see inside one part of the page, with a blank line between paragraphs.
  const wordsIn = (root) => {
    let out = '';
    const walk = (node) => {
      if (out.length > 2 * MAX) return;
      if (node.nodeType === 3) { out += node.data.replace(/\s+/g, ' '); return; }
      if (node.nodeType !== 1 || node.matches(SKIP)) return;
      if (node.localName === 'br') { out += '\n'; return; }
      const look = getComputedStyle(node);
      if (look.display === 'none' || look.visibility === 'hidden') return;
      const gap = /^(inline|contents|ruby)/.test(look.display) ? '' : '\n';
      out += gap;
      node.childNodes.forEach(walk);
      out += gap;
    };
    walk(root);
    return tidy(out);
  };
  const tidy = (text) => text.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n\n');

  // The story: the longest article on the page, else its main part, else all of it.
  const story = () => {
    for (const part of ['article', 'main,[role=main]']) {
      const longest = [...document.querySelectorAll(part)].map(wordsIn).sort((a, b) => b.length - a.length)[0] || '';
      if (longest.length > 200) return longest;
    }
    return wordsIn(document.body);
  };

  // A very long story stops at the end of a sentence, or at least of a word.
  const cut = (text) => {
    if (text.length <= MAX) return text;
    const whole = /^[\s\S]*[.!?]["”’)]*(?=\s)/.exec(text.slice(0, MAX + 1));
    return whole && whole[0].length > MAX / 2 ? whole[0] : text.slice(0, MAX).replace(/\s+\S*$/, '');
  };

  const selected = tidy(String(getSelection()));
  const all = selected.length >= ENOUGH ? selected : story();
  const text = cut(all).replace(/\p{Cs}/gu, '');
  if (text.length < ENOUGH) { alert('Hum found no story on this page. Select the text, then press the button again.'); return; }

  // Open an empty tab first, then go to Hum from inside it. If the browser allows no new tab, use this one.
  let tab = document;
  try { tab = open().document; } catch (e) {}
  const link = tab.createElement('a');
  link.rel = 'noreferrer';
  link.href = READ + '#t=' + encodeURIComponent(text) + (text.length < all.length ? '&cut' : '');
  link.click();
})();`;

/** The program as people read it. `site` is Hum itself, or this machine while Hum is being worked on. */
export const buttonSource = (site: string = SITE) => BUTTON_CODE.replace('{READ}', `${site}${READ_PATH}`).replace('{MAX}', String(READ_MAX)).replace('{MIN}', String(READ_MIN));

/** The same program as a bookmark's address: one line, with everything an address can't hold written as %20 and so on. */
export const buttonAddress = (site?: string) => `javascript:${encodeURIComponent(buttonSource(site).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join(' '))}`;

/* ---------- the page ---------- */

/** Made up by Hum, and the page says so. Every line is one /read has a note for (tested). */
export const DEMO = ['Town split over giant data centre', 'A 300 MW data centre could open outside the town by 2030. “Data centres are already pushing up electricity bills,” one resident told the council.', 'Another said that ChatGPT drinks a bottle of water for every email it writes.'];
export const demoHref = (text = DEMO.join('\n\n')) => `${READ_PATH}#t=${encodeURIComponent(text)}`;

const COPY = '<b>Copy the code</b>';
const HOW: [Browser, string, string][] = [
  ['chrome', 'Chrome, Edge or Brave on a computer', `<ol class="plain">
<li>Show the bookmarks bar: press Ctrl + Shift + B, or ⌘ + Shift + B on a Mac.</li>
<li>Drag the <b>${BUTTON_NAME}</b> button above onto the bar.</li>
<li>Open a news story and press the button in the bar.</li></ol>
<p class="muted">Can’t drag? Press ${COPY}. Then right-click the bookmarks bar, choose Add page, and paste the code where the address goes.</p>`],
  ['firefox', 'Firefox on a computer', `<ol class="plain">
<li>Show the bookmarks toolbar: press Ctrl + Shift + B, or ⌘ + Shift + B on a Mac.</li>
<li>Drag the <b>${BUTTON_NAME}</b> button above onto the toolbar.</li>
<li>Open a news story and press the button in the toolbar.</li></ol>
<p class="muted">Can’t drag? Right-click the button above and choose Bookmark Link.</p>`],
  ['safari', 'Safari on a Mac', `<ol class="plain">
<li>Show the Favourites bar: press ⌘ + Shift + B.</li>
<li>Drag the <b>${BUTTON_NAME}</b> button above onto the bar.</li>
<li>Open a news story and press the button in the bar.</li></ol>
<p class="muted">Can’t drag? Press ${COPY}. Bookmark any page, open Bookmarks, then Edit Bookmarks, and paste the code over that bookmark’s address.</p>`],
  ['iphone', 'Safari on an iPhone or iPad', `<ol class="plain">
<li>Press ${COPY} above.</li>
<li>Add a bookmark for any page, this one for example. Name it <b>${BUTTON_NAME}</b>.</li>
<li>Open your bookmarks, press and hold the new one, and choose Edit. Delete its address, paste the code there, and save.</li>
<li>On a news story, open your bookmarks and tap <b>${BUTTON_NAME}</b>.</li></ol>
<p class="muted">If you add the button in Safari on a Mac and your bookmarks sync through iCloud, it is on your phone too.</p>`],
  ['android', 'Chrome on an Android phone', `<ol class="plain">
<li>Press ${COPY} above.</li>
<li>Bookmark any page, this one for example: open the menu and tap the star.</li>
<li>Open Bookmarks, tap the three dots beside the new one, and choose Edit. Name it <b>${BUTTON_NAME}</b>, delete its address and paste the code there.</li>
<li>On a news story, tap the address bar, type <b>${BUTTON_NAME}</b>, and tap the result with the star. Opening it from the bookmarks list may do nothing.</li></ol>
<p class="muted">Firefox for Android doesn’t run buttons like this one. Copy and paste works there.</p>`],
];

export function anywhereBody(): string {
  const [title, ...story] = DEMO;
  return `<article class="answer about any" aria-labelledby="any-h">
<h1 id="any-h">Hum on any page</h1>
<p class="lede">Add one button to your browser. Press it on a news story, and the story opens in Hum with notes beside it.</p>
<section class="any-demo" aria-labelledby="any-try"><h2 id="any-try">Try it on this story</h2>
<div class="any-page"><p class="any-bar"><a class="btn solid" id="any-demo" href="${esc(demoHref())}" target="_blank" rel="noopener">${BUTTON_NAME}</a><span class="muted">Your bookmarks bar</span></p>
<div class="any-news" id="any-news"><p class="any-t">${esc(title!)}</p>${story.map((p) => `<p>${esc(p)}</p>`).join('')}</div></div>
<p class="muted">Hum made this story up. The button opens a new tab.<span class="js-only"> Select one sentence first, and Hum reads only that.</span></p></section>
<h2 id="add">Add the button</h2>
<p class="any-add"><a class="btn solid any-drag" id="any-drag" href="${esc(buttonAddress())}" aria-describedby="any-hint">${BUTTON_NAME}</a><button type="button" class="btn js-only" id="any-copy">Copy the code</button></p>
<p class="muted any-hint" id="any-hint">On a computer, drag the first button to your bookmarks bar. On an Android phone, <a href="#phone">sharing to Hum</a> is easier.</p>
<p id="any-said" role="status"></p>
<div class="folds any-how" id="any-how">${HOW.map(([key, name, html]) => `<details id="how-${key}"><summary>${name}</summary><div>${html}</div></details>`).join('\n')}</div>
<h2 id="phone">On an Android phone: share to Hum</h2>
<ol class="plain">
<li>Open this site in Chrome. In the menu, tap <b>Add to Home screen</b>, then <b>Install</b>.</li>
<li>In any app, select the text of a story, a post or an AI’s answer, and tap <b>Share</b>.</li>
<li>Pick <b>Hum</b>. Its notes open. If the text has links in it, Hum shows where each source says so.</li></ol>
<p class="muted">It is all done on the phone: the text isn’t sent anywhere. Share the words, not the page: many apps share only a link, and Hum never opens links. An iPhone doesn’t let a website into its Share list.</p>
<h2>On any phone: copy and paste</h2>
<ol class="plain">
<li>Select the story’s text and copy it.</li>
<li>Open <a href="${READ_PATH}">Read it with Hum</a>.</li>
<li>Tap <b>Paste and read</b>. Your phone may ask you first.</li></ol>
<h2>What it can and can’t do</h2>
<ul class="plain">
<li>It matches words. It is not an AI and it doesn’t understand the story, so it can miss a claim or match the wrong one.</li>
<li>No note means Hum found no match. It doesn’t mean the sentence is true.</li>
<li>It reads the text you select. If you select nothing, it looks for the article, and a menu or a caption may come along.</li>
<li>It sees only what your browser has loaded. Text behind a paywall stays unseen.</li>
<li>It can’t run on PDF files, inside news apps, or on your browser’s own pages. A few sites with very strict rules may stop it too, most likely in Safari. Copy and paste works there.</li>
<li>Hum reads the first ${READ_MAX.toLocaleString('en-GB')} characters, about 6,000 words.</li></ul>
<h2>Where the story’s text goes</h2>
<p>It stays in your browser. The button puts it in Hum’s address after a <span class="num">#</span>, a part that browsers don’t send to any website. Hum takes it out of the address as soon as the page opens, and on that page it doesn’t count your visit.</p>
<p>Your browser’s own history list may still keep the first address, with the text in it. If your browser copies your history to your other devices, that goes too. To avoid this, use a private window, paste the story into <a href="${READ_PATH}">Read it with Hum</a>, or delete the entry from your history.</p>
<h2>Check the code</h2>
<p>This is all of it. It runs only when you press the button, and it loads nothing. It is also <a href="${CODE_URL}" rel="noopener noreferrer">on GitHub</a>.</p>
<div class="folds"><details><summary>Read the code</summary><div><pre class="embed" id="any-source">${esc(buttonSource())}</pre></div></details>
<details id="any-code-fold"><summary>The code as one line, to copy by hand</summary><div><label for="any-code">Paste this where a bookmark’s address goes</label><textarea id="any-code" rows="5" readonly spellcheck="false">${esc(buttonAddress())}</textarea></div></details></div>
</article>`;
}
