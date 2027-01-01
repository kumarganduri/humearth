// "What would change it most", on Your year of AI. Pure strings; src/year.ts keeps which changes are switched on.
//
//   the visitor's week ──> changes(): what they could do less of, biggest saving first, each worked out by yearResult
//   the ones switched on ──> after(): the new week ──> "3.1 kWh instead of 7.9: 61% less"
//   everything they use ──> scaleLine(): next to the beef in one burger, so nobody spends their effort in the wrong place
//
// Every figure is the calculator's own or a sum in answers.source.json (`et_burger`), never typed in.

import type { Constants, Usage } from '../footprint/types';
import { esc, formatNumber } from './format';
import { about, co2Of, energyOf, yearResult } from './year';

export type ChangeKey = 'videos' | 'pictures' | 'questions';
export interface Change { key: ChangeKey; label: string; /** Middle Wh a year. */ savedWh: number }

const less: Record<ChangeKey, (u: Usage) => Usage> = {
  videos: (u) => ({ ...u, videosPerWeek: 0 }),
  // Exactly half, as the button says (an average over the year: three a week becomes three a fortnight). One becomes none.
  pictures: (u) => ({ ...u, picturesPerWeek: u.picturesPerWeek > 1 ? u.picturesPerWeek / 2 : 0 }),
  questions: (u) => ({ ...u, questionsPerDay: u.questionsPerDay > 1 ? u.questionsPerDay / 2 : 0 }),
};
const wh = (u: Usage, c: Constants) => yearResult(u, c, true).wh.mid;
const kwh = (n: number) => { const s = energyOf({ low: n, mid: n, high: n }); return `${formatNumber(s.r.mid)} ${s.unit}`; };

/** What this person could do less of, from their own week. Nothing they don't do is offered. */
export function changes(u: Usage, c: Constants): Change[] {
  const label: Record<ChangeKey, string> = {
    videos: u.videosPerWeek === 1 ? 'Skip your one short AI video a week' : `Skip your ${u.videosPerWeek} short AI videos a week`,
    pictures: u.picturesPerWeek === 1 ? 'Skip your one AI picture a week' : 'Make half as many AI pictures',
    questions: u.questionsPerDay === 1 ? 'Skip your one question a day' : 'Ask half as many questions',
  };
  const now = wh(u, c);
  return (['videos', 'pictures', 'questions'] as ChangeKey[])
    .map((key) => ({ key, label: label[key], savedWh: now - wh(less[key](u), c) }))
    .filter((x) => x.savedWh > 0)
    .sort((a, b) => b.savedWh - a.savedWh);
}

export const after = (u: Usage, on: Iterable<ChangeKey>): Usage => [...on].reduce((v, k) => less[k](v), u);

/** "Your year would be 3.1 kWh instead of 7.9 kWh: 61% less." */
export function afterLine(u: Usage, on: ChangeKey[], c: Constants): string {
  const now = wh(u, c), then = wh(after(u, on), c);
  if (!on.length || now === then) return 'Switch one on to see what it changes.';
  if (then === 0) return `Your year would be nothing instead of ${kwh(now)}.`;
  const pct = ((now - then) / now) * 100;
  return `Your year would be ${kwh(then)} instead of ${kwh(now)}: ${pct < 1 ? 'less than 1' : Math.round(pct)}% less.`;
}

/** All of someone's AI year next to one burger, so the effort goes where it counts. */
export function scaleLine(u: Usage, c: Constants, burgerKg: number, left = false): string {
  const kg = yearResult(u, c, true).co2g.mid / 1000;
  if (kg === 0) return '';
  const all = co2Of({ low: kg * 1000, mid: kg * 1000, high: kg * 1000 }), x = burgerKg / kg;
  const next = x >= 1.5 ? `about ${about(x)} times as much` : x > 1 / 1.5 ? 'about as much' : `so your year is about ${about(1 / x)} burgers`;
  return `${left ? 'What is left' : 'All of it together'} makes about ${formatNumber(all.r.mid)} ${all.unit} of CO₂ a year. The beef in one burger makes about ${about(burgerKg)} kg of CO₂e: ${next}.`;
}

export function changeHtml(u: Usage, on: ChangeKey[], c: Constants, burgerKg: number): string {
  const list = changes(u, c);
  if (!list.length) return '<p class="muted">Move a slider above zero to see what you could change.</p>';
  const on_ = on.filter((k) => list.some((x) => x.key === k)), then = scaleLine(after(u, on_), c, burgerKg, on_.length > 0);
  const rows = list.map((x) => `<li><button type="button" class="chg" data-change="${x.key}" aria-pressed="${on.includes(x.key)}"><span class="box" aria-hidden="true"></span><span class="w">${esc(x.label)}</span><span class="s num">saves ${esc(kwh(x.savedWh))} a year</span></button></li>`).join('');
  return `<ul class="chgs">${rows}</ul>
<p class="chg-after" id="y-after">${esc(afterLine(u, on.filter((k) => list.some((x) => x.key === k)), c))}</p>
<p class="chg-scale">${esc(then)} <a href="/q/everyday-things">AI next to everyday things</a>.</p>
<p><a href="/lighter">Settings that cut it without asking less</a></p>`;
}
