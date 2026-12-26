// "Put the kettle on": what one request's electricity would do as heat to a litre of water. Pure.
//
//   0 °C ──15░░░░░░░░░░░░░░░░░░░░░░ 100 °C      15.3 °C   one typical question
//        ──15████████████████████░░             92 °C     one short AI video
//
// Everything rests on one sum in answers.source.json, `kettle_wh`: the electricity to take a litre from a cold tap to
// boiling. It is heat, never water used: the words say so, because the same page also counts cooling water.

import { esc, formatNumber } from './format';
import { perRequest, type RequestKind, type Triple } from '../footprint/rates';
import type { Constants } from '../footprint/types';

/** The two ends of `kettle_wh` (a test holds them to its sum). */
export const TAP_C = 15, BOIL_C = 100;

/** How hot a litre gets, and how many litres it would bring to the boil. */
export function warm(wh: number, boilWh: number): { celsius: number; litresBoiled: number } {
  return { celsius: Math.min(BOIL_C, TAP_C + ((BOIL_C - TAP_C) * wh) / boilWh), litresBoiled: wh / boilWh };
}

/** "15.3 °C", "92 °C": a decimal only while the change is small enough to need one. */
export const degrees = (c: number) => `${c < 20 ? (Math.round(c * 10) / 10).toFixed(1) : Math.round(c)} °C`;

/** The published range in the same terms: "15.2 to 17.5 °C", or past boiling, in litres. */
export function warmRange(t: Triple, boilWh: number): string {
  const lo = warm(t[0], boilWh), hi = warm(t[2], boilWh);
  if (hi.litresBoiled <= 1) return `Published figures: ${degrees(lo.celsius).replace(' °C', '')} to ${degrees(hi.celsius)}`;
  return `Published figures differ a lot: from ${degrees(lo.celsius)} to enough to boil ${formatNumber(Number(hi.litresBoiled.toPrecision(2)))} litres`;
}

/** For the end of the trip. */
export function warmSentence(kind: RequestKind, c: Constants, boilWh: number): string {
  return `As heat, that one ${kind} would warm a litre of water from ${TAP_C} °C to about <b class="derived">${degrees(warm(perRequest(kind, c).wh[1], boilWh).celsius)}</b>.`;
}

const ROWS: { kind: RequestKind; label: string }[] = [{ kind: 'question', label: 'One typical question' }, { kind: 'picture', label: 'One AI picture' }, { kind: 'video', label: 'One short AI video' }];

export function warmHtml(c: Constants, boilWh: number): string {
  const rows = ROWS.map(({ kind, label }) => {
    const wh = perRequest(kind, c).wh, w = warm(wh[1], boilWh);
    return `<li data-kind="${kind}"><span class="w-what">${esc(label)}</span><span class="w-deg num derived">${degrees(w.celsius)}</span><svg class="w-bar" viewBox="0 0 ${BOIL_C} 6" preserveAspectRatio="none" aria-hidden="true"><rect class="w-all" width="${BOIL_C}" height="6"/><rect class="w-tap" width="${TAP_C}" height="6"/><rect class="w-up" x="${TAP_C}" width="${Math.max(0.3, w.celsius - TAP_C).toFixed(2)}" height="6"/></svg><span class="w-rng">${esc(warmRange(wh, boilWh))}</span></li>`;
  }).join('');
  const toBoil = Number((boilWh / perRequest('question', c).wh[1]).toPrecision(2));
  return `<section class="col" aria-labelledby="w-h">
  <h2 id="w-h">Put the kettle on</h2>
  <p>Electricity is hard to picture. Heat isn’t. If a request’s electricity warmed a litre of cold tap water instead, this is how hot the water would get.</p>
  <ul class="warm" id="warm" data-boil-wh="${boilWh}">${rows}</ul>
  <p class="w-ends" aria-hidden="true"><span>0 °C</span><span>boiling</span></p>
  <p>To boil that litre you would need about <span class="derived">${formatNumber(toBoil)}</span> typical questions, or about <span class="derived">${formatNumber(Number((boilWh / perRequest('video', c).wh[1]).toPrecision(2)))}</span> short AI videos.</p>
  <p class="src">This is about heat, not the water a data centre uses. Water starting at ${TAP_C} °C, with none of the heat lost, by <a href="/q/pictures-and-video">Hum’s sum from physics</a>.</p>
</section>`;
}
