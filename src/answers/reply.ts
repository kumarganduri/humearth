// "Reply to someone who said this", on every claim's page: a message a friend could send, in three tones.
//
//   Hum's openers (WORDS: words only, never a number)  +  whole sentences from the answer itself  +  the link, last
//
//   short    what is right in the claim, then the answer in a sentence or two
//   numbers  the same start, with the figures and who published them
//   asking   a question instead of a correction
//
// Pure strings: build time only. src/reply.ts wakes the box in the browser.

import { answerUrl, endStop, esc, sentencesOf, SITE } from './bits';
import type { Answer, Stamp } from './types';

export type Tone = 'short' | 'numbers' | 'asking';
export const TONES: [tone: Tone, label: string][] = [['short', 'Short and friendly'], ['numbers', 'With the numbers'], ['asking', 'Just asking']];
/** With the link in it. */
export const MAX: Record<Tone, number> = { short: 280, numbers: 600, asking: 400 };
/** The heading on an answer's page that a "Reply" link opens at. */
export const REPLY_ID = 'reply';
export const replyUrl = (slug: string) => `${answerUrl(slug)}#${REPLY_ID}`;

/** A link to that box from a note, a list or a card. What is said aloud names the claim, so a page of them can be told apart. */
export const replyLink = (slug: string, said: string, cls = '') =>
  `<a${cls ? ` class="${cls}"` : ''} href="${replyUrl(slug)}">Reply<span class="sr-only"> to someone who said ${esc(said)}</span></a>`;

type ReplyAnswer = Pick<Answer, 'slug' | 'type' | 'stamp' | 'heard' | 'plain' | 'result' | 'reveal' | 'answer' | 'why'>;

/** One claim's words. `open` and `ask` are Hum's own: no digits, and nothing the answer doesn't say. The lists name
 *  sentences of the answer by how they start, so the sentences themselves are never copied here. */
interface Words { open: string; ask: string; short: string[]; numbers: string[]; asking?: string[] }

