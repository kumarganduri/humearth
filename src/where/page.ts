// /where ("Show me where it says that"): paste an answer with links, get one button a claim that opens the source at the words.
import { esc } from '../answers/bits';
import { readData } from '../answers/read';
import type { AnswersSource } from '../answers/types';

export const WHERE_PATH = '/where', BUTTON = 'Show me where';
/** What to paste back to an AI whose answer can't be checked. It asks for the two things this page needs, a link and the
 *  source's own words, and for honesty where there is neither. */
export const ASK_AGAIN = 'Please give that answer again in a form I can check. After every number or claim, put the link to the page it comes from, and quote the sentence on that page that says it, word for word. Use only pages you have opened for this answer. If you can’t find a source for something, say so next to it instead of guessing.';
/** An answer to try: two claims that hold and a wrong one, on pages whose words Hum has read (tested against those quotes). */
export const exampleFrom = (src: Pick<AnswersSource, 'sources'>): string => { const u = (k: string) => src.sources[k]!.url; return `Data centres used 23% of Ireland’s metered electricity in 2025 [CSO](${u('fc_ie_cso25')}). In the Netherlands they used 5,664 gigawatt-hours that year [CBS](${u('nl_cbs_2025')}). That was 12% of all the electricity the country used [CBS](${u('nl_cbs_2025')}).`; };

export function whereBody(example: string, src?: AnswersSource): string {
  const d = src && readData(src), checked = d ? { ...d, glossary: [], answers: d.answers.filter((a) => a.stamp) } : null;
  return `<article class="answer about where">
<h1>Show me where it says that</h1>
<p class="lede">An AI gave you an answer with links. Do the links really say it? Paste the answer. Every claim gets a button that opens its source <b>at the words</b>, lit up.</p>
<form class="wh-form js-only" id="wh-form"><label for="wh-in">The answer, with its links</label>
<textarea id="wh-in" rows="6" autocomplete="off" spellcheck="false" placeholder="Paste here. Copying from the page keeps the links."></textarea>
<p class="wh-do"><button class="btn solid" type="submit">Show me where</button> <button class="btn" type="button" id="wh-try">Try an example</button> <span class="muted">It stays in your browser. Hum never sees it.</span></p></form>
<noscript><p>This page needs JavaScript, because everything happens in your own browser.</p></noscript>
<p class="sr-only" id="wh-say" role="status"></p>
<section id="wh-out" hidden aria-label="The claims"></section>

<section id="wh-book" hidden aria-labelledby="wb-h"><h2 id="wb-h">Your notebook</h2><p id="wb-sum"></p>
<p class="wh-do"><button type="button" class="btn" id="wb-refs">Copy as references</button> <button type="button" class="btn" id="wb-csv">Save as a spreadsheet</button> <span class="muted" id="wb-done" role="status"></span></p>
<p><label for="wb-q">Find something you checked</label> <input id="wb-q" type="search" autocomplete="off" /></p>
<ul class="wb-list" id="wb-list"></ul><div id="wb-sites"></div>
<p><button type="button" class="btn quiet" id="wb-clear">Empty the notebook</button></p></section>

<section class="wh-bar"><h2>One press, from any page</h2>
<p>Pasting is for the first time. Put this button in your bookmarks bar. Then select an answer on any page, press it, and the claims open here.</p>
<p class="wh-mark js-only"><a class="btn" id="wh-button" href="#wh-button">${BUTTON}</a> <span class="muted">Drag it to your bookmarks bar.</span></p>
<details><summary>What the button does, word for word</summary><div><p>It reads what you selected, with the links, and opens this page in a new tab. It loads nothing. The text goes after the # in the address, which browsers never send to a server.</p><pre class="embed" tabindex="0"><code id="wh-code"></code></pre></div></details>

</section>
<h2 id="ask-again">No links in the answer?</h2>
<p>Paste this back to the AI. It makes most answers checkable, and the gaps show.</p>
<blockquote class="wh-ask" id="wh-ask">${esc(ASK_AGAIN)}</blockquote>
<p class="wh-do js-only"><button type="button" class="btn" id="wh-copy">Copy the request</button> <span class="muted" id="wh-copied" role="status"></span></p>
<h2>What to make of it</h2>
<ul class="plain">
<li><b>It lights up:</b> the number is there. Now read the whole sentence. Is it the same year, the same place, the same thing? “Up to 23%” isn’t “23%”. Hum lists what to compare, and asks for your verdict only after you’ve looked.</li>
<li><b>Nothing lights up:</b> the page puts it in other words, or doesn’t say it. That’s the moment to look yourself.</li>
<li><b>It lights up somewhere else:</b> the same number about something different. That is how many wrong citations look.</li>
<li><b>The page doesn’t exist:</b> the AI may have made the link up. Pages do move, so search the site for the title before you decide.</li></ul>
<h2>How well it works</h2>
<p>Hum tried it on its own claims, each worded differently from its source. On 16 real pages, one press put the right sentence on the screen 10 times. Twice it stopped somewhere else, and 4 times nothing moved, though the sentence was there. So a page where nothing lights up is a warning, not proof. <a href="https://github.com/kumarganduri/humearth/blob/main/docs/sources/show-me-where.md" rel="noopener noreferrer">How it was measured</a>.</p>
<ul class="plain"><li>It needs a recent browser: Chrome, Edge, Safari from version 16.1, or Firefox from 131.</li><li>In a PDF, some browsers open the search box with the number, and some only open the file.</li><li>A few sites build their page so late that nothing can light up. Search the page for the number there.</li></ul>
<script type="application/json" id="wh-example">${JSON.stringify(example).replace(/</g, '\\u003c')}</script>${checked ? `<script type="application/json" id="wh-checked">${JSON.stringify(checked).replace(/</g, '\\u003c')}</script>` : ''}
</article>`;
}
