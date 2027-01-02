// Link-preview cards (1200 x 630) for the generated pages that aren't answers: /quiz, /convert, /claims and the rest.
// Pure SVG strings; scripts/build-og.ts renders them to dist/og/{name}.png. Every count comes from
// answers.source.json and every converted figure from the converter itself, so a card can't disagree with its page.
//
//   quiz     a real claim with the four choices, no verdict given away
//   claims   how many claims got each verdict
//   convert  the page's own opening example, in homes and shares
//   others   headline, one figure, one line
//
// The card fonts have no subscript two: `cardText` draws the 2 of CO₂ small and low.

import { esc } from '../present/format';
import { START, amountText, isPower, lines, toWh } from './convert';
import { checkedClaims, VERDICT_ORDER } from './extra';
import { cardText, wrap, wrapEven } from './og';
import { QUIZ_SIZE } from './pure';
import { CLAIM_CHOICES, topicSlug } from './render';
import { START_SIZE } from './planned';
import { PLACES, shareOf, type Place } from './places';
import type { AnswersSource, Category, Stamp } from './types';

const C = { night: '#0B0D12', surface: '#161A23', text: '#F2EBDD', muted: '#9BA1AD', ai: '#FFF1C9', dc: '#FFA630', rule: '#2A3038' };
/** The front door's stamp colours (.s-no, .s-partly, .s-yes, .s-nobody in src/front.css). */
const VERDICT_COLOUR: Record<Stamp, string> = { NO: '#FF6B5B', PARTLY: '#FFA630', YES: '#5FBF8F', 'NOBODY KNOWS': '#FFF1C9' };

/** The claim on the quiz's card. Its verdict is not shown. */
export const QUIZ_CARD_CLAIM = 'bottle-of-water';

export const CARD_PAGES = ['guess', 'read', 'anywhere', 'missing', 'for-ai', 'night', 'forecasts', 'states', 'europe', 'traced', 'code', 'where', 'witness', 'promises', 'lighter', 'quiz', 'convert', 'claims', 'in-brief', 'sums', 'glossary', 'topics', 'new', 'near-a-data-centre', 'place', 'planned', 'letter', 'for-teachers', 'press', 'open-data', 'corrections', 'about', 'today'] as const;
export type CardPage = (typeof CARD_PAGES)[number];

const serif = (x: number, y: number, size: number, s: string) => `<text x="${x}" y="${y}" font-family="Instrument Serif" font-size="${size}" fill="${C.text}">${cardText(s)}</text>`;
const body = (x: number, y: number, size: number, s: string, fill = C.muted, weight = 400) => `<text x="${x}" y="${y}" font-family="Atkinson Hyperlegible Next" font-weight="${weight}" font-size="${size}" fill="${fill}">${cardText(s)}</text>`;
const mono = (x: number, y: number, size: number, s: string, fill = C.dc) => `<text x="${x}" y="${y}" font-family="Atkinson Hyperlegible Mono" font-weight="600" font-size="${size}" fill="${fill}">${cardText(s)}</text>`;

