// /guess ("Three guesses"): drag a circle of light until it looks right, then see the real one drawn to the same
// scale. Pure (no DOM): the build prebuilds the page and src/guess.ts runs the stage.
//
//   one question, against a phone charge  ->  every data centre, against Sweden  ->  2030, against today
//
// Circles are area-true: twice the electricity is twice the area. A guess is drawn dim and dashed, the real figure
// bright (a forecast stays dim): brightness means certainty (DESIGN.md). Every size comes from the data files.
// The page never says how other people do: Hum doesn't know, and stores nothing.

import { dotLine, timesFit } from './pure';
import { energy, esc, SITE } from './render';
import type { AnswersSource } from './types';

export const GUESS_PATH = '/guess';
export type RoundKey = 'one' | 'all' | 'next';
export interface Round {
  key: RoundKey;
  /** What the ring stands for, in Wh. */
  anchor: number;
  anchorName: string;
  /** The real figure, and the range that counts as right (the published range, or 15% either side of a single figure). */
  truth: number; low: number; high: number;
  /** The ends of the slider, in Wh. */
  min: number; max: number;
  ask: string; hint: string;
  /** Named beside the real circle, with its size. */
  realName: string;
  title: string; body: string; href: string; link: string;
}
export interface GuessData { sweden: number; france: number; now: number; next: number; question: { low: number; mid: number; high: number }; phone: number }

const NEAR = 0.15;
const sig = (n: number, d = 2) => Number(n.toPrecision(d)).toLocaleString('en-US');

export function guessRounds(d: GuessData): Round[] {
  const T = 1e12;
  return [
    {
      key: 'one', anchor: d.phone, anchorName: 'one full phone charge',
      realName: 'one question', truth: d.question.mid, low: d.question.low, high: d.question.high, min: d.phone / 1000, max: d.phone * 1000,
      ask: 'How much electricity does one ChatGPT question use?',
      hint: 'The ring is one full phone charge. Make the light as big as one typical question: twice the area is twice the electricity.',
      title: `About ${sig((d.question.mid / d.phone) * 100, 1)}% of a phone charge.`,
      body: `OpenAI measured its own service: a typical question uses ${d.question.mid} Wh. Google says ${d.question.low} Wh. OpenAI’s average is ${d.question.high} Wh, because heavy users give it long, hard jobs.`,
      href: '/q/one-question', link: 'Where that comes from',
    },
    {
      key: 'all', anchor: d.sweden * T, anchorName: 'all of Sweden',
      realName: 'every data centre', truth: d.now * T, low: d.now * T * (1 - NEAR), high: d.now * T * (1 + NEAR), min: (d.sweden * T) / 100, max: d.sweden * T * 100,
      ask: 'Now every data centre in the world, for a year.',
      hint: 'The ring is all the electricity Sweden uses in a year. Make the light as big as every data centre together: AI, video, banking, everything online.',
      title: Math.abs(d.now / d.france - 1) < 0.05 ? 'About as much as France.' : `About ${sig(d.now / d.sweden)} times Sweden.`,
      body: `${d.now} TWh in 2025, by the IEA’s estimate. That is about ${sig(d.now / d.sweden)} Swedens. France used ${sig(d.france, 3)} TWh.`,
      href: '/q/world-share', link: 'Where that comes from',
    },
    {
      key: 'next', anchor: d.now * T, anchorName: 'data centres today',
      realName: 'the 2030 forecast', truth: d.next * T, low: d.next * T * (1 - NEAR), high: d.next * T * (1 + NEAR), min: (d.now * T) / 20, max: d.now * T * 20,
      ask: 'And in 2030?',
      hint: 'The ring is every data centre today. How big will they be in 2030?',
      title: `About ${sig(d.next / d.now, 1)} times today, if the forecast holds.`,
      body: `The IEA expects about ${d.next} TWh in 2030. That is a forecast, so it stays dim: nobody has measured 2030.`,
      href: '/2030', link: 'Change the forecast yourself',
    },
  ];
}

/* ---------- a guess in words ---------- */

const UNIT: Record<RoundKey, [one: string, many: string, part: string]> = {
  one: ['one phone charge', 'phone charges', 'of a phone charge'],
  all: ['as much as Sweden', 'Swedens', 'of Sweden'],
  next: ['the same as today', 'times today', 'of today’s'],
};
/** "3 phone charges", "12% of Sweden", "the same as today". */
export function guessWords(r: Pick<Round, 'key' | 'anchor'>, wh: number): string {
  const x = wh / r.anchor, [one, many, part] = UNIT[r.key];
  if (x >= 0.95 && x < 1.05) return one;
  if (x < 1) return `${sig(x * 100, x < 0.1 ? 1 : 2)}% ${part}`;
  return `${timesFit(x)} ${many}`;
}

