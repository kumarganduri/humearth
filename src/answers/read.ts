// /read ("Read it with Hum"): paste an article, and Hum reads it with you. Pure (no DOM); src/read.ts runs it in the
// browser, where the text stays: nothing is stored, sent or put in the address.
//
//   text -> paragraphs -> sentences ─┬─ like a claim Hum has checked  -> its verdict, in plain words, and the sources
//                                    ├─ a size ("1.2 GW", "90 kilowatt-hours") -> homes, phone charges, a share
//                                    ├─ a unit slip ("50 megawatts per hour")  -> why it can't be right as written
//                                    └─ a word worth knowing (PUE, load shedding) -> the glossary
//
// It matches words; it does not understand the article. So a note says "Hum has checked a claim like this", never
// that the article is wrong, and a sentence that doesn't clearly match gets no note at all.

import { ENERGY_UNITS, energyText, HOURS_A_YEAR, isPower, lines, POWER_UNITS, type Unit } from './convert';
import type { LocalHome } from './pure';
import { esc, homesData, SITE } from './render';
import type { AnswersSource, GlossaryTerm, Rung, Stamp } from './types';

export const READ_PATH = '/read';
export const READ_MAX = 40_000;

/* ---------- claims: every pattern in a rule must be in the sentence ---------- */

const AI = /\bA\.?I\.?\b|artificial intelligence|chat ?gpt|chatbots?|generative|language models?|\bLLMs?\b|openai|gemini|copilot/i;
const DC = /data[ -]?cent(?:er|re)s?|server farms?|hyperscal/i;
const EITHER = /data[ -]?cent|\bA\.?I\b/i;
/** What the story is about: these may be anywhere in it. */
const ABOUT = new Set([AI, DC, EITHER]);
const POWERISH = /electric|energy|power|watt/i;
const PCT = /\d(?:\.\d+)?\s?(?:%|percent|per cent)/i;
const TECH = /\b(?:google|microsoft|meta|amazon|big tech|tech (?:giants?|companies|firms))\b/i;

/** In order of how surely each is meant; a sentence gets two at most. Each is tested against the claim as people say it.
 *  What the story is about may be said anywhere in it ("The data centre is huge." … "It will bring jobs."); the rest must be in the sentence. */