/** What a plain card says. */
function words(page: Exclude<CardPage, 'guess' | 'quiz' | 'convert' | 'claims'>, src: AnswersSource): Words {
  const n = src.answers.length, sums = Object.keys(src.calcs).length;
  switch (page) {
    case 'read': return { headline: ['Paste a news story.', 'Hum reads it with you.'], figure: 'Claims, sizes, jargon', caption: 'What has been checked, and how big the numbers are. The text stays with you' };
    case 'missing': return { headline: ['The missing numbers.', 'You can ask for them.'], figure: `${(src.missing?.numbers ?? []).filter((m) => m.status === 'open').length} to ask for`, caption: 'Who has each one, and the request, ready to send' };
    case 'promises': return { headline: ['Promises, with dates.'], figure: `${(src.promises ?? []).length} dates written down`, caption: 'Who said what would happen, by when, and what happened when the day came' };
    case 'where': return { headline: ['Show me where', 'it says that.'], figure: 'Paste an AI’s answer', caption: 'Every claim opens its source at the words. Nothing leaves your browser' };
    case 'code': return { headline: ['Does this number', 'still hold?'], figure: 'Type in its code', caption: 'Every number of Hum’s has one, like the lot number on a box of medicine' };
    case 'forecasts': return { headline: ['Forecasts, marked.'], figure: 'Said, and came', caption: 'What people said data centres would use by a year that has come' };
    case 'states': { const top = Math.max(...Object.values(src.states!.rows).flatMap((r) => { const [a, b] = (r.chart ?? '').split(' ').map(Number); return b === undefined ? [] : [(a! + b) / 2]; })); return { headline: ['Data centres in', 'your US state.'], figure: `Under 1% to ${Math.round(top)}%`, caption: 'Their share of each state’s electricity in 2024, by EPRI’s estimates. Find yours' }; }
    case 'europe': { const n = Object.values(src.europe!.rows).filter((r) => r.secret?.includes(src.europe!.year)).length; return { headline: ['Data centres in Europe,', 'country by country.'], figure: `${n} keep it secret`, caption: 'Each country’s share of its electricity, by the figure it gave the EU' }; }
    case 'traced': return { headline: ['Where did that', 'number come from?'], figure: `${(src.traces ?? []).length} figures, traced back`, caption: 'Who said it first, what they measured, and how it changed on the way' };
    case 'night': return { headline: ['What never sleeps.'], figure: 'Four in the morning', caption: 'The electricity a place uses when almost everything is off, year by year' };
    case 'witness': return { headline: ['What the sources said,', 'and when.'], figure: 'Try to cheat it', caption: 'A record that can only grow, checked in your own browser' };
    case 'for-ai': return { headline: ['Plug Hum into your AI.'], figure: `${n} answers with sources`, caption: 'For Claude, ChatGPT and other assistants. Free, no sign-up' };
    case 'lighter': return { headline: ['Use AI with less energy.', 'Settings and habits.'], figure: 'Settings to copy', caption: 'For ChatGPT and for coding agents. Every tip has its source' };
    case 'anywhere': return { headline: ['Hum on any page.', 'One button for the news.'], figure: 'Press it on a story', caption: 'It opens in Hum with notes beside it. The text stays in your browser' };
    case 'in-brief': return { headline: ['Every answer,', 'in plain words.'], figure: `${n} answers, one page`, caption: "AI’s electricity, water and CO₂, with no units to decode" };
    case 'sums': return { headline: ["Check Hum’s sums."], figure: `${sums} sums, all shown`, caption: 'Each with arithmetic you can type into a calculator' };
    case 'glossary': return { headline: ['MW, TWh, PUE, inference:', 'what do they mean?'], figure: `${src.glossary?.length ?? 0} terms, in plain words`, caption: 'The words and units in reports about AI and data centres' };
    case 'topics': return { headline: ["AI’s electricity, water", 'and CO₂: straight answers.'], figure: `${n} reviewed answers`, caption: 'By topic, every number sourced' };
    case 'new': return { headline: ["What’s new on Hum."], figure: `${n} answers so far`, caption: 'Newest first, with a feed to follow' };
    case 'near-a-data-centre': return { headline: ['A data centre is', 'planned near you?'], figure: 'Noise, water, bills, jobs', caption: 'What is known, what is not, and every source' };
    case 'place': return { headline: ['Data centres', 'in your place.'], figure: `${PLACES.length} places, a page each`, caption: 'Countries, US states and a county: what is known, what is not, and what you can do' };
    case 'planned': {
      const home = lines(toWh(START_SIZE), src.ladder).find((l) => l.key === 'home')!;
      return { headline: ['How big is the data', 'centre planned near you?'], figure: `${amountText(START_SIZE)}: ${home.big} ${home.rest}`, caption: 'At full power all year, a ceiling. What is known, and what to ask' };
    }
    case 'letter': return { headline: ['Write to the people', 'who decide.'], figure: 'A letter in three taps', caption: 'To your council, your electricity company or an AI company. Questions, and sourced facts' };
    case 'for-teachers': return { headline: ['Teach a class to check', 'a claim at its source.'], figure: 'One lesson, free to print', caption: "Using what people say about AI’s electricity, water and CO₂" };
    case 'press': return { headline: ['For journalists:', 'the numbers and sources.'], figure: `${checkedClaims(src).length} checked claims`, caption: "On AI’s electricity, water and CO₂, and how to quote Hum" };
    case 'open-data': return { headline: ["Use Hum’s data.", 'It is free.'], figure: `${n} answers, ${sums} sums`, caption: 'And every quote behind them, with its link and check date' };
    case 'about': return { headline: ['Who makes Hum,', 'and who pays for it?'], figure: 'No company funds it', caption: 'Independent and open source' };
    case 'today': return { headline: ['One question a day.', 'Guess before you look.'], figure: 'Then see the sources', caption: 'On AI’s electricity, water and CO₂' };
    case 'corrections': return { headline: ['What Hum got wrong,', 'and fixed.'], figure: 'Every correction, listed', caption: 'The day, what was wrong, and what the site says now' };
  }
}

