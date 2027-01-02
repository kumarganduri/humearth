// /letter ("Write to the people who decide"): three choices, then a short, polite letter to edit, copy, email or print.
// Pure (no DOM): the build prebuilds the page and src/letter.ts redraws the letter as the visitor chooses.
//
//   who + what matters + (place, project, size, name) ──► letter() ──► subject + plain text
//   facts ──► the `plain` line of answers Hum already has (never retyped), each with its link
//   size  ──► the converter's own sum, as on /planned
//
// The letter asks. It doesn't demand or accuse, and it speaks only for the person who signs it. Nothing typed here is
// sent, stored or put in the address.

import { amountText, lines, toWh, type Amount } from './convert';
import { plannedData, QUESTIONS, readSize, SIZE_UNITS, sizeProblem, sizeUrl } from './planned';
import { homeFor, type LocalHome } from './pure';
import { answerUrl, esc, homesData, sentencesOf, SITE } from './bits';
import type { AnswersSource, Rung } from './types';

export const LETTER_PATH = '/letter';

export type To = 'council' | 'power' | 'ai';
export interface Fact { text: string; url: string }
/** `key`: "council.bills", or "council.bills@ireland" for a place with an answer of its own. */
export interface LetterData { rungs: Rung[]; facts: Record<string, Fact[]> }
export interface Choices { to: To; about: string[]; running?: boolean; place?: string; project?: string; size?: Amount | null; name?: string }

/** One of /planned's own questions, so the two pages can't drift apart. */
function same(start: string): string {
  const q = QUESTIONS.find((x) => x.startsWith(start));
  if (!q) throw new Error(`/letter: /planned no longer asks "${start}…"`);
  return q;
}

/** Where a fact comes from: an answer, what it is about in a few words, and whether its first sentence is only a verdict ("Partly."). */
interface From { slug: string; lead: string; skip?: 1; /** its sentences, when they aren't the plain line */ of?: (a: AnswersSource['answers'][number]) => string }
interface Topic { key: string; label: string; ask: (running: boolean) => string[]; facts: From[] }