export const WORDS: Record<string, Words> = {
  'google-search': {
    open: 'I looked this up. You’re right on average, but not for a typical question.',
    ask: 'Is that for a typical question, or the average?',
    short: ['A typical question uses', 'OpenAI’s average, pulled'],
    numbers: ['The 10 times came', 'In December 2026 OpenAI', 'A typical question, the median', 'The average is 2.9'],
  },
  'bottle-of-water': {
    open: 'I looked this up. That was about an older model.',
    ask: 'Do you know where that comes from?',
    short: ['Not today’s ChatGPT', 'One 2024 estimate'],
    numbers: ['In 2024 the Washington Post', 'The researcher behind it', 'The same researcher now', 'That is about 40'],
  },
  netflix: {
    open: 'I wondered about that too, so I looked it up. It’s the other way round.',
    ask: 'Do you remember where you saw that?',
    short: ['One hour of Netflix'],
    numbers: ['The IEA estimated an hour', 'That’s about 230', 'It’s a rough comparison'],
  },
  flight: {
    open: 'I looked this up. You’re right about a year of heavy AI coding, but not about ordinary chatting.',
    ask: 'Do you mean everyday chatting, or heavy use?',
    short: ['One passenger’s share'],
    numbers: ['A 1,000 km domestic flight', 'A typical question at OpenAI’s median', 'So the flight equals'],
    asking: ['One passenger’s share', 'But a year of heavy'],
  },
  reasoning: {
    open: 'I looked this up, and you’re right.',
    ask: 'Do you know how much more they use?',
    short: ['In tests on open models'],
    numbers: ['In tests on open models', 'When one model was tested', 'ChatGPT is not an open model'],
  },
  'big-tech-emissions': {
    open: 'I looked this up, and you’re right that they’re rising.',
    ask: 'Did it say how much of that is AI?',
    short: ['By their own reports', 'Neither says how much'],
    numbers: ['Google’s emissions counted', 'Amazon’s rose', 'Google and Microsoft don’t say'],
  },
  bills: {
    open: 'I looked this up. It’s true in some places.',
    ask: 'Is that where you live, or everywhere?',
    short: ['On the grid that covers', 'Most places have'],
    numbers: ['The clearest evidence', 'PJM holds auctions', 'Prices in those auctions', 'On the grid that covers', 'These are “what if”'],
  },
  blackouts: {
    open: 'I looked this up, and it’s a fair worry.',
    ask: 'Did it say where?',
    short: ['A real risk in some', 'PJM, the grid operator'],
    numbers: ['PJM, the grid operator', 'When a power line fails', 'In Northern Virginia about', 'That time lights flickered'],
  },
  'can-ai-cut-emissions': {
    open: 'You may be right. I looked this up, and nobody knows yet.',
    ask: 'Has anyone measured that yet?',
    short: ['One forecast says', 'Nobody has measured'],
    numbers: ['The IEA estimates that if', 'That is a scenario', 'The IEA says there is'],
  },
  'drinking-water': {
    open: 'I looked this up, and you’re mostly right, at Google at least.',
    ask: 'Do you know which companies that’s about?',
    short: ['About 81% of the water', 'Some sites run'],
    numbers: ['In 2025, Google’s data centres', 'About 41 billion litres', 'Another 7%', 'It differs from place', 'Microsoft gives a figure'],
    asking: ['About 81% of the water', 'Microsoft gives a figure'],
  },
  'efficiency-rebound': {
    open: 'I looked this up. Better chips do help, but not enough on their own.',
    ask: 'Wouldn’t people just use AI more, though?',
    short: ['Each AI answer uses far less energy than before'],
    numbers: ['Efficiency is improving fast', 'But use grows faster', 'Google processed about 7'],
  },
  'nuclear-restarts': {
    open: 'I looked this up, and the deal is real.',
    ask: 'Do you know which reactor it is?',
    short: ['A reactor there', 'It isn’t running yet; its'],
    numbers: ['Constellation is restarting', 'Constellation says that', 'It isn’t the 1979', 'It isn’t running yet: Constellation'],
  },
  'please-thank-you': {
    open: 'I looked this up. You’re right that each message uses a little electricity.',
    ask: 'Do you know where that number comes from?',
    short: ['A typical one uses', 'The “tens of millions'],
    numbers: ['A separate “thank you”', 'OpenAI says a typical question', 'The “tens of millions'],
    asking: ['The “tens of millions', 'A “thank you” is', 'A typical one uses'],
  },
  'renewable-claims': {
    open: 'I looked this up, and it’s true in one way.',
    ask: 'Is that over a whole year, or every hour?',
    short: ['On paper, over a year', 'Hour by hour, Google’s'],
    numbers: ['A company that says this', 'Google says it did this', 'But clean power isn’t', 'Counted hour by hour'],
  },
  'should-i-stop': {
    open: 'I looked this up. You’re right about the total: it’s big, and growing fast.',
    ask: 'Do you mean one person’s use, or everyone’s together?',
    short: ['Your own share is small'],
    numbers: ['One person’s share', 'A year of typical ChatGPT', 'An average US car', 'At OpenAI’s average, which', 'The total is what’s large'],
    asking: ['Your own share is small', 'The total for everyone'],
  },
  'is-ai-the-reason': {
    open: 'I looked this up, and you’re right: AI is the biggest single reason, though not the only one.',
    ask: 'Do you know how much of the growth is AI?',
    short: ['AI servers make the biggest part'],
    numbers: ['The IEA calls AI', 'In its 2025 forecast to 2030', 'Its newest outlook'],
  },
  'new-gas-plants': {
    open: 'I looked this up, and you’re right, in some places at least.',
    ask: 'Which ones did you hear about?',
    short: ['Louisiana has approved ten', 'Georgia approved a plan'],
    numbers: ['In Louisiana, Entergy asked', 'The customer’s name', 'On 16 December 2026 regulators approved', 'That makes ten', 'How much gas would'],
  },
  'coal-kept-open': {
    open: 'I looked this up. There’s something in it.',
    ask: 'Is that the main reason, or one of several?',
    short: ['Some US coal plants that were due to close are staying'],
    numbers: ['Some US coal plants that were due to close are staying', 'In Georgia, regulators', 'Together they make', 'US emergency orders for coal plants'],
  },
  'delete-emails': {
    open: 'I looked this up. It does save a little water, but far too little to notice.',
    ask: 'Do you know how much water that saves?',
    short: ['Keeping 1,000 photos for a year uses roughly', 'A leaky toilet'],
    numbers: ['Data centres do use water', 'Keeping 1,000 photos for a year uses about 160', 'A leaky loo can waste'],
  },
  'smaller-models': {
    open: 'I looked this up, and there’s something to it.',
    ask: 'Is that still true when the small one thinks for longer?',
    short: ['A smaller model usually', 'But in one test'],
    numbers: ['A smaller model usually', 'In Hugging Face’s tests a', 'With thinking switched on', 'Size matters, but'],
  },
  'heat-reuse': {
    open: 'I looked this up, and it does work in a few places.',
    ask: 'Do you know anywhere that does it?',
    short: ['In one Danish city', 'Across the EU'],
    numbers: ['In Odense, Denmark, heat pumps', 'The engineers planned', 'But in the EU’s first', 'It needs heat pipes'],
  },
  'what-can-i-do': {
    open: 'I looked this up. You’re right about heavy uses like AI video.',
    ask: 'What matters more, do you think: our own use, or what companies build?',
    short: ['Everyday questions are small.', 'The biggest choices'],
    numbers: ['One short AI video clip', 'A whole year of typical', 'The biggest choices'],
  },
  'water-pollution': {
    open: 'I looked this up. There’s something to it.',
    ask: 'Do you know which town it was about?',
    short: ['In Oregon, reporters say', 'Amazon denies adding'],
    numbers: ['Hum found three cases', 'In March 2026 Amazon', 'It denies that it added', 'In Georgia, four families', 'Meta says a study', 'Local officials said drinking'],
  },
  'air-pollution': {
    open: 'I looked this up, and sadly you’re right.',
    ask: 'Did it say how they worked that out?',
    short: ['The newest study estimates', 'It is a computer model'],
    numbers: ['Nobody can point', 'The newest study came out', 'For 2023, it puts', 'An earlier study', 'Both count all', 'Most of this comes'],
  },
  'home-values': {
    open: 'I looked this up, and it can happen.',
    ask: 'Was that about a big one, very close by?',
    short: ['One US study found', 'Others found no loss'],
    numbers: ['A UC Berkeley working paper', 'Prices within a mile', 'Other studies found', 'George Mason University', 'Homes closer to a data centre'],
  },
  'golf-courses': {
    open: 'I looked this up, and you’re right, added up across the US.',
    ask: 'Does that count the water used to make their electricity?',
    short: ['Golf uses about 31', 'Count the water behind'],
    numbers: ['Golf courses there used', 'US data centres used about 17 billion gallons', 'But data centres also need', 'Count both, and golf'],
    asking: ['Golf uses about 31', 'In one town'],
  },
  'everyday-things': {
    open: 'I looked this up. You’re right for ordinary chatting, but not for heavy AI coding.',
    ask: 'Do you mean everyday questions?',
    short: ['The beef in one burger warms'],
    numbers: ['A year of typical ChatGPT', 'At OpenAI’s average, which', 'The beef in one quarter-pound', 'But one heavy user’s year of AI'],
    asking: ['The beef in one burger warms', 'But one heavy user’s year of AI'],
  },
  'heat-island': {
    open: 'I looked this up, and you’re right about the streets close to some big ones.',
    ask: 'Was that right next to one, or for miles around?',
    short: ['Near four big data centres'],
    numbers: ['Researchers at Arizona', 'The air downwind', 'The biggest difference was', 'A claim of 2 °C'],
    asking: ['Near four big data centres', 'A claim of 2 °C'],
  },
};

