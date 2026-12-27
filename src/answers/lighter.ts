// /lighter ("Use AI with less energy"): settings and habits, with text to paste. Pure.
//
// The chat tips are ordered by the energy in their own figures. Nobody has compared the coding tips, so those have no numbers.
//
// Every tip names its sources, and a test checks that each number in it is in one of their quotes or a sum of Hum's,
// the same rule the build keeps for answers. What is an inference ("less to read") is written as one.

import { dateWords, esc } from './render';
import type { AnswersSource } from './types';

export const LIGHTER_PATH = '/lighter';
export interface Tip { h: string; p: string; cites: string[]; calcs?: string[] }

export const WHY: Tip = {
  h: 'Less text, less energy',
  p: 'What an AI uses mostly follows how much text it reads and writes. In OpenAI’s own data, the amount of text, the kind of model and the number of chips together explained 86% of the differences in energy. So the way to use less is simple: less to read, less to write, less “thinking”, smaller models.',
  cites: ['li_text'],
};

export const CHAT: Tip[] = [
  { h: 'Skip AI videos you don’t need', p: 'One short clip used about 90 Wh in a lab test, as much as about 270 typical questions.', cites: ['hf_video', 'oai_use'], calcs: ['stop_video_q'] },
  { h: 'Paste the page, not the whole report', p: 'A long report of about 10,000 tokens (pieces of words) can take about 2.5 Wh, as much as about 8 typical questions. One of 100,000 can take about 40 Wh, as much as about 120.', cites: ['epoch_long', 'epoch_100k', 'oai_use'], calcs: ['long_x_low', 'long_x_high'] },
  { h: 'Turn “thinking” off for simple questions', p: 'In tests on open models, thinking used about 30 times more energy on average. Hum found no figures from companies for their own.', cites: ['hf_30'] },
  { h: 'Ask for short answers', p: 'A short answer takes less than a long one, and it is quicker to read. You only need to say it once: the text below goes in ChatGPT’s settings, under Custom instructions. Other assistants have a box like it.', cites: ['please_epoch_scale', 'li_where'] },
];
export const CHAT_TEXT = 'Answer briefly and directly. Skip introductions, summaries and offers to do more. Give the short answer first. Go into detail only when I ask for it.';

export const CODE: Tip[] = [
  { h: 'Start a new session for each new task', p: 'At every step, an agent reads its whole conversation again. In one heavy user’s records, about 96% of all the text was the agent reading its own words back. Each word costs much less the second time, but there are a great many of them.', cites: ['li_reread', 'ca_h_reread', 'li_clear'] },
  { h: 'Use a smaller model for simple work', p: 'The same user estimates that a smaller model takes perhaps 5 to 7 times less energy for the same amount of text. Searching, renaming and formatting don’t need the biggest one.', cites: ['li_small'] },
  { h: 'Turn the effort down for easy tasks', p: 'Many agents have a setting for how hard they think. In one group of open models, high used 4.8 times as much energy as low. In a group of bigger ones, the difference was 1.6 times.', cites: ['li_effort'] },
  { h: 'Don’t start extra agents without a reason', p: 'Each one reads and writes for itself. One maker of coding agents says a team of them can use about 7 times as much text as one session.', cites: ['li_teams'] },
  { h: 'Point it at the right files', p: 'An agent that has to look for things reads everything on the way. Naming the file saves that. This one follows from the first point: Hum found no measurement of it.', cites: ['li_text'] },
];
export const CODE_TEXT = `## Use less compute
- Read only the files you need. Search first, then open the part that matters.
- Keep answers short, and show only the lines of output that matter.
- Use the smallest model that does the job for searching, renaming and formatting.
- Don't start extra agents unless the work really splits into separate parts.
- If the same fix fails twice, stop and ask instead of trying again.`;

/** Every source the page quotes, so /sources and sources.csv can say it is used here. */
export const LIGHTER_CITES: ReadonlySet<string> = new Set([WHY, ...CHAT, ...CODE].flatMap((t) => t.cites));

/** Publishers' names without their notes, each once: "OpenAI", "Hugging Face". */
function sourcesLine(cites: string[], src: AnswersSource): string {
  const seen = new Set<string>();
  const links = cites.flatMap((k) => {
    const s = src.sources[k]!, people = s.publisher.split('(')[0]!, name = (people.includes(' & ') ? people : people.split(',')[0]!).trim();
    if (seen.has(s.url)) return [];
    seen.add(s.url);
    return [`<a href="${esc(s.url)}" rel="noopener noreferrer">${esc(name)}</a> (quote checked ${dateWords(s.retrieved)})`];
  });
  return `<p class="src">Source${links.length > 1 ? 's' : ''}: ${links.join('; ')}</p>`;
}
const tips = (list: Tip[], src: AnswersSource, tag: 'ol' | 'ul') => `<${tag} class="lt-tips">${list.map((t) => `<li><h3>${esc(t.h)}</h3><p>${esc(t.p)}</p>${sourcesLine(t.cites, src)}</li>`).join('\n')}</${tag}>`;
const box = (id: string, label: string, text: string) => `<div class="lt-copy"><label for="${id}">${esc(label)}</label><textarea id="${id}" rows="${text.split('\n').length > 1 ? 12 : 5}" readonly spellcheck="false">${esc(text)}</textarea><p><button type="button" class="btn solid js-only" data-copy="${id}">Copy</button> <span class="muted" role="status"></span></p></div>`;

export function lighterBody(src: AnswersSource): string {
  const year = src.calcs.user_kg!, agent = src.calcs.agent_kg!;
  if (!year || !agent) throw new Error('/lighter: the sums user_kg and agent_kg are missing');
  return `<article class="answer about lighter">
<h1>Use AI with less energy</h1>
<p class="lede">${esc(WHY.p)}</p>
${sourcesLine(WHY.cites, src)}
<p class="jump"><a href="#chat">If you chat</a><a href="#code">If you code with an agent</a><a href="#matters">What matters more</a></p>
<h2 id="chat">If you chat</h2>
<p>First, the size of it: a whole year of typical questions makes about ${Number(year.result.toPrecision(1))} kg of CO₂. These are in order, starting with the one that uses most.</p>
${tips(CHAT, src, 'ol')}
${box('lt-chat', 'For your assistant’s custom instructions', CHAT_TEXT)}
<h2 id="code">If you code with an agent</h2>
<p>Here it adds up. By one heavy user’s own estimate, a year of it makes about ${Number(agent.result.toPrecision(2))} kg of CO₂: <a href="/q/coding-agents">how that was worked out</a>. Nobody has compared these tips with each other, so they are not ranked.</p>
${tips(CODE, src, 'ul')}
${box('lt-code', 'For your project’s AGENTS.md or CLAUDE.md', CODE_TEXT)}
<h2 id="matters">What matters more, and what doesn’t</h2>
<ul class="plain">
<li><b>More:</b> <a href="/q/everyday-things">one burger fewer</a> beats a year of ordinary chatting. Asking <a href="/letter">companies and planners</a> for figures could change more than your own settings can.</li>
<li><b>Hardly at all:</b> <a href="/q/please-thank-you">leaving out “please”</a>, and <a href="/q/delete-emails">deleting old emails</a>.</li></ul>
<h2>What nobody knows yet</h2>
<ul class="plain">
<li>Nobody has measured what these habits save in the big apps. The figures come from open models in a lab, from companies about themselves, and from one user’s own records.</li>
<li>If using less makes room for more use, the total may not fall: <a href="/q/efficiency-rebound">why efficiency alone hasn’t cut it</a>.</li></ul>
</article>`;
}
