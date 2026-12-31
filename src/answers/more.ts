// More generated pages, all pure strings built from answers.source.json:
//   glossaryBody  /glossary  words and units in plain words, each with the answers that use it
//   pressBody     /press     the numbers and verdicts journalists ask for, with each source, and how to quote Hum
//   quizBody      /quiz      ten guesses drawn from the deck (src/quiz.ts plays them); quizEndHtml is the score

import type { Answer, AnswersSource, Findable, GlossaryTerm } from './types';
import { dateWords, energy, esc, ICON, SITE } from './bits';
import { answerRow } from './render';
import { QUIZ_SIZE, quizHash, quizPool, type QuizKind } from './pure';

/* ---------- glossary ---------- */

export function glossaryBody(src: AnswersSource, repo: string): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  const items = (src.glossary ?? []).map((g) => {
    const see = (g.see ?? []).map((s) => bySlug.get(s)).filter((a): a is Answer => !!a);
    return `<div id="${g.id}"><dt>${esc(g.term)}</dt><dd><p>${esc(g.plain)}</p>${see.length ? `<p class="see">Used in: ${see.map((a) => `<a href="/q/${a.slug}">${esc(a.q)}</a>`).join(' · ')}</p>` : ''}</dd></div>`;
  }).join('\n');
  return `<article class="answer about glossary">
<h1>Words and units, in plain words</h1>
<p class="lede">Reports about AI and data centres are full of units and jargon. These are the ones that come up most, each with an answer on Hum that uses it.</p>
<p>To turn a number in MW, GW or TWh into phone charges and homes, use <a href="/convert">the converter</a>.</p>
<dl class="gloss">
${items}
</dl>
<p class="muted">Missing a word? <a href="${repo}/issues/new" rel="noopener noreferrer">Ask for it on GitHub</a>.</p>
</article>`;
}

/** Glossary entries as search results ("what does PUE mean" finds its line). */
export function glossaryFindables(terms: GlossaryTerm[] = []): Findable[] {
  return terms.map((g) => ({ href: `/glossary#${g.id}`, q: `${g.term}: in plain words`, sub: /^.*?\.(?=\s|$)/.exec(g.plain)?.[0] ?? g.plain, keys: g.id.replace(/-/g, ' ') }));
}

/* ---------- for journalists ---------- */

export function pressBody(src: AnswersSource, o: { claims: string[]; repo: string }): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  // A reporter who takes only the typical question gets half the picture: OpenAI's average is shown right after it.
  const mean = bySlug.get('one-question')?.points?.items.find((x) => x.source === 'oai_mean'), from = src.sources.oai_mean;
  const average = mean && from ? `\n<li><b>The average question to ChatGPT or Codex, OpenAI’s coding tool:</b> <span class="num">${esc(energy(mean.value))}</span>. A few long, hard jobs pull it up, so say which of the two you mean: <a href="/glossary#typical">typical or average</a>. Source: <a href="${esc(from.url)}" rel="noopener noreferrer">OpenAI</a>, quote checked ${dateWords(from.retrieved)}.</li>` : '';
  const facts = src.ladder.map((r) => {
    const s = src.sources[r.source]!;
    const note = r.note.replace(/^./, (c) => c.toUpperCase());
    return `<li><b>${esc(r.label)}:</b> <span class="num">${esc(energy(r.wh))}</span>. ${esc(note)}. Source: <a href="${esc(s.url)}" rel="noopener noreferrer">${esc(s.publisher.split(/[,(]/)[0]!.trim())}</a>, ${s.kind === 'dataset' ? 'row' : 'quote'} checked ${dateWords(s.retrieved)}.</li>${r.key === 'question' ? average : ''}`;
  }).join('\n');
  const claims = o.claims.map((s) => bySlug.get(s)).filter((a): a is Answer => !!a);
  const stamped = src.answers.filter((a) => a.stamp).length;
  return `<article class="answer about press">
<h1>For journalists</h1>
<p class="lede">Hum checks what people say about the electricity, water and CO₂ of AI and data centres. Every number comes from a quote on its source’s own page, and all of it is free to use.</p>
<h2>The numbers people ask for</h2>
<ul class="plain facts">
${facts}
</ul>
<p class="muted">Each of these is a rung of Hum’s size ladder. Where it says “Hum’s sums”, the sum is on the answer’s page. Most are estimates with a range: <a href="/q/one-question">one question</a> and <a href="/q/world-share">the world’s total</a> give the low and the high.</p>
<h2>Claims Hum has checked</h2>
<ul class="rows">${claims.map(answerRow).join('')}</ul>
<p>There are ${stamped} checked claims among ${src.answers.length} answers. <a href="/topics">All of them, by topic</a>.</p>
<h2>Checking a draft or a press release</h2>
<p><a href="/read">Paste it into Hum’s reader</a>, or <a href="/anywhere">add a Hum button to your browser</a> and open any page in it. The text stays in your browser.</p>
<h2>Quoting Hum</h2>
<p><b>Keep the number’s code with it,</b> like Hum 5AM-07D. It’s on every answer. When a number changes, or Hum was wrong, your readers and your desk can <a href="/code">check it</a>, even in print. There is <a href="/recalls.xml">a feed of recalls</a> too.</p>
<ul class="plain">
<li>For a number, name the original source first. Hum is where you found it. Each answer has the wording under “Cite this”.</li>
<li>For Hum’s own verdict or sum, link the answer’s page.</li>
<li>Every answer has a picture of its card: “Save as image” on its page, or “Put this on your site” for the code. Use it with a link to the answer.</li>
<li>The answers and every quote are in <a href="/open-data">spreadsheet and JSON files</a>, under the MIT licence.</li>
</ul>
<h2>Who is behind it</h2>
<p>Hum is made by Kumar Ganduri, as an independent, self-funded project. No AI company, energy company, advertiser or sponsor funds it. <a href="/about">Who makes Hum</a>.</p>
<h2>Check Hum</h2>
<ul class="plain">
<li><a href="/how-we-know">How we know</a>: the method and every source.</li>
<li><a href="/sources">The weekly source check</a>: which quotes a script found again on their pages.</li>
<li><a href="/corrections">Corrections</a>: what Hum got wrong and fixed.</li>
<li><a href="/glossary">Words and units</a>, and <a href="/convert">a converter</a> for MW, GW and TWh.</li>
</ul>
<h2>Get in touch</h2>
<p>Ask a question or report a mistake <a href="${o.repo}/issues/new" rel="noopener noreferrer">on GitHub</a>. It is public, and so is the reply.</p>
</article>`;
}