export const TOPICS: Record<To, Topic[]> = {
  council: [
    { key: 'electricity', label: 'Electricity and the grid', facts: [{ slug: 'big-data-centre', lead: 'How much one uses' }],
      ask: (r) => (r ? ['How much electricity does it use in a year, not only at full power?', 'Where does that electricity come from?'] : ['How much electricity is it expected to use in a year, not only at full power?', same('Where will that electricity')]) },
    { key: 'bills', label: 'Electricity bills', facts: [{ slug: 'bills', lead: 'Bills', skip: 1 }],
      ask: (r) => [r ? 'Who pays for the power lines and substations it needs? Does any of that cost reach home bills?' : same('Who pays for new power lines')] },
    { key: 'water', label: 'Water', facts: [{ slug: 'drinking-water', lead: 'Water', skip: 1 }],
      ask: (r) => (r ? ['Where does its cooling water come from? Is it drinking water?', 'How much water does it take on the hottest day?'] : ['Where will the cooling water come from? Is it drinking water?', 'How much water will it take on the hottest day?']) },
    { key: 'noise', label: 'Noise at night', facts: [{ slug: 'data-centre-noise', lead: 'Noise' }],
      ask: (r) => [same('What is the noise limit'), ...(r ? ['Has the noise been measured there?'] : [])] },
    { key: 'generators', label: 'Backup generators and air', facts: [{ slug: 'backup-generators', lead: 'Backup generators', skip: 1 }],
      ask: (r) => (r ? ['How often are the backup generators tested, and at what time of day? What fuel do they burn?', 'Does anyone measure the air nearby?'] : [same('How often will the backup generators'), 'Will anyone measure the air nearby?']) },
    { key: 'jobs', label: 'Jobs and tax', facts: [{ slug: 'jobs', lead: 'Permanent jobs' }, { slug: 'loudoun', lead: 'Tax, in one US county' }],
      ask: (r) => [r ? 'How many permanent jobs are there, and how much local tax does the company pay?' : 'How many permanent jobs will there be, and how much local tax will the company pay? Is that in writing?'] },
    { key: 'homes', label: 'Home values', facts: [{ slug: 'home-values', lead: 'Home prices', skip: 1 }],
      ask: (r) => [r ? 'Has anyone studied what it has done to the price of homes nearby?' : 'Has anyone studied what it could do to the price of homes nearby?'] },
    { key: 'publish', label: 'Figures published every year', facts: [{ slug: 'uk', lead: 'Data centres’ share of electricity' }],
      ask: (r) => [r ? 'Are its electricity and water use published every year, so people can check? If not, could they be?' : 'Will its electricity and water use be published every year, so people can check?'] },
  ],
  power: [
    { key: 'bills', label: 'Electricity bills', facts: [{ slug: 'bills', lead: 'Bills', skip: 1 }],
      ask: () => ['Who pays for the new power lines and substations that data centres need? Who pays if a project shrinks or leaves?', 'How much of a home’s bill, if any, comes from serving data centres?'] },
    { key: 'grid', label: 'Enough electricity for everyone', facts: [{ slug: 'blackouts', lead: 'Power cuts and data centres', skip: 1 }],
      ask: () => ['How much more electricity do you expect data centres to need in the next few years?', 'On the days when demand is highest, do data centres use less?'] },
    { key: 'source', label: 'Where the power comes from', facts: [{ slug: 'power-mix', lead: 'Power for data centres' }],
      ask: () => ['Will data centres need new power plants? What kind, and where?'] },
    { key: 'publish', label: 'Figures published every year', facts: [{ slug: 'uk', lead: 'Data centres’ share of electricity' }],
      ask: () => ['Could you publish, every year, how much electricity data centres use in your area and what they pay towards the grid?'] },
  ],
  ai: [
    { key: 'use', label: 'Figures for each model and each kind of use', facts: [{ slug: 'one-question', lead: 'ChatGPT' }],
      ask: () => ['How much electricity and water does one request use, and how much CO₂ does it cause? Could you say so for each model and each kind of use, such as text, pictures, video and coding?', 'What is the typical (median) figure, and what is the average?'] },
    { key: 'checked', label: 'How it was measured, and who checked it', facts: [{ slug: 'one-question', lead: 'Checks so far', of: (a) => sentencesOf(a.dontknow[0]!).slice(0, 2).join(' ') }],
      ask: () => ['How were the figures measured, and what was left out?', 'Could someone outside the company check them, and see the data?'] },
    { key: 'training', label: 'Training new models', facts: [{ slug: 'training-vs-using', lead: 'Which uses more electricity, training or use' }],
      ask: () => ['How much electricity and water does it take to train each model?'] },
    { key: 'sites', label: 'Each data centre, every year', facts: [{ slug: 'drinking-water', lead: 'Water', skip: 1 }],
      ask: () => ['How much electricity and water does each of your data centres use in a year?'] },
  ],
};
/** Ticked when the page opens. */
export const START_ABOUT: Record<To, string[]> = { council: ['water', 'noise'], power: ['bills', 'grid'], ai: ['use', 'checked'] };
/** With nothing ticked it is still a letter: one open question. */
const OPEN: Record<To, string> = {
  council: 'What is known so far about what it means for the people who live nearby?',
  power: 'What do data centres change for homes in your area, and what do they pay towards the grid?',
  ai: 'Could you publish figures for the electricity, water and CO₂ behind your AI models?',
};

export const WHO: [To, name: string, about: string, find: string][] = [
  ['council', 'Your council or planning board', 'About a data centre that is planned or already there', 'To find the address, search for the name of your town, city or county with the word “planning”.'],
  ['power', 'Your electricity company or its regulator', 'About bills and the grid', 'Your electricity company’s address is on your bill; for the regulator, search for your country or state with the words “energy regulator”.'],
  ['ai', 'An AI company', 'Asking it to publish its figures', 'To find the address, look for “Contact” at the bottom of the company’s own website.'],
];

/** At most this many facts: it is a letter, not a report. */
export const MAX_FACTS = 2;

/* ---------- places with an answer of their own ---------- */