/** One card's parts: what is drawn, and the same thing in words for people who can't see the picture. */
function card(page: CardPage, src: AnswersSource): { art: string; alt: string } {
  if (page === 'guess') {
    // A phone charge as the ring and a question mark in it: the card asks, and gives nothing away.
    return {
      art: `${['How much electricity', 'does one ChatGPT', 'question use?'].map((l, i) => serif(72, 186 + i * 74, 72, l)).join('')}${body(72, 392, 32, 'The ring is one full phone charge.')}${body(72, 434, 32, 'How much of it would one question fill?')}${mono(72, 504, 42, 'Three guesses')}<circle cx="930" cy="300" r="180" fill="none" stroke="#7D93B5" stroke-width="3"/><text x="930" y="322" text-anchor="middle" font-family="Instrument Serif" font-size="120" fill="${C.ai}">?</text>`,
      alt: 'Three guesses: how much electricity does one ChatGPT question use? A ring the size of one full phone charge, with a question mark inside.',
    };
  }
  if (page === 'quiz') {
    const heard = src.answers.find((a) => a.slug === QUIZ_CARD_CLAIM)!.heard!;
    const claim = wrap(heard, 36).slice(0, 3);
    const y = 268 + claim.length * 66;
    let x = 72;
    const choices = CLAIM_CHOICES.map(([, label]) => {
      const w = Math.round(48 + [...label].reduce((t, ch) => t + (/[rtlfi ]/.test(ch) ? 10 : 17), 0)), at = x;
      x += w + 18;
      return `<rect x="${at}" y="${y - 40}" width="${w}" height="64" rx="6" fill="none" stroke="${C.dc}" stroke-width="2.5"/><text x="${at + w / 2}" y="${y + 2}" text-anchor="middle" font-family="Atkinson Hyperlegible Next" font-weight="700" font-size="28" fill="${C.dc}">${esc(label)}</text>`;
    }).join('');
    return {
      art: `${body(72, 184, 28, 'Have you heard this one?')}${claim.map((l, i) => serif(72, 256 + i * 66, 60, l)).join('')}${choices}${body(72, y + 74, 28, `${QUIZ_SIZE} guesses. How many can you get?`, C.text, 700)}`,
      alt: `Hum’s quiz: ${QUIZ_SIZE} guesses. ${heard} True, partly true, false, or nobody knows?`,
    };
  }
  if (page === 'claims') {
    const all = checkedClaims(src);
    const rows = VERDICT_ORDER.map(([stamp, label]) => ({ stamp, label, n: all.filter((a) => a.stamp === stamp).length })).filter((r) => r.n);
    const size = Math.min(34, Math.floor(700 / Math.max(...rows.map((r) => r.n)) - 8));
    return {
      art: `${serif(72, 206, 66, `${all.length} claims about AI, checked.`)}${rows.map((r, i) => {
        const y = 288 + i * 64;
        return `${body(72, y, 30, r.label, C.text, 700)}${mono(r.n > 9 ? 300 : 320, y, 34, String(r.n), VERDICT_COLOUR[r.stamp])}${Array.from({ length: r.n }, (_, k) => `<rect x="${372 + k * (size + 8)}" y="${y - 28}" width="${size}" height="${size}" rx="3" fill="${VERDICT_COLOUR[r.stamp]}"/>`).join('')}`;
      }).join('')}`,
      alt: `${all.length} claims about AI’s electricity, water and CO₂, checked: ${rows.map((r) => `${r.n} ${r.label.toLowerCase()}`).join(', ')}.`,
    };
  }
  if (page === 'convert') {
    const shown = lines(toWh(START), src.ladder).filter((l) => ['home', 'ai', 'all'].includes(l.key));
    const what: Record<string, string> = { ai: 'of AI’s yearly electricity', all: 'of all the world’s data centres' };
    const row = shown.map((l) => ({ big: l.big, rest: what[l.key] ?? l.rest }));
    return {
      art: `${serif(72, 206, 66, `What does “${amountText(START)}” mean?`)}${row.map((r, i) => `${mono(72, 292 + i * 66, 44, r.big)}${body(330, 290 + i * 66, 30, r.rest, C.text)}`).join('')}${body(72, 292 + row.length * 66 - 4, 30, isPower(START.u) ? 'At full power every hour of a year: a ceiling. Now try your own number.' : 'Now try your own number.')}`,
      alt: `What does ${amountText(START)} mean? At full power for a year, about ${row.map((r) => `${r.big} ${r.rest}`).join(', ')}.`,
    };
  }
  return plain(words(page, src));
}

