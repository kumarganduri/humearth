// /for-teachers: "Hum in the classroom". One lesson on checking a claim against its source, made only from what Hum
// already has: the front door's claims (what people say, the verdict, the plain answer), the calculator and the
// takeaways. No figure is typed here; the minutes are a suggested plan, not a measurement.

import { yearCompare } from '../present/year';
import { answerUrl, esc, SITE } from './bits';
import { quizHash } from './pure';
import type { Answer, AnswersSource } from './types';

/** The lesson's four parts, in minutes. The page's "about N minutes" is their sum. */
export const TEACH_MINUTES = { guess: 5, check: 15, year: 15, talk: 10 };
/** The short version, and the round of the claims quiz every class that uses this page gets. */
export const SHORT_MINUTES = { guess: 8, quiz: 10, talk: 7 }, CLASS_ROUND = 25;

const VERDICT: Record<string, string> = { YES: 'True', PARTLY: 'Partly true', NO: 'False', 'NOBODY KNOWS': 'Nobody knows' };
const said = (a: Answer) => esc(a.heard!.replace(/^[“"]|[”"]$/g, ''));

/** `claims`: the slugs of the claims to check, in order. `repo`: where to tell Hum how the lesson went. */
export function teachBody(src: AnswersSource, o: { claims: string[]; repo: string }): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  const claims = o.claims.map((s) => bySlug.get(s)).filter((a): a is Answer => !!a && !!a.heard && !!a.stamp);
  const one = bySlug.get('one-question')!, world = bySlug.get('world-share')!;
  const s = SHORT_MINUTES, short = s.guess + s.quiz + s.talk, quiz = `/quiz${quizHash(CLASS_ROUND, 'claims')}`;
  const m = TEACH_MINUTES, total = m.guess + m.check + m.year + m.talk;
  const perDay = yearCompare(src).typicalPerDay;
  return `<article class="answer about teach">
<h1>Hum in the classroom</h1>
<p class="lede">One lesson on checking a claim against its source, using what people say about AI’s electricity, water and CO₂. About ${total} minutes. Free to print, copy and change.</p>
<p class="muted no-print">Nobody has tried this plan in a classroom yet. If you do, please <a href="${o.repo}/issues/new" rel="noopener noreferrer">tell Hum what worked and what didn’t</a>.</p>

<h2>What students practise</h2>
<ul class="plain">
<li>Finding who a number comes from, and whether it is a company’s figure about itself.</li>
<li>Reading the exact quote, and seeing what the claim left out.</li>
<li>Reading a range (lowest, middle, highest) and saying why it is wide.</li>
<li>Saying “nobody has published that” when it is true.</li>
</ul>

<section aria-labelledby="t-short"><h2 id="t-short">Only ${short} minutes, and a projector?</h2>
<ol class="plain">
<li><b><a href="/guess">Three guesses</a></b> <span class="mins">${s.guess} minutes</span> Show it on the big screen. The class agrees on a size before you lock each one in.</li>
<li><b><a href="${quiz}">Ten claims, true or false</a></b> <span class="mins">${s.quiz} minutes</span> Hands up, then open the answer. This link always deals the same ten.</li>
<li><b>Talk</b> <span class="mins">${s.talk} minutes</span> Which answer surprised you most? Who published the number behind it?</li>
</ol></section>

<h2>1. Guess first <span class="mins">${m.guess} minutes</span></h2>
<p>Read each claim out. Students vote: true, partly true, false, or nobody knows. Keep the answers for later.</p>
<ol class="teach-claims">${claims.map((a) => `<li>${said(a)}</li>`).join('')}</ol>

<h2>2. Check one claim <span class="mins">${m.check} minutes</span></h2>
<p>In pairs, students open one claim’s page on Hum, read its sources, and answer on paper:</p>
<ol class="plain">
<li>Who published the number behind the claim? Is it a company talking about itself, or someone independent?</li>
<li>Copy the quote. What does it say that the claim leaves out?</li>
<li>When was it published, and what exactly did it measure?</li>
<li>If Hum did a sum, do it again. Do you get the same result?</li>
<li>What does the page say nobody knows yet?</li>
</ol>
<p>The pages, one for each claim. The verdict is on the page, so open it only after the vote.</p>
<ul class="plain teach-pages">${claims.map((a) => `<li><a href="${answerUrl(a.slug)}">${said(a)}</a> <span class="muted">${SITE.replace('https://', '')}${answerUrl(a.slug)}</span></li>`).join('')}</ul>

<h2>3. Work out a year <span class="mins">${m.year} minutes</span></h2>
<p>Open <a href="/your-ai-year">Your year of AI</a> (${SITE.replace('https://', '')}/your-ai-year). It starts with about ${perDay} typical ChatGPT questions a day. Students set the sliders to their own week and write down the lowest, middle and highest figure for electricity.</p>
<ol class="plain">
<li>Why is the highest figure so much bigger than the lowest? The page says, under “How Hum adds it up”.</li>
<li>What does the calculator leave out?</li>
<li>Add one short video a week. What happens to the total, and why?</li>
</ol>

<h2>4. Talk about it <span class="mins">${m.talk} minutes</span></h2>
<p>Two things are true at once:</p>
<ul class="plain">
<li>${esc(one.share)}</li>
<li>${esc(world.share)}</li>
</ul>
<ol class="plain">
<li>If one person’s use is small, who can change the total?</li>
<li>Go back to the vote at the start. Which answer surprised you most?</li>
<li>Next time someone repeats a number, what will you ask them?</li>
</ol>

<details class="teach-key"><summary>Hum’s verdicts, for the teacher</summary><div>
<ol class="plain">${claims.map((a) => `<li><b>${VERDICT[a.stamp!]}.</b> ${said(a)} ${esc(a.plain)} <a href="/q/${a.slug}">Sources</a></li>`).join('')}</ol>
<p class="muted">The verdicts stay closed when the page is printed, so the sheet can go to students. Open them first to print them too.</p>
</div></details>

<h2>Before the lesson</h2>
<ul class="plain">
<li>Hum works on a phone and needs no account. <a href="/how-we-know#privacy">What Hum does and doesn’t collect</a>.</li>
<li>Every answer page prints with its sources open.</li>
<li>Numbers change when a source publishes a new one. Each quote shows the date it was last checked on its page.</li>
</ul>
</article>`;
}