/** For a claim with no words of its own yet: what its verdict allows, and the start of its plain words. */
const OPEN: Record<Stamp, string> = {
  YES: 'I looked this up, and you’re right.',
  PARTLY: 'I looked this up, and there’s some truth in it.',
  NO: 'I wondered about that too, so I looked it up.',
  'NOBODY KNOWS': 'You may be right. I looked this up, and nobody knows yet.',
};
const ASK = 'Do you know where that comes from?';

const capital = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** Every sentence of the answer a message may use, its plain words first; then what follows a colon, when the opener
 *  has said what comes before it ("Not for ordinary chatting: one passenger’s share…"). */
export function sentencesFor(a: ReplyAnswer): string[] {
  const all = [a.plain, endStop(a.result), a.reveal, a.answer, a.why ?? ''].flatMap(sentencesOf).filter(Boolean);
  return [...all, ...all.filter((s) => s.includes(': ')).map((s) => capital(s.slice(s.indexOf(': ') + 2)))];
}

/** The plain words without the verdict they open with ("Partly.", "Yes, "): the opener has said it, kindly. */
export function withoutVerdict(plain: string): string[] {
  const said = plain.replace(/^(?:Partly|Yes|No|Nobody knows yet)(?:[.,:]\s+)/, '');
  return sentencesOf(capital(said));
}