interface Words { /** What the card is about, when the headline alone doesn't say ("Near you"). */ lead?: string; headline: string[]; figure: string; caption: string | string[] }
function plain(w: Words): { art: string; alt: string } {
  const top = w.lead ? 244 : 220;
  const figY = top + (w.headline.length - 1) * 74 + 96;
  const caption = Array.isArray(w.caption) ? w.caption : wrapEven(w.caption, 66);
  const words = Array.isArray(w.caption) ? w.caption.join(' ') : w.caption;
  return {
    art: `${w.lead ? body(72, 172, 32, w.lead) : ''}${w.headline.map((l, i) => serif(72, top + i * 74, 74, l)).join('')}${mono(72, figY, 46, w.figure)}${caption.map((l, i) => body(72, figY + 56 + i * 42, 32, l)).join('')}`,
    alt: `${w.lead ? `${w.lead}: ` : ''}${w.headline.join(' ')}${/[.?!]$/.test(w.headline.at(-1)!) ? '' : '.'} ${w.figure}. ${words}`.replace(/([^.?!])$/, '$1.'),
  };
}

const frame = (art: string, path: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="${C.night}"/>
${serif(72, 96, 52, 'Hum')}
${art}
<line x1="72" y1="548" x2="1128" y2="548" stroke="${C.rule}" stroke-width="2"/>
${body(72, 594, 26, `humearth.org/${path} · every number sourced`, C.muted, 700)}
</svg>`;

export const pageCardSvg = (page: CardPage, src: AnswersSource) => frame(card(page, src).art, page);

/** The two fields pageShell needs for a page that has its own card. */
export const pageCard = (page: CardPage, src: AnswersSource) => ({ ogImage: `/og/${page}.png`, ogAlt: card(page, src).alt });

/** A topic page's card: its name, how many answers it has, and the first questions in it that fit on a line. */
function topicWords(cat: Category, src: AnswersSource): Words {
  const list = src.answers.filter((a) => a.cat === cat);
  return { lead: 'AI and data centres', headline: wrap(cat, 28), figure: `${list.length} reviewed ${list.length === 1 ? 'answer' : 'answers'}`, caption: list.map((a) => a.q).filter((q) => q.length <= 68).slice(0, 3) };
}
export const topicCardSvg = (cat: Category, src: AnswersSource) => frame(plain(topicWords(cat, src)).art, `topics/${topicSlug(cat)}`);
export const topicCard = (cat: Category, src: AnswersSource) => ({ ogImage: `/og/topics/${topicSlug(cat)}.png`, ogAlt: plain(topicWords(cat, src)).alt });

/** A place's card: its share of electricity where Hum has one, else what its opening answer is about, and the opening answer's result. */
function placeWords(p: Place, src: AnswersSource): Words {
  const s = shareOf(p, src);
  return { lead: 'Data centres', headline: wrap(p.where, 30), figure: s ? `${s.text} of electricity, ${s.year}` : `${p.lead}: what is known`, caption: src.answers.find((a) => a.slug === p.main)!.result };
}
export const placeCardSvg = (p: Place, src: AnswersSource) => frame(plain(placeWords(p, src)).art, `place/${p.slug}`);
export const placeCard = (p: Place, src: AnswersSource) => ({ ogImage: `/og/place/${p.slug}.png`, ogAlt: plain(placeWords(p, src)).alt });
