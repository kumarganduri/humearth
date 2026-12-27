// /for-ai ("Plug Hum into your AI") and the plain files assistants and crawlers read: llms.txt and one JSON file an answer.
import { esc } from '../answers/render';
import type { AnswersSource } from '../answers/types';
import { HOME, type MachineData } from './data';
import { TOOLS } from './tools';

export const AI_PATH = '/for-ai';
export const SERVER = `${HOME}/mcp`;

/** One way in for each assistant, as its own help pages described it on `read`. */
export const WAYS: { id: string; name: string; who: string; steps: string[]; code?: string; help: string; read: string }[] = [
  { id: 'claude', name: 'Claude', who: 'Any plan, on the web or the desktop app. A free account can add one.', steps: ['Open Claude’s connectors page and choose “Add”, then “Add custom connector”.', 'Paste Hum’s address, and choose “Continue”.', 'For the sign-in method, “No sign-in” is right.'], help: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp', read: '2026-12-27' },
  { id: 'chatgpt', name: 'ChatGPT', who: 'Business, Enterprise and Edu plans, on the web. An admin may have to allow it.', steps: ['Add a custom MCP server in the workspace’s app settings.', 'Paste Hum’s address under “Connection”. It needs no sign-in.', 'Check the list of tools, and create it.'], help: 'https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt', read: '2026-12-27' },
  { id: 'claude-code', name: 'Claude Code', who: 'Run this once in a terminal.', steps: [], code: `claude mcp add --transport http hum ${SERVER}`, help: 'https://code.claude.com/docs/en/mcp', read: '2026-12-27' },
  { id: 'cursor', name: 'Cursor', who: 'Put this in the project’s .cursor/mcp.json file.', steps: [], code: JSON.stringify({ mcpServers: { hum: { url: SERVER } } }, null, 2), help: 'https://cursor.com/docs/context/mcp', read: '2026-12-27' },
];
const TRY = ['How much water does ChatGPT use?', 'Do data centres raise electricity bills in Ireland?', 'Check this story for me, using Hum: …', 'Who could tell me how much water data centres in England use?'];

const firstSentence = (t: string) => /^.+?\.(?= [A-Z]|$)/.exec(t)?.[0] ?? t;
const box = (id: string, label: string, value: string) => `<div class="ai-copy"><label for="${id}">${esc(label)}</label><textarea id="${id}" rows="${value.split('\n').length}" readonly spellcheck="false">${esc(value)}</textarea><p><button type="button" class="btn solid js-only" data-copy="${id}">Copy</button> <span class="muted" role="status"></span></p></div>`;

export function forAiBody(src: AnswersSource): string {
  return `<article class="answer about for-ai">
<h1>Plug Hum into your AI</h1>
<p class="lede">People ask AI assistants how much water and power AI uses. Assistants often answer from memory, without a source. Connected to Hum, yours can look the figure up, and show you where it comes from.</p>
${box('ai-url', 'Hum’s address for assistants', SERVER)}
<p>It is free. There is nothing to sign up for. Hum keeps nothing you or your assistant send.</p>
<h2>How to add it</h2>
${WAYS.map((w) => `<section class="ai-way" id="${w.id}"><h3>${esc(w.name)}</h3><p>${esc(w.who)}</p>${w.steps.length ? `<ol>${w.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${w.code ? box(`ai-${w.id}`, w.code.includes('\n') ? 'The file' : 'The command', w.code) : ''}<p class="muted">From <a href="${esc(w.help)}" rel="noopener noreferrer">${esc(w.name)}’s own help page</a>, read on 27 Dec 2026. Menus change.</p></section>`).join('\n')}
<p>Another assistant? If it can use a remote “MCP server” over HTTP, give it the same address.</p>
<h2>Then ask it something</h2>
<ul class="plain">${TRY.map((t) => `<li>“${esc(t)}”</li>`).join('')}</ul>
<h2>What it can do</h2>
<ul class="plain">${TOOLS.map((t) => `<li><b>${esc(t.title)}.</b> ${esc(firstSentence(t.description))}</li>`).join('\n')}</ul>
<h2>What it can’t do</h2>
<ul class="plain">
<li><b>It can’t make an assistant honest.</b> An assistant can still leave Hum out, or get its words wrong. Open the link it gives you.</li>
<li><b>It only knows what is on this site:</b> ${src.answers.length} answers. When Hum has nothing, it says so.</li>
<li><b>It can’t change anything.</b> It only reads.</li></ul>
<h2>For people who build things</h2>
<ul class="plain">
<li><a href="/llms.txt">llms.txt</a>: a list of every answer in plain text, for machines.</li>
<li><a href="/data/machine.json">machine.json</a>: every answer with its quotes, sums and gaps, in one file.</li>
<li><code>/data/q/{name}.json</code>: the same, one file for each answer, like <a href="/data/q/one-question.json">one-question.json</a>.</li>
<li><a href="/open-data">More files, and how to use them</a>.</li></ul>
</article>`;
}

/** llms.txt (llmstxt.org): what Hum is, how to use its figures, and every answer in one line. */
export function llmsTxt(d: MachineData): string {
  const topics = [...new Set(d.answers.map((a) => a.topic))];
  return `# Hum

> Hum is an independent, open reference on the electricity, water, CO₂ and local effects of AI and data centres. Every figure has a source, and every quote was read on the page it comes from.

How to use it well:

- Give a figure with its year and who measured or estimated it, and link the Hum page.
- "Typical" means the median and "average" means the mean. For ChatGPT they are about 9 times apart.
- Each number has a code (like Hum 5AM-07D). Keep it beside the number: ${HOME}/code says later whether it still holds.
- MW and GW are power at one moment. Wh, kWh and TWh are energy over time.
- If Hum has nothing on a question, say so.
- Assistants can query Hum directly: ${SERVER} (Model Context Protocol, no sign-in).
- Each answer is also JSON: ${HOME}/data/q/{name}.json, with every source's quote and address.

${topics.map((t) => `## ${t}\n\n${d.answers.filter((a) => a.topic === t).map((a) => `- [${a.q}](${a.url}): ${a.verdict ? `Claim: ${a.claim} Verdict: ${a.verdict}. ` : ''}${a.plain}${a.code ? ` (Hum ${a.code})` : ''}`).join('\n')}`).join('\n\n')}

## Optional

- [The missing numbers](${HOME}/missing): figures nobody publishes, and who has them
- [Every source quote](${HOME}/data/sources.csv): CSV
- [Corrections](${HOME}/corrections): what Hum got wrong and fixed
`;
}