export function reply(a: ReplyAnswer, tone: Tone, words: Words | undefined = WORDS[a.slug]): string {
  const link = SITE + answerUrl(a.slug), yes = a.stamp === 'YES';
  const start = tone === 'asking'
    ? `${words?.ask ?? ASK} ${yes ? 'I looked it up, and I think you’re right.' : 'I looked it up and found this:'}`
    : words?.open ?? OPEN[a.stamp!];
  const end = { short: 'Here’s where I read it:', numbers: 'The sources are all on Hum:', asking: yes ? 'Here’s where I read it:' : 'Does that fit with what you’ve heard?' }[tone];
  const all = sentencesFor(a);
  const named = (words && (tone === 'asking' ? words.asking ?? words.short : words[tone])) ?? [];
  const picked = named.map((s) => all.find((x) => x.startsWith(s))).filter((s) => s !== undefined);
  const write = (body: string[]) => `${[start, ...body].join(' ')}${tone === 'numbers' ? '\n\n' : ' '}${end} ${link}`;
  if (picked.length) return write(picked);
  // As many whole sentences as fit, one at least.
  const plain = withoutVerdict(a.plain);
  let n = 1;
  while (n < plain.length && write(plain.slice(0, n + 1)).length <= MAX[tone]) n++;
  return write(plain.slice(0, n));
}

/** On a claim's page, above "Send this answer" ('' on any other answer). With scripts off: the short message, to copy by hand. */
export function replySection(a: ReplyAnswer): string {
  if (a.type !== 'claim' || !a.stamp || !a.heard) return '';
  const first = reply(a, 'short');
  return `<section class="reply no-print" aria-labelledby="${REPLY_ID}"><h2 id="${REPLY_ID}" tabindex="-1">Reply to someone who said this</h2>
<p class="muted">A friendly message to send in a chat, with the link to the sources.</p>
<div class="js-only"><fieldset class="rp-tones"><legend class="sr-only">How should it sound?</legend>${TONES.map(([t, label]) => `<label><input type="radio" name="tone" value="${t}"${t === 'short' ? ' checked' : ''} data-text="${esc(reply(a, t))}" autocomplete="off"><span>${label}</span></label>`).join('')}</fieldset>
<label class="rp-label" for="rp-text">Your message. You can change any word.</label><textarea id="rp-text" rows="6" autocomplete="off">${esc(first)}</textarea>
<p class="sr-only" id="rp-say" role="status"></p>
<div class="rp-ask" id="rp-ask" hidden><p>You changed the message yourself, so Hum left your words alone.</p><div class="rp-do"><button type="button" class="btn" id="rp-new">Replace it</button><button type="button" class="btn quiet" id="rp-keep">Keep my message</button></div></div>
<div class="rp-do"><button type="button" class="btn solid" id="rp-copy">Copy</button><button type="button" class="btn" id="rp-share" hidden>Share</button><span class="muted" id="rp-done" role="status"></span></div></div>
<noscript><p class="rp-plain">${esc(first)}</p></noscript></section>`;
}