export type Miss = 'right' | 'high' | 'low';
export function judge(r: Pick<Round, 'truth' | 'low' | 'high'>, wh: number): { miss: Miss; times: number } {
  const miss = wh >= r.low && wh <= r.high ? 'right' : wh > r.truth ? 'high' : 'low';
  return { miss, times: miss === 'low' ? r.truth / wh : wh / r.truth };
}
/** "170 times too big", "about right". */
export function missWords(r: Pick<Round, 'truth' | 'low' | 'high'>, wh: number): string {
  const { miss, times } = judge(r, wh);
  if (miss === 'right') return 'about right';
  const n = times < 1.95 ? sig(times, 2) : timesFit(times);
  return `${n} times too ${miss === 'high' ? 'big' : 'small'}`;
}

/** What this visitor's own three guesses add up to. Only ever about them. */
export function ending(rounds: Round[], guesses: number[]): string {
  const m = rounds.map((r, i) => judge(r, guesses[i]!).miss);
  if (m.every((x) => x === 'right')) return 'You see it clearly.';
  if (m[0] === 'high' && m[1] === 'low') return 'You blamed yourself too much, and the whole too little.';
  if (m[0] === 'high') return 'One question is smaller than you thought.';
  if (m[1] === 'low') return 'The world’s data centres use more than you thought.';
  if (m[1] === 'high') return 'The world’s data centres use less than you thought.';
  if (m[0] === 'low') return 'One question is bigger than you thought.';
  return 'You know today. 2030 is the surprise.';
}

/** The same line in the first person, for the picture people post: "I blamed myself too much…". */
export const endingMine = (rounds: Round[], guesses: number[]): string =>
  ending(rounds, guesses).replace('You blamed yourself', 'I blamed myself').replace('You see', 'I see').replace('You know', 'I know').replace('you thought', 'I thought');

const SHORT: Record<RoundKey, string> = { one: 'One question', all: 'Every data centre', next: 'In 2030' };
export const roundShort = (k: RoundKey) => SHORT[k];
/** Says how far off, never what the answers are, so it spoils nothing. */
export function guessShare(rounds: Round[], guesses: number[]): string {
  return `I guessed how much electricity AI and data centres use. ${rounds.map((r, i) => `${SHORT[r.key]}: ${missWords(r, guesses[i]!)}.`).join(' ')} How far off are you?`;
}

/* ---------- the drawing ---------- */

export const VIEW = 360, CENTRE = VIEW / 2, R_MAX = 140;
/** Taller than wide: two lines of words fit under a full disc. */
export const VIEW_H = 384;
/** A circle's radius when `biggest` fills the stage: area is electricity. */
export const radius = (wh: number, biggest: number) => R_MAX * Math.sqrt(wh / biggest);
/** The slider is a power scale: each step multiplies, so tiny and huge are equally easy to reach. */
export const STEPS = 600;
export const fromStep = (r: Pick<Round, 'min' | 'max'>, s: number) => r.min * (r.max / r.min) ** (Math.min(STEPS, Math.max(0, s)) / STEPS);
export const toStep = (r: Pick<Round, 'min' | 'max'>, wh: number) => Math.round((Math.log(wh / r.min) / Math.log(r.max / r.min)) * STEPS);

/* ---------- the page ---------- */

export function guessBody(rounds: Round[]): string {
  const r = rounds[0]!;
  return `<section class="guess" id="guess" aria-labelledby="g-ask">
<script type="application/json" id="guess-data">${JSON.stringify(rounds).replace(/</g, '\\u003c')}</script>
<div class="g-words">
  <p class="g-at num js-only" id="g-at">1 of ${rounds.length}</p>
  <h1 id="g-ask" tabindex="-1" aria-describedby="g-at">${esc(r.ask)}</h1>
  <p class="g-hint" id="g-hint">${esc(r.hint)}</p>
  <p class="g-friend js-only" id="g-friend" hidden>A friend sent you this. Their guesses are waiting at the end, next to yours.</p>
</div>
<div class="g-stage js-only" id="g-stage"><svg viewBox="0 0 ${VIEW} ${VIEW_H}" id="g-svg" aria-hidden="true" focusable="false"><circle id="g-truth" cx="${CENTRE}" cy="${CENTRE}" r="0"/><circle id="g-mine" cx="${CENTRE}" cy="${CENTRE}" r="${R_MAX / 2}"/><circle id="g-ring" cx="${CENTRE}" cy="${CENTRE}" r="${R_MAX}"/><g id="g-labels"></g></svg></div>
<div class="g-do js-only" id="g-do">
  <p class="g-now" id="g-now">Drag the light</p>
  <input type="range" id="g-size" min="0" max="${STEPS}" step="1" value="${toStep(r, waiting(r))}" aria-valuetext="not set yet, waiting at ${esc(guessWords(r, waiting(r)))}" aria-labelledby="g-ask" aria-describedby="g-hint" />
  <p><button type="button" class="btn solid" id="g-lock" disabled>That’s my guess</button></p>
</div>
<div class="g-after" id="g-after" hidden></div>
<div class="g-end" id="g-end" hidden></div>
<noscript><p>This page needs scripts to draw your guesses. Here are the answers.</p>${rounds.map((x) => `<h2>${esc(x.ask)}</h2><p><b>${esc(x.title)}</b> ${esc(x.body)} <a href="${x.href}">${esc(x.link)}</a></p>`).join('')}</noscript>
</section>`;
}