/* ---------- the quiz ---------- */

export function quizBody(src: AnswersSource): string {
  return `<section class="today quiz" aria-labelledby="quiz-h"><h1 id="quiz-h">Test yourself</h1>
<p class="lede">${QUIZ_SIZE} guesses about AI’s electricity, water and CO₂. After each one you see the answer and where it comes from.</p>
<p class="muted" id="quiz-note" role="status">Drawn from ${quizPool(src).length} checked answers. Your guesses stay on this page: nothing is stored or sent.</p>
<p class="js-only quiz-starts"><button type="button" class="btn solid" id="quiz-start" data-kind="mix">Start</button> <button type="button" class="btn" id="quiz-claims" data-kind="claims">Only claims: true or false?</button></p>
<noscript><p>The quiz needs scripts. Without them, <a href="/topics">every answer is here to read</a>.</p></noscript>
<div class="card" id="card" hidden></div>
<div class="quiz-end" id="quiz-end" hidden></div></section>`;
}

type Played = Pick<Answer, 'slug' | 'q' | 'result'> & { right: boolean };

export function quizShareText(right: number, of: number, kind: QuizKind = 'mix'): string {
  return kind === 'claims'
    ? `I got ${right} of ${of} on Hum’s quiz: true or false, what people say about AI’s electricity, water and CO₂. Same ${of} claims:`
    : `I got ${right} of ${of} on Hum’s quiz about AI’s electricity, water and CO₂. Same ${of} questions:`;
}

/** The score: how many were right, each question with its answer, and a link that deals the same questions. */
export function quizEndHtml(played: Played[], seed: number, kind: QuizKind = 'mix'): string {
  const right = played.filter((p) => p.right).length;
  const rows = played.map((p) => `<li><a href="/q/${p.slug}"><span>${esc(p.q)}</span><span class="s"><span aria-hidden="true">${p.right ? ICON.YES : ICON.NO}</span> ${p.right ? 'Right' : 'Missed'}</span><span class="sub">${esc(p.result)}</span></a></li>`).join('');
  return `<h2 id="quiz-score" tabindex="-1">You got ${right} of ${played.length}.</h2>
<p class="muted">${right === played.length ? 'Every one of them.' : right * 2 >= played.length ? 'The ones you missed are worth a read.' : 'What gets repeated is often not what the sources say. Each answer below has its sources.'}</p>
<div class="share" data-share-text="${esc(quizShareText(right, played.length, kind))}" data-share-url="${SITE}/quiz${quizHash(seed, kind)}"><button type="button" class="btn solid">Challenge a friend</button><span class="share-done" aria-live="polite"></span></div>
<ul class="rows">${rows}</ul>
<p><button type="button" class="btn" id="quiz-again">${played.length} different ${kind === 'claims' ? 'claims' : 'questions'}</button></p>`;
}
