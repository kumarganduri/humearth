// "Press and hold" on the front door: how many homes' whole year of electricity the world's data centres use while
// a finger is down. Pure (no DOM); src/front.ts runs the button. The yearly total and the home are the size
// ladder's and `homes`' own figures, spread evenly over the year, as the counter above it does.

import { timesFit } from './pure';

export const SECONDS_PER_YEAR = 365 * 24 * 3600;
/** More lights than this and they stop meaning anything; the number goes on. */
export const MAX_LIGHTS = 150;

export interface HoldHome { label: string; wh: number }

/** "a typical home in Great Britain" -> "typical homes in Great Britain". */
export const plural = (label: string) => label.replace(/^an? /, '').replace(/\bhome\b/, 'homes');

export const homesIn = (seconds: number, allWh: number, home: HoldHome) => (seconds * allWh) / SECONDS_PER_YEAR / home.wh;

/** "1.8 US homes use in a year", "a US home uses in a year", "15% of what a US home uses in a year". */
export function homesWords(n: number, home: HoldHome): string {
  if (n >= 0.95 && n < 1.05) return `${home.label} uses in a year`;
  if (n < 1) return `${Number((n * 100).toPrecision(2))}% of what ${home.label} uses in a year`;
  return `${timesFit(n)} ${plural(home.label)} use in a year`;
}

const secondsWords = (s: number) => { const t = Math.max(0.1, Math.round(s * 10) / 10); return `${t.toLocaleString('en-US')} second${t === 1 ? '' : 's'}`; };

/** What the visitor reads when they let go. It counts every data centre, and says so. */
export function holdWords(seconds: number, allWh: number, home: HoldHome): string {
  const n = homesIn(seconds, allWh, home);
  return `${secondsWords(seconds)}. In that time the world’s data centres used ${n >= 0.95 ? 'as much electricity as' : 'about'} ${homesWords(n, home)}.`;
}
export const holdShare = (seconds: number, allWh: number, home: HoldHome) => `I held a button for ${holdWords(seconds, allWh, home)} That’s all data centres, not only AI. Try it:`;

export function holdHtml(home: HoldHome): string {
  return `<div class="hold" id="hold-box" data-home-wh="${home.wh}" data-home="${home.label}">
    <p class="hold-do"><button type="button" class="btn" id="hold" aria-describedby="hold-hint">Hold to light up homes</button> <span class="muted" id="hold-hint">Each light is one home’s electricity for a whole year.</span></p>
    <p class="lights" id="hold-lights" aria-hidden="true"></p>
    <p class="hold-said" id="hold-said" aria-live="polite"></p>
    <div class="hold-more" id="hold-more" hidden><div class="share" id="hold-share" data-share-text="" data-share-url="https://humearth.org/#hold-box"><button type="button" class="btn">Share</button><span class="share-done" aria-live="polite"></span></div><p class="hold-note">That’s every data centre, for everything online, not only AI. <a href="/q/world-share">What share of the world’s electricity is that?</a></p></div>
  </div>`;
}