export const RULES: [slug: string, ...all: RegExp[]][] = [
  ['please-thank-you', /\bplease\b/i, /\bthank(?:s| you)\b/i, /million|cost|energy|electric|water|power/i],
  ['delete-emails', /\b(?:delet|clear)\w*/i, /\b(?:e-?mails?|photos?|pictures?|inbox)\b/i, /water|energy|electric|data/i],
  ['bottle-of-water', AI, /\b(?:bottles?|half[ -]lit(?:er|re)|500 ?ml|16[ -]?ounces?|(?:glass|cup)(?:es)? of water|pints?)\b/i, /\bwater\b/i],
  ['google-search', AI, /\bsearch(?:es)?\b/i, /\b(?:ten|\d+)[ -]?(?:x|times|fold)\b|tenfold/i],
  ['netflix', AI, /\b(?:netflix|streaming|youtube)\b/i, /electric|energy|power|watt|emission|carbon/i],
  ['flight', AI, /\b(?:flights?|flying|aviation|airlines?|air travel)\b/i, /carbon|emission|climate|co2|co₂|footprint/i],
  ['nuclear-restarts', /three mile island|crane clean energy|\bnuclear\b/i, /restart|reopen|reviv|bring(?:ing)? back/i],
  ['coal-kept-open', /\bcoal\b/i, EITHER, /open|delay|retire|clos|extend|keep|kept|shut/i],
  ['new-gas-plants', /\b(?:natural gas|gas[ -]fired|gas (?:power )?(?:plants?|turbines?))\b/i, EITHER],
  ['blackouts', EITHER, /\b(?:blackouts?|brownouts?|power (?:cuts?|outages?)|outages|load[ -]shed\w*|grid (?:failures?|collapse))\b/i],
  ['bills', EITHER, /\b(?:(?:electric(?:ity)?|power|energy|utility|household) (?:bills?|rates?|prices?|costs?)|ratepayers?)\b/i, /rais|ris|high|increas|push|driv|surg|soar|jump|pay|climb|up\b/i],
  ['renewable-claims', TECH, /100 ?(?:%|percent|per cent)|entirely|matched/i, /renewable|clean (?:energy|power)|green (?:energy|power)/i],
  ['renewable-claims', EITHER, /100 ?(?:%|percent|per cent)|entirely|matched/i, /renewable|clean (?:energy|power)|green (?:energy|power)/i],
  ['big-tech-emissions', TECH, /emissions|carbon footprint/i, /ris|rose|increas|grow|grew|jump|climb|surg|higher|\bup\b/i],
  ['heat-reuse', DC, /waste heat|district heat|heat(?:ing)? (?:homes|houses|reuse)|\bheat\b.{0,60}\b(?:homes|houses)\b|warm(?:ing)? (?:\w+ )?(?:homes|houses)/i],
  ['can-ai-cut-emissions', AI, /\b(?:cut|reduc|lower|offset|sav)\w*/i, /emissions|carbon/i, /more\b.{0,40}\bthan|outweigh|offset|\bnet\b/i],
  ['data-centre-noise', DC, /\b(?:noise|noisy|hum|humming|loud|decibels?)\b/i],
  ['drinking-water', DC, /\b(?:drinking|potable|tap|municipal|fresh|gallons|lit(?:er|re)s)\b/i, /\bwater\b/i],
  ['jobs', DC, /\bjobs?\b(?! (?:Act|Bill)\b)/i, /creat|bring|permanent|construction|full[- ]time|promis|hundreds|thousands|local|hire|\d/i],
  ['reasoning', /\b(?:reasoning|thinking) (?:models?|modes?)\b|deep research/i, POWERISH],
  ['pictures-and-video', AI, /\b(?:images?|pictures?|videos?)\b/i, /generat|creat|mak(?:e|ing)/i, POWERISH],
  ['training-vs-using', /\btrain(?:ing|ed)?\b/i, /\bmodels?\b|\bGPT\b|\bAI\b/, POWERISH],
  ['one-question', AI, /\b(?:one|single|each|every|average|per|a)\s+(?:[\w-]+\s+){0,2}(?:query|question|prompt|request|message|response|answer)\b/i, POWERISH],
  ['world-share', DC, PCT, /\b(?:global|world|worldwide)\b|world['’]s/i, POWERISH],
  ['us-share', DC, PCT, /\bU\.?S\.?\b|United States|America|\bnational\b/, POWERISH],
  ['ai-total', AI, /\bas much (?:[\w-]+ ){0,4}as\b|\bmore (?:[\w-]+ ){0,3}than\b/i, /\b(?:countr(?:y|ies)|nations?|Sweden|Netherlands|Argentina|Ireland|Japan|France|Belgium|Austria)\b/i, POWERISH],
  ['efficiency-rebound', /efficien/i, /\bchips?\b|\bmodels?\b|hardware/i, /\bAI\b|data[ -]?cent/i, POWERISH],
  ['is-ai-the-reason', AI, DC, /\bwhy\b|\breasons?\b|because|driv|fuell?|behind|thanks to/i, /(?:electric|power|energy)\w* (?:demand|use|consumption|growth|needs)|more (?:electric|power|energy)/i],
  ['should-i-stop', AI, /bad for|destroy|killing|harm|terrible|wreck/i, /planet|environment|climate|\bEarth\b/i],
];

/** Places Hum has a page on, offered once at the end when the text is about data centres. */
export const PLACES: [slug: string, name: RegExp][] = [
  ['loudoun', /\bLoudoun\b|\bAshburn\b/], ['virginia', /\bVirginia\b/], ['texas', /\bTexas\b|\bERCOT\b/], ['oregon', /\bOregon\b/], ['georgia-bills', /\bGeorgia\b/], ['phoenix-water', /\bArizona\b|\bPhoenix\b/],
  ['ireland', /\bIreland\b|\bDublin\b/], ['uk', /\bU\.?K\.?\b|\bBritain\b|\bEngland\b|\bScotland\b|\bWales\b/], ['germany', /\bGermany\b|\bFrankfurt\b/], ['spain', /\bSpain\b|\bAragon\b/], ['india', /\bIndia\b/], ['singapore', /\bSingapore\b/],
  ['canada', /\bCanada\b|\bAlberta\b|\bQuebec\b/], ['australia', /\bAustralia\b/], ['brazil', /\bBrazil\b/], ['queretaro', /\bQuer[ée]taro\b/], ['uae', /\bUAE\b|\bAbu Dhabi\b|\bDubai\b|\bEmirates\b/], ['africa', /\bNigeria\b|\bKenya\b|\bSouth Africa\b/],
];

/** Words from the glossary worth a note, at their first use. */
export const WORDS: [id: string, word: RegExp][] = [
  ['pue', /\bPUE\b|power usage effectiveness/i], ['hyperscaler', /\bhyperscalers?\b/i], ['behind-the-meter', /\bbehind[ -]the[ -]meter\b/i], ['ppa', /\bpower purchase agreements?\b|\bPPAs?\b/],
  ['load-shedding', /\bload[ -]shed(?:ding)?\b|\brolling blackouts?\b/i], ['inference', /\binference\b/i], ['scopes', /\bscope [123]\b/i], ['certificate', /\brenewable energy (?:certificates?|credits?)\b|\bRECs\b/],
  ['market-based', /\b(?:market|location)-based\b/i], ['carbon-intensity', /\bcarbon intensity\b/i], ['ratepayer', /\bratepayers?\b/i], ['rebound', /\bJevons\b|\brebound effect\b/i], ['district-heating', /\bdistrict heating\b/i],
];

/* ---------- sizes ---------- */

const MULT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const UNIT_WORD = '(?:[kMGT]Wh|Wh|[kMG]W|(?:kilo|mega|giga|tera)?watt[ -]?hours?|(?:kilo|mega|giga)watts?|(?:Kilo|Mega|Giga|Tera)watt[ -]?hours?|(?:Kilo|Mega|Giga)watts?)';
const SIZE = new RegExp(`(\\d[\\d,]*(?:\\.\\d+)?)[ -]?(?:(thousand|million|billion|trillion)[ -])?(${UNIT_WORD})\\b`, 'g');
/** "MW", "megawatt-hours", "gigawatts" -> the converter's unit. */
export function unitOf(w: string): Unit | null {
  if (w in ENERGY_UNITS || w in POWER_UNITS) return w as Unit;
  const m = /^(kilo|mega|giga|tera)?watt([ -]?hours?)?s?$/i.exec(w);
  if (!m) return null;
  const p = { kilo: 'k', mega: 'M', giga: 'G', tera: 'T' }[(m[1] ?? '').toLowerCase()] ?? '';
  const u = `${p}W${m[2] ? 'h' : ''}`;
  return u in ENERGY_UNITS || u in POWER_UNITS ? (u as Unit) : null;
}

export interface ReadData {
  answers: { slug: string; q: string; stamp?: Stamp; plain: string }[];
  glossary: Pick<GlossaryTerm, 'id' | 'term' | 'plain'>[];
  ladder: Rung[];
}
export const readData = (src: AnswersSource): ReadData => ({
  answers: src.answers.map((a) => ({ slug: a.slug, q: a.q, ...(a.stamp ? { stamp: a.stamp } : {}), plain: a.plain })),
  glossary: (src.glossary ?? []).map(({ id, term, plain }) => ({ id, term, plain })),
  ladder: src.ladder,
});

export type Kind = 'claim' | 'size' | 'slip' | 'word';
export interface Note { n: number; kind: Kind; start: number; end: number; quote: string; slug?: string; id?: string; text: string }

/** A size in everyday words: two comparisons at most. */
export function sizeWords(wh: number, power: boolean, ladder: Rung[], home?: LocalHome | null): string {
  const l = new Map(lines(wh, ladder, home).map((x) => [x.key, x]));
  const say = (k: string) => { const x = l.get(k); return x ? `${x.big.replace(/^The same$/, 'the same')} ${x.rest}` : null; };
  const small = wh < ladder.find((r) => r.key === 'home')!.wh;
  const share = l.get('all'), big = share && wh >= 0.001 * ladder.find((r) => r.key === 'all')!.wh;
  const parts = small ? [say('phone') ?? say('question')] : [say('home'), big ? say('all') : null];
  const said = parts.filter(Boolean).join(', or ');
  if (!said) return '';
  if (!power) return `About ${said}.`;
  const site = wh / HOURS_A_YEAR <= 10 * POWER_UNITS.GW; // bigger than any one site: a region or a whole grid
  return `At that rate all year, about ${said}.${site ? ' A real site runs below its full size.' : ''}`;
}

/** Everything Hum has to say about one paragraph, in reading order. `seen` spans the article: one note a claim, one a word. */
function readParagraph(p: string, story: string, d: ReadData, seen: Set<string>, home?: LocalHome | null): Omit<Note, 'n'>[] {
  const out: Omit<Note, 'n'>[] = [];
  const by = new Map(d.answers.map((a) => [a.slug, a]));
  // Sentences: a full stop inside "U.S." or "1.2" doesn't end one.
  for (const m of p.matchAll(/(?:[^.!?]|[.](?=\d)|(?<=\b[A-Z])[.](?=[A-Z ]))+[.!?]*["”’)]*/g)) {
    const s = m[0], at = m.index + (s.length - s.trimStart().length), text = s.trim();
    if (text.length < 12 || text.length > 700) continue; // a "sentence" this long is a page's menus, not prose
    const found = RULES.filter(([slug, ...all]) => by.has(slug) && all.every((re) => re.test(ABOUT.has(re) ? story : text))).slice(0, 2);
    for (const [slug] of found) {
      if (seen.has(slug)) continue;
      seen.add(slug);
      out.push({ kind: 'claim', start: at, end: at + text.length, quote: text, slug, text: by.get(slug)!.plain });
    }
  }
  for (const m of p.matchAll(SIZE)) {
    const unit = unitOf(m[3]!), n = Number(m[1]!.replace(/,/g, '')) * (m[2] ? MULT[m[2]]! : 1);
    if (!unit || !Number.isFinite(n) || n <= 0) continue;
    const power = isPower(unit), end = m.index + m[0].length, rest = p.slice(end, end + 24);
    const hour = power && /^\s?(?:\/ ?h\b|per hour\b|an hour\b|each hour\b|hourly\b)/i.exec(rest);
    if (hour) {
      out.push({ kind: 'slip', start: m.index, end: end + hour[0].length, quote: p.slice(m.index, end + hour[0].length), text: `“${m[3]}” already says how fast electricity is used, so “${hour[0].trim()}” doesn’t belong after it. Usually the writer means ${m[1]}${m[2] ? ` ${m[2]}` : ''} ${m[3]}, or an amount in ${unit}h.` });
      continue;
    }
    const wh = n * (power ? POWER_UNITS[unit as keyof typeof POWER_UNITS] * HOURS_A_YEAR : ENERGY_UNITS[unit as keyof typeof ENERGY_UNITS]);
    const key = `size:${energyText(wh)}`;
    if (seen.has(key)) continue;
    const said = sizeWords(wh, power, d.ladder, home);
    if (said) { seen.add(key); out.push({ kind: 'size', start: m.index, end, quote: m[0], text: said }); }
  }
  for (const [id, re] of WORDS) {
    const g = d.glossary.find((x) => x.id === id), m = re.exec(p);
    if (!g || !m || seen.has(`word:${id}`)) continue;
    if (out.some((x) => x.kind !== 'claim' && m.index < x.end && m.index + m[0].length > x.start)) continue;
    seen.add(`word:${id}`);
    out.push({ kind: 'word', start: m.index, end: m.index + m[0].length, quote: m[0], id, text: g.plain });
  }
  // By where it is marked: a claim's number sits at the end of its sentence.
  return out.sort((a, b) => a.end - b.end || a.start - b.start);
}

export interface Reading { paragraphs: { text: string; notes: Note[] }[]; places: string[]; count: Record<Kind, number>; about: boolean }

export function read(input: string, d: ReadData, home?: LocalHome | null): Reading {
  const text = input.slice(0, READ_MAX).replace(/\r/g, '').replace(/\u00a0/g, ' ');
  const seen = new Set<string>(), count: Record<Kind, number> = { claim: 0, size: 0, slip: 0, word: 0 };
  let n = 0;
  const paragraphs = text.split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).map((p) => {
    const notes = readParagraph(p, text, d, seen, home).map((x) => ({ ...x, n: ++n }));
    for (const x of notes) count[x.kind]++;
    return { text: p, notes };
  });
  const about = DC.test(text) || AI.test(text);
  const has = new Set(d.answers.map((a) => a.slug));
  const places = DC.test(text) ? PLACES.filter(([slug, re]) => has.has(slug) && !seen.has(slug) && re.test(text)).map(([s]) => s).slice(0, 4) : [];
  return { paragraphs, places, count, about };
}

/* ---------- on the page ---------- */

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** "6 notes: 2 claims Hum has looked into, 3 sizes and 1 word." */
export function summary(r: Reading): string {
  const c = r.count, total = c.claim + c.slip + c.size + c.word;
  if (!total) return r.about ? 'Hum has no notes on this one.' : 'This doesn’t seem to be about AI or data centres.';
  const parts = [c.claim && many(c.claim, 'claim Hum has looked into', 'claims Hum has looked into'), c.slip && many(c.slip, 'unit that looks wrong', 'units that look wrong'), c.size && many(c.size, 'size', 'sizes'), c.word && many(c.word, 'word', 'words')].filter(Boolean) as string[];
  return `${many(total, 'note', 'notes')}: ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.`;
}

/** The paragraph with its marks. Claims wrap their sentence; sizes, slips and words mark their own few letters. */
export function markedHtml(p: string, notes: Note[]): string {
  const open = new Map<number, string>(), close = new Map<number, string>();
  const add = (m: Map<number, string>, i: number, s: string, front = false) => m.set(i, front ? s + (m.get(i) ?? '') : (m.get(i) ?? '') + s);
  const ref = (x: Note) => `<a class="rd-n" href="#n${x.n}" id="r${x.n}" aria-label="Note ${x.n}">${x.n}</a>`;
  for (const x of notes) {
    // Two notes on one sentence share its underline.
    const again = x.kind === 'claim' && notes.some((y) => y.kind === 'claim' && y.start === x.start && y.n < x.n);
    if (again) add(close, x.end, ref(x));
    else if (x.kind === 'claim') { add(open, x.start, '<span class="rd-said">', true); add(close, x.end, `</span>${ref(x)}`); }
    else { add(open, x.start, `<mark class="rd-${x.kind}">`); add(close, x.end, `</mark>${ref(x)}`, true); }
  }
  let out = '';
  for (let i = 0; i <= p.length; i++) out += (close.get(i) ?? '') + (open.get(i) ?? '') + (i < p.length ? esc(p[i]!) : '');
  return out;
}

const LEAD: Record<Kind, string> = { claim: 'Hum has checked a claim like this', size: 'How big that is', slip: 'Check this unit', word: 'What that means' };
export function noteHtml(x: Note, d: ReadData): string {
  const a = x.slug ? d.answers.find((y) => y.slug === x.slug) : undefined;
  const g = x.id ? d.glossary.find((y) => y.id === x.id) : undefined;
  const lead = x.kind === 'claim' && !a?.stamp ? 'Hum has a page on this' : g ? g.term : LEAD[x.kind];
  const more = a ? `<a href="/q/${a.slug}">See the sources</a>` : x.kind === 'size' ? '<a href="/convert">Convert another</a>' : g ? `<a href="/glossary#${g.id}">Glossary</a>` : '';
  return `<li id="n${x.n}" class="rd-note k-${x.kind}"><p class="rd-lead"><a href="#r${x.n}" class="rd-back num" aria-label="Back to the text, note ${x.n}">${x.n}</a> ${esc(lead)}${a?.stamp ? ` <span class="rd-stamp s-${a.stamp === 'NOBODY KNOWS' ? 'nobody' : a.stamp.toLowerCase()}">${esc(a.stamp)}</span>` : ''}</p><p>${esc(x.text)} ${more}</p></li>`;
}

export function readingHtml(r: Reading, d: ReadData): string {
  const by = new Map(d.answers.map((a) => [a.slug, a]));
  return `<h2 id="rd-sum" tabindex="-1">${esc(summary(r))}</h2>
<p class="rd-care muted">Hum matches words, it doesn’t judge the article. No note means Hum found no match, not that a sentence is right.</p>
<div class="rd-text">${r.paragraphs.map((p) => `<div class="rd-row"><p class="rd-p">${markedHtml(p.text, p.notes)}</p>${p.notes.length ? `<ol class="rd-notes">${p.notes.map((x) => noteHtml(x, d)).join('')}</ol>` : ''}</div>`).join('')}</div>
${r.places.length ? `<h2 class="rd-h">Places in this story</h2><ul class="rows">${r.places.map((s) => `<li><a href="/q/${s}"><span>${esc(by.get(s)!.q)}</span><span></span><span class="sub">${esc(by.get(s)!.plain)}</span></a></li>`).join('')}</ul>` : ''}
<p class="rd-do"><button type="button" class="btn" id="rd-copy">Copy Hum’s notes</button><button type="button" class="btn" id="rd-again">Read another</button><span class="muted" id="rd-done" aria-live="polite"></span></p>`;
}

/** The notes as plain text, each with the words it is about and a link. */
export function notesText(r: Reading, d: ReadData): string {
  const by = new Map(d.answers.map((a) => [a.slug, a]));
  const cut = (s: string) => (s.length > 140 ? `${s.slice(0, 137).trimEnd()}…` : s);
  return `${r.paragraphs.flatMap((p) => p.notes).map((x) => { const a = x.slug ? by.get(x.slug) : undefined; return `“${cut(x.quote)}”\n${a?.stamp ? `${a.stamp}. ` : ''}${x.text}${a ? ` ${SITE}/q/${a.slug}` : ''}`; }).join('\n\n')}\n\nRead with Hum: ${SITE}${READ_PATH}`;
}

/** Made up by Hum from things people say, and the page says so. */
export const EXAMPLE = `A developer wants to build a 1.2 GW AI data centre outside a small town. Supporters say it will bring hundreds of jobs. Opponents say data centres are already pushing up electricity bills for everyone.

“It will draw 1,200 megawatts per hour,” one resident told the meeting. Another warned that ChatGPT drinks a bottle of water for every email it writes, and that asking it a question takes 10 times the energy of a Google search.

The company, a hyperscaler, promised a PUE of 1.2 and said it would sign a power purchase agreement for new solar farms. Campaigners fear blackouts if more data centres arrive before new power lines do.`;

export function readBody(src: AnswersSource): string {
  const d = readData(src);
  return `<section class="rd" id="rd" aria-labelledby="rd-h">
<script type="application/json" id="read-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>${homesData(src)}
<div id="rd-in"><h1 id="rd-h">Read it with Hum</h1>
<p class="lede">Paste a news story about AI and energy. Hum marks what it has checked, puts the numbers in everyday terms and explains the jargon.</p>
<div class="js-only"><label for="rd-t">The story</label><textarea id="rd-t" rows="8" placeholder="Paste the text here" aria-describedby="rd-private"></textarea>
<p class="rd-do"><button type="button" class="btn solid" id="rd-go">Read it</button><button type="button" class="btn" id="rd-ex">Try an example</button><span class="muted" id="rd-msg" aria-live="polite"></span></p></div>
<p class="muted" id="rd-private">The text stays in your browser. Nothing is sent, stored or put in a link.</p>
<noscript><p>This page needs scripts to read the text. Without them, <a href="/claims">every claim Hum has checked</a> and <a href="/glossary">the words explained</a> are here.</p></noscript></div>
<div id="rd-out" hidden></div></section>`;
}