/** The place has to end with the name ("Pune, India"), so that Oregon, Ohio isn't taken for the state. */
const ends = (names: string, short = 'no short form') => new RegExp(`(?:^|[\\s,])(?:${names})(?:,? (?:USA?|United States))?$|, ${short}$`, 'i');
const PLACES: [id: string, is: RegExp, not?: RegExp][] = [
  ['ireland', ends('ireland'), /northern ireland/i], ['uk', ends('england|scotland|wales|great britain|united kingdom|uk'), /new (england|south wales)/i], ['india', ends('india')],
  ['virginia', ends('virginia', 'VA'), /west virginia/i], ['texas', ends('texas', 'TX')], ['oregon', ends('oregon', 'OR')], ['phoenix', ends('phoenix|phoenix, arizona|phoenix, az')],
  ['canada', ends('canada')], ['australia', ends('australia')], ['germany', ends('germany')], ['spain', ends('spain'), /port of spain/i], ['singapore', ends('singapore')], ['brazil', ends('brazil')],
  ['uae', ends('uae|united arab emirates')], ['queretaro', ends('quer[eé]taro|quer[eé]taro, mexico')], ['georgia', /(?:^|[\s,])georgia,? (?:USA?|United States)$|, GA$/i], // Georgia is a country too
  ['ohio', ends('ohio', 'OH')], ['michigan', ends('michigan', 'MI')], ['indiana', ends('indiana|indianapolis', 'IN')], ['new-york', ends('new york|new york state', 'NY')], ['new-mexico', ends('new mexico', 'NM')], ['illinois', ends('illinois|chicago', 'IL')], ['north-carolina', ends('north carolina', 'NC')], ['iowa', ends('iowa|des moines', 'IA')], ['nebraska', ends('nebraska|omaha', 'NE')], ['nevada', ends('nevada|las vegas|reno', 'NV')], ['pennsylvania', ends('pennsylvania|philadelphia|pittsburgh', 'PA')], ['california', ends('california', 'CA'), /baja california/i], ['louisiana', ends('louisiana', 'LA')], ['chile', ends('chile')], ['south-africa', ends('south africa')],
  ['china', ends('china')], ['japan', ends('japan')], ['france', ends('france')], ['netherlands', ends('netherlands|holland')], ['sweden', ends('sweden')], ['norway', ends('norway')], ['denmark', ends('denmark')], ['finland', ends('finland')], ['italy', ends('italy')], ['poland', ends('poland')], ['belgium', ends('belgium')], ['south-korea', ends('south korea')], ['thailand', ends('thailand')], ['johor', ends('johor|johor, malaysia')], ['malaysia', ends('malaysia')],
];
export const placeId = (place = '') => { const p = tidy(place); return PLACES.find(([, is, not]) => is.test(p) && !not?.test(p))?.[0] ?? ''; };
const LOCAL: Record<string, From> = {
  'council.bills@ireland': { slug: 'ireland-bills', lead: 'Bills in Ireland', skip: 1 }, 'power.bills@ireland': { slug: 'ireland-bills', lead: 'Bills in Ireland', skip: 1 },
  'council.bills@uk': { slug: 'uk-bills', lead: 'Bills in Great Britain' }, 'power.bills@uk': { slug: 'uk-bills', lead: 'Bills in Great Britain' },
  'council.water@phoenix': { slug: 'phoenix-water', lead: 'Water around Phoenix', skip: 1 },
  'council.bills@georgia': { slug: 'georgia-bills', lead: 'Bills in Georgia' }, 'power.bills@georgia': { slug: 'georgia-bills', lead: 'Bills in Georgia' },
  'council.water@queretaro': { slug: 'queretaro', lead: 'Water and power in Querétaro' },
  'council.water@india': { slug: 'india-water', lead: 'The water data centres use in India' },
  'council.water@netherlands': { slug: 'netherlands-water', lead: 'Drinking water in the Netherlands' },
  'council.water@chile': { slug: 'chile', lead: 'The water data centres use in Santiago' },
  'council.water@johor': { slug: 'johor-water', lead: 'Water in Johor', skip: 1 },
  'council.bills@louisiana': { slug: 'louisiana', lead: 'Meta’s site in Louisiana' }, 'power.bills@louisiana': { slug: 'louisiana', lead: 'Meta’s site in Louisiana' },
  'council.electricity@south-africa': { slug: 'south-africa', lead: 'Load shedding in South Africa', skip: 1 },
  'power.grid@south-africa': { slug: 'south-africa', lead: 'Load shedding in South Africa', skip: 1 },
  'council.electricity@uae': { slug: 'uae', lead: 'What data centres use in the UAE' },
  'council.electricity@india': { slug: 'india', lead: 'What data centres use in India' },
  ...Object.fromEntries((['ireland', 'uk', 'virginia', 'texas', 'oregon', 'canada', 'australia', 'germany', 'spain', 'singapore', 'brazil', 'ohio', 'new-york', 'new-mexico', 'illinois', 'pennsylvania', 'north-carolina', 'iowa', 'nebraska', 'nevada', 'michigan', 'indiana', 'california', 'china', 'japan', 'malaysia', 'france', 'netherlands', 'sweden', 'norway', 'denmark', 'finland', 'italy', 'poland', 'belgium', 'south-korea', 'thailand'] as const).map((id) => [`council.electricity@${id}`, { slug: id, lead: '' }])),
};