/** After a guess: the real size in words, how far off it was, and where the figure comes from. */
export function afterHtml(r: Round, wh: number, last: boolean): string {
  const { miss } = judge(r, wh);
  const mine = guessWords(r, wh);
  const said = miss === 'right' ? `You said ${mine}. That’s ${r.key === 'one' ? 'inside the published range' : 'about right'}.` : `You said ${mine}: ${missWords(r, wh)}.`;
  return `<h2 id="g-title" tabindex="-1" aria-describedby="g-said">${esc(r.title)}</h2><p class="g-said" id="g-said">${esc(said)}</p><p><button type="button" class="btn solid" id="g-next">${last ? 'See how you did' : 'Next'}</button></p><p class="g-body">${esc(r.body)} <a href="${r.href}">${esc(r.link)}</a></p>`;
}

export function endHtml(rounds: Round[], guesses: number[], friend?: number[] | null): string {
  const rows = rounds.map((r, i) => {
    const { miss } = judge(r, guesses[i]!);
    return `<li><span class="w">${esc(SHORT[r.key])}</span><span class="m num ${miss}">${esc(missWords(r, guesses[i]!))}</span><span class="t">${esc(r.title)}</span>${friend ? `<span class="f">Your friend: ${esc(missWords(r, friend[i]!))}</span>` : ''}</li>`;
  }).join('');
  return `<h1 id="g-done" tabindex="-1">${esc(ending(rounds, guesses))}</h1>
<ol class="g-score">${rows}</ol>
<p class="g-moral">Your own question is tiny. All the world’s data centres together are a country, and growing. Both are true.</p>
${dotLine(rounds[0]!.truth, rounds[1]!.truth)}
<div class="share" data-share-text="${esc(guessShare(rounds, guesses))}" data-share-url="${SITE}${GUESS_PATH}${guessHash(rounds, guesses)}"><button type="button" class="btn solid">Challenge a friend</button><button type="button" class="btn" id="g-save">Save as a picture</button><span class="share-done" aria-live="polite"></span></div>
<p class="g-next-fun"><a class="btn" href="/earth">Watch data centres pass whole countries</a></p>
<p class="more-links"><a href="/quiz">Test yourself on ten more</a><a href="/">Look up something you’ve heard</a><button type="button" class="linkish" id="g-again">Guess again</button></p>`;
}

/** The three guesses as slider steps, after the #, so a friend sees how they compare: "/guess#vs=390.260.200". Never sent to a server. */
export const guessHash = (rounds: Round[], guesses: number[]) => `#vs=${rounds.map((r, i) => toStep(r, guesses[i]!)).join('.')}`;
export function friendFromHash(hash: string, rounds: Round[]): number[] | null {
  const m = /^#vs=(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hash);
  if (!m) return null;
  const s = m.slice(1).map(Number);
  return s.every((x) => x <= STEPS) ? s.map((x, i) => fromStep(rounds[i]!, x)) : null;
}

/** Everything the page needs, from the files the site already loads. */
export function guessData(src: AnswersSource, f: { countries: { name: string; demandTWh: number }[]; question: GuessData['question']; next: number }): GuessData {
  const wh = (k: string) => src.ladder.find((r) => r.key === k)!.wh;
  const c = (n: string) => f.countries.find((x) => x.name === n)!.demandTWh;
  return { sweden: c('Sweden'), france: c('France'), now: wh('all') / 1e12, next: f.next, question: f.question, phone: wh('phone') };
}
export const ringLabel = (r: Round) => `${r.anchorName}, ${energy(r.anchor)}`;
export const realLabel = (r: Round) => `${r.realName}, ${energy(r.truth)}`;
/** Where the light waits before anyone touches it: a quarter of the ring. It can't be locked in until it's moved. */
export const waiting = (r: Pick<Round, 'anchor'>) => r.anchor / 4;