/* ---------- a letter that starts with a place ---------- */

/** "/letter#place=Ireland". After the #, so browsers never send it to a server. */
export const letterHash = (place: string) => `#place=${encodeURIComponent(place)}`;
/** The place a link carries, or '' when it carries none, or something that isn't a place's name. */
export function placeFromHash(hash: string): string {
  const m = /^#place=([^&]*)/.exec(hash);
  if (!m) return '';
  try {
    const p = tidy(decodeURIComponent(m[1]!.replace(/\+/g, ' ')));
    return /^\p{L}[\p{L}\p{M} ,.’'()-]*$/u.test(p) ? p : '';
  } catch { return ''; }
}
/** What to tick for a place: what Hum has a fact on there, then the usual two, so there are always at least two. */
export function aboutFor(to: To, place: string, d: Pick<LetterData, 'facts'>): string[] {
  const id = placeId(place), own = id ? TOPICS[to].map((t) => t.key).filter((k) => d.facts[`${to}.${k}@${id}`]) : [];
  return [...own, ...START_ABOUT[to].filter((k) => !own.includes(k)).slice(0, Math.max(0, 2 - own.length))];
}
export const hasLocalFacts = (place: string, d: Pick<LetterData, 'facts'>) => { const id = placeId(place); return !!id && Object.keys(d.facts).some((k) => k.endsWith(`@${id}`)); };

/* ---------- facts, from the data ---------- */

/** "About 23%…" after a colon: small first letter, unless it is a name. */
const small = (s: string) => (/^(Hum|OpenAI|Google|Meta|[A-Z]{2})\b/.test(s) ? s : s.replace(/^./, (c) => c.toLowerCase()));

function factOf(f: From, src: AnswersSource): Fact {
  const a = src.answers.find((x) => x.slug === f.slug);
  if (!a) throw new Error(`/letter: no answer "${f.slug}"`);
  // "How much of Ireland’s electricity do data centres use?" ──► "Share of Ireland’s electricity used by data centres"
  const lead = f.lead || a.q.replace(/^How much of (.+) electricity do data centres use\?$/, 'Share of $1 electricity used by data centres');
  const said = f.of ? f.of(a) : sentencesOf(a.plain).slice(f.skip ?? 0).join(' ');
  return { text: `${lead}: ${small(said)}`, url: SITE + answerUrl(a.slug) };
}

export function letterData(src: AnswersSource): LetterData {
  const facts: Record<string, Fact[]> = {};
  for (const to of Object.keys(TOPICS) as To[]) for (const t of TOPICS[to]) facts[`${to}.${t.key}`] = t.facts.map((f) => factOf(f, src));
  for (const [key, f] of Object.entries(LOCAL)) facts[key] = [factOf(f, src)];
  return { rungs: plannedData(src).rungs, facts };
}

/** What some AI companies have published. No figures here; the test checks that Hum's answers say each part. */
const PUBLISHED = 'OpenAI and Google have published figures for a typical question, and Mistral AI for an answer from its assistant.';

/* ---------- the letter ---------- */

export const MAX_FIELD = 80;
/** What someone typed, on one line. */
export const tidy = (s = '') => s.replace(/\s+/g, ' ').trim().replace(/[.,;]+$/, '').slice(0, MAX_FIELD).trim();
const inPlace = (place: string) => (!place ? ' near me' : /^(in|near|at|on|outside) /i.test(place) ? ` ${place}` : ` in ${place}`);
export const NO_NAME = '[Your name]';

/** "the 300 MW data centre planned in Springfield" */
function site(c: Choices, where = inPlace(tidy(c.place))): string {
  const project = tidy(c.project);
  return `${project ? `${project}, ` : ''}the ${c.size ? `${amountText(c.size)} ` : ''}data centre${c.running ? '' : ' planned'}${where}`;
}

/** Whose homes a councillor would count in: those of the place typed. Null is the United States (the yardstick without a
 *  country of its own), undefined a place Hum can't tell, where the browser's country is the better guess. */
const AT: [region: string | null, name: RegExp][] = [
  ['GB', /\b(?:northern ireland|england|scotland|wales|u\.?k\.?|united kingdom|(?:great )?britain)\b/i], ['IE', /\b(?:ireland|dublin)\b/i], ['DE', /\b(?:germany|deutschland)\b/i], ['FR', /\bfrance\b/i], ['ES', /\b(?:spain|españa)/i], ['IN', /\bindia\b/i], ['CA', /\b(?:canada|ontario|qu[eé]bec|alberta|british columbia)\b/i], ['BR', /\bbra[sz]il\b/i],
  [null, /\b(?:usa|u\.s\.a?\.?|united states|alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new (?:hampshire|jersey|mexico|york)|(?:north|south) (?:carolina|dakota)|ohio|oklahoma|oregon|pennsylvania|rhode island|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming)\b/i], [null, /,\s*[A-Z]{2}$/],
];
export function homeAt(place: string, homes: LocalHome[], own: LocalHome | null): LocalHome | null {
  const at = AT.find(([, re]) => re.test(place.trim())); return !at ? own : at[0] ? homeFor(homes, [`x-${at[0]}`]) : null;
}

/** The size in homes: the converter's own sum. */
const sizeLine = (a: Amount, rungs: Rung[], home?: LocalHome | null) => {
  const h = lines(toWh(a), rungs, home).find((l) => l.key === 'home')!;
  return `At full power all year, ${amountText(a)} is enough electricity for about ${h.big} ${h.rest.replace(/ for a year$/, '')}. Real use is usually lower.\n${sizeUrl(a)}`;
};

const ticked = (c: Choices) => TOPICS[c.to].filter((t) => c.about.includes(t.key));

export function questionsOf(c: Choices): string[] {
  const all = ticked(c).flatMap((t) => t.ask(!!c.running));
  return all.length ? all : [OPEN[c.to]];
}

/** One fact for each thing ticked, in the list's order, then second facts, up to MAX_FACTS. A place Hum has an answer for gets its own. */
export function factsFor(c: Choices, d: LetterData): Fact[] {
  const id = placeId(c.place);
  const lists = ticked(c).map((t) => d.facts[`${c.to}.${t.key}@${id}`] ?? d.facts[`${c.to}.${t.key}`]!);
  const all = [...lists.map((l) => l[0]), ...lists.map((l) => l[1])].filter((f) => f !== undefined);
  return all.filter((f, i) => all.findIndex((x) => x.url === f.url) === i).slice(0, MAX_FACTS); // never one answer twice
}

export interface Letter { subject: string; text: string }

export function letter(c: Choices, d: LetterData, home?: LocalHome | null): Letter {
  const place = tidy(c.place), qs = questionsOf(c), facts = factsFor(c, d);
  const named = c.to === 'power' && (c.size || tidy(c.project));
  const [subject, why, please] = {
    council: [`Questions about ${site(c)}`, `I am writing about ${site(c)}. I would like to understand what it ${c.running ? 'means' : 'would mean'} for the people who live nearby.`, 'Could you please answer '],
    power: [`Questions about data centres, bills and the grid${place ? inPlace(place) : ''}`, `I am writing to understand what data centres mean for electricity bills and the grid${place ? inPlace(place) : ''}.${named ? ` One example is ${site(c, place ? ' there' : undefined)}.` : ''}`, 'Could you please answer '],
    ai: ['A request to publish what your AI uses', 'I am writing to ask about the electricity, water and CO₂ behind your AI models.', 'Could you please publish your answer to '],
  }[c.to] as [string, string, string];
  const size = c.size && c.to !== 'ai' ? sizeLine(c.size, d.rungs, home) : '';
  const known = [...(c.to === 'ai' ? [{ text: PUBLISHED, url: `${SITE}/q/what-can-i-do` }] : []), ...facts].slice(0, MAX_FACTS);
  return {
    subject,
    text: [
      'Hello,',
      why,
      size,
      `${please}${qs.length > 1 ? 'these questions' : 'this question'}?`,
      qs.map((q, i) => (qs.length > 1 ? `${i + 1}. ${q}` : q)).join('\n'),
      known.length ? 'What is known so far, from Hum, an independent site that shows its sources:' : '',
      ...known.map((f) => `- ${f.text}\n${f.url}`),
      `${known.length && c.to !== 'ai' ? 'It may be different here. ' : ''}I would be grateful for a reply in writing. Thank you for your time.`,
      `Kind regards,\n${tidy(c.name) || NO_NAME}`,
    ].filter(Boolean).join('\n\n'),
  };
}

/* ---------- email ---------- */

/** Some browsers and email apps drop a longer link without a word (Windows stops near 2,000 characters). */
export const MAX_MAIL = 1800;
const mailPart = (s: string) => encodeURIComponent(s.replace(/\r?\n/g, '\r\n')).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/');
/** The link that opens an email with the letter in it. Too long: only the subject, and `whole` is false. */
export function mailLink(l: Letter): { href: string; whole: boolean } {
  const start = `mailto:?subject=${mailPart(l.subject)}`, href = `${start}&body=${mailPart(l.text)}`;
  return href.length <= MAX_MAIL ? { href, whole: true } : { href: start, whole: false };
}

/* ---------- the page ---------- */

/** The letter as text on paper, with Hum's links as links. */
export function paperHtml(l: Letter): string {
  const linked = esc(l.text).replace(/https:\/\/humearth\.org\/[^\s<]*/g, (u) => `<a href="${u}">${u}</a>`);
  return `<p class="lt-subject"><b>${esc(l.subject)}</b></p><div class="lt-text">${linked}</div>`;
}

/** The size typed, or what is wrong with it. An empty box is fine: the size is optional. */
export function sizeOf(raw: string, unit: string, rungs: Rung[], home?: LocalHome | null): { size: Amount | null; problem: string } {
  if (!raw.trim()) return { size: null, problem: '' };
  const a = readSize(raw, unit), problem = sizeProblem(a, rungs, home);
  return problem ? { size: null, problem } : { size: a, problem: '' };
}

/** What the page opens with, and the whole sample it shows with scripts off. */
export const START_LETTER: Choices = { to: 'council', about: START_ABOUT.council };
export const SAMPLE: Choices = { ...START_LETTER, size: { n: 300, u: 'MW' } };

export function letterBody(src: AnswersSource): string {
  const data = letterData(src), first = letter(START_LETTER, data), start = START_LETTER.to;
  const pick = (type: 'radio' | 'checkbox', name: string, value: string, on: boolean, label: string, sub = '') =>
    `<label><input type="${type}" name="${name}" value="${value}"${on ? ' checked' : ''} autocomplete="off"><span>${esc(label)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</span></label>`;
  const field = (id: string, label: string, cls = '') => `<div${cls ? ` class="${cls}"` : ''}><label for="${id}">${label}</label><input id="${id}" type="text" maxlength="${MAX_FIELD}" autocomplete="off"></div>`;
  return `<article class="answer letter" aria-labelledby="lt-h">
<h1 id="lt-h">Write to the people who decide</h1>
<p class="lede">Choose who to write to and what matters to you. Hum writes a short, polite letter with questions and sourced facts. Change any word, then send it yourself.</p>
<p class="muted">Hum is neither for nor against data centres. The letter asks questions; it takes no side.</p>
<noscript><p class="muted">With scripts off, this page shows one sample letter: to a council, about a ${esc(amountText(SAMPLE.size!))} data centre. Copy it and change what you need.</p></noscript>
<form class="lt-form js-only" id="lt-form" autocomplete="off">
<fieldset class="lt-pick" disabled><legend>1. Who are you writing to?</legend>${WHO.map(([to, name, about]) => pick('radio', 'to', to, to === start, name, about)).join('')}</fieldset>
<fieldset class="lt-pick" disabled><legend>2. What matters to you?</legend>${WHO.map(([to]) => `<div class="lt-topics" data-to="${to}"${to === start ? '' : ' hidden'}>${TOPICS[to].map((t) => pick('checkbox', to, t.key, START_ABOUT[to].includes(t.key), t.label)).join('')}</div>`).join('')}</fieldset>
<fieldset class="lt-more" disabled><legend>3. Add details, if you like</legend>
<div class="lt-site" id="lt-site"><div class="lt-pick lt-when" role="radiogroup" aria-label="Is the data centre planned, or already there?">${pick('radio', 'when', 'planned', true, 'It is planned')}${pick('radio', 'when', 'running', false, 'It is already there')}</div>
${field('lt-place', 'Place, such as Ennis, Ireland')}
${field('lt-project', 'Name of the project')}
<div class="lt-size"><div><label for="lt-n">Its size, if you know it</label><input id="lt-n" type="text" inputmode="decimal" maxlength="20" autocomplete="off" aria-describedby="lt-size-say"></div><div><label for="lt-u">Unit</label><select id="lt-u" autocomplete="off">${SIZE_UNITS.map((u) => `<option>${u}</option>`).join('')}</select></div></div>
<p class="muted" id="lt-size-say" hidden></p></div>
${field('lt-name', 'Your name')}
</fieldset>
</form>
<p class="muted js-only">What you type stays on this page. Hum doesn’t send it, keep it or put it in the address, so copy your letter before you leave.</p>
<section class="lt-out" aria-labelledby="lt-out-h"><h2 id="lt-out-h"><span class="js-only">4. </span>Your letter</h2>
<div class="lt-ask js-only" id="lt-ask" hidden><p>You changed the letter yourself, so Hum left your words alone.</p><div class="lt-do"><button type="button" class="btn" id="lt-new">Replace it with a new letter</button><button type="button" class="btn quiet" id="lt-keep">Keep my letter</button></div></div>
<div class="js-only"><p class="lt-sub"><b>Subject:</b> <span id="lt-subject">${esc(first.subject)}</span></p>
<label class="lt-label" for="lt-text">You can change any word</label><textarea id="lt-text" rows="30" autocomplete="off" disabled>${esc(first.text)}</textarea></div>
<p class="sr-only" id="lt-say" role="status"></p>
<div class="lt-do js-only"><button type="button" class="btn solid" id="lt-copy">Copy the letter</button><a class="btn" id="lt-mail" href="${esc(mailLink(first).href)}">Open in email</a><button type="button" class="btn" id="lt-print">Print</button></div>
<p class="js-only" id="lt-done" aria-live="polite"></p>
<p class="muted js-only" id="lt-long"${mailLink(first).whole ? ' hidden' : ''}>This letter is too long for some email apps to open by themselves. “Open in email” copies it and opens an empty email: paste it there.</p>
<p class="js-only"><b>Where to send it.</b> <span id="lt-find">${esc(WHO[0]![3])}</span></p>
<div class="lt-paper" id="lt-paper">${paperHtml(letter(SAMPLE, data))}</div>
</section>
<p class="src">More: <a href="/planned">A data centre is planned near you</a>, <a href="/near-a-data-centre">living near a data centre</a>, <a href="/q/what-can-i-do">what you can do about AI’s energy use</a>.</p>
<script type="application/json" id="letter-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
${homesData(src)}
</article>`;
}
