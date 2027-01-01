// /night ("What never sleeps"): the night floor of US grid zones, the test on Ireland that it failed, and what may be read into it.
// Every figure is worked out from data/night/ (scripts/night.ts). It must never be called an amount of data-centre electricity.
import { dateWords, esc } from '../answers/bits';
import { change, LIMIT, MIN_MW, MIN_NIGHTS, note, SINCE, testDutch, testIreland, testShift, type BritainNight, type EuropeNight, type IrelandNight, type UsNight, type Years } from './floor';
import { EUROPE, ZONES } from './zones';

export const NIGHT_PATH = '/night';
export const START_ZONE = 'PJM DOM';
export interface ZoneRow { id: string; name: string; where: string; states: string; slug?: string; years: [year: number, mw: number][]; mw: number; pct: number; /** An average home's steady use there, in MW, and what to call such homes. */ home?: { mw: number; label: string }; /** The hum of its mains, in Hz. */ mains: 50 | 60 }
export interface NightData { since: number; last: number; to: string; zones: ZoneRow[]; /** Whole countries, outside America. */ isles: ZoneRow[] }
/** Everything a figure on the page can come from. */
export interface NightSources { us: UsNight; ie: IrelandNight; gb: BritainNight; eu: EuropeNight; ladder: { key: string; wh: number }[]; homes: { country: string; kwh: number }[] }

/** The zones worth showing: a name, every year since `SINCE` complete, and big enough that one factory isn't the whole story. */
export function nightData({ us, ie, gb, eu, ladder, homes }: NightSources): NightData {
  const american = { mw: ladder.find((r) => r.key === 'homeyear')!.wh / 8760 / 1e6, label: 'US homes' };
  const homeIn = (country: string, label: string) => ({ mw: homes.find((h) => h.country === country)!.kwh / 8760 / 1e3, label });
  const isle = (id: string, name: string, where: string, states: string, y: Years, home?: ZoneRow['home'], slug?: string): ZoneRow[] => {
    const done = Object.keys(y).map(Number).filter((k) => y[k]!.nights >= MIN_NIGHTS), c = change(y, SINCE, Math.max(...done));
    return c ? [{ id, name, where, states, ...(slug ? { slug } : {}), years: years(y, Math.max(...done)), mw: c.mw, pct: c.pct, ...(home ? { home } : {}), mains: 50 }] : [];
  };
  const last = Number(us.to.slice(0, 4)) - (us.to.slice(5) < '12-01' ? 1 : 0); // a year counts once its quiet spring and autumn are in
  const zones = Object.entries(us.zones).flatMap(([id, y]): ZoneRow[] => {
    const z = ZONES[id], c = change(y, SINCE, last);
    if (!z || !c || y[SINCE]!.mw < MIN_MW) return [];
    return [{ id, name: z.name, where: z.where, states: z.states, ...(z.slug ? { slug: z.slug } : {}), years: years(y, last).filter(([k]) => !(id.startsWith('CISO') && k === 2019)), mw: c.mw, pct: c.pct, home: american, mains: 60 }];
  });
  return { since: SINCE, last, to: us.to, zones: zones.sort((a, b) => b.pct - a.pct), isles: [
    ...isle('IE', 'Ireland', 'The Republic of Ireland', 'Dublin Cork Galway Eire', ie.floors.IE, homeIn('Ireland', 'typical Irish homes'), 'ireland'),
    ...isle('GB', 'Great Britain', 'England, Scotland and Wales', 'UK United Kingdom Britain London Manchester Edinburgh Cardiff Slough', gb.years, homeIn('United Kingdom', 'typical homes in Great Britain'), 'uk'),
    ...isle('NI', 'Northern Ireland', 'The six counties', 'UK United Kingdom Belfast Derry', ie.floors.NI, homeIn('United Kingdom', 'typical homes in Great Britain')),
    ...Object.entries(EUROPE).flatMap(([k, c]) => isle(k, c.name, 'The whole country', c.states, eu.countries[k]!, c.home && homeIn(...c.home), c.slug)),
  ].sort((a, b) => b.pct - a.pct) };
}
/** From the first year that is complete, and without a gap. */
function years(y: Years, last: number): [number, number][] {
  const out: [number, number][] = [];
  for (let k = last; y[k] && y[k]!.nights >= 330; k--) out.unshift([k, y[k]!.mw]);
  return out;
}
const n0 = (x: number) => Math.round(x).toLocaleString('en-US');
const pct = (p: number) => `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(Math.round(p))}%`;
const rose = (p: number) => (Math.abs(p) < 2.5 ? 'hardly changed' : `${p > 0 ? 'rose' : 'fell'} ${Math.abs(Math.round(p))}%`);

/** The floor, year by year: columns from zero, so their heights can be compared. */
export function chartHtml(z: ZoneRow): string {
  const W = 640, H = 260, top = 34, base = 224, max = Math.max(...z.years.map(([, v]) => v)), step = W / z.years.length, w = Math.min(64, step - 10);
  const h = (v: number) => ((base - top) * v) / max;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${z.name}, the quietest nights of each year in megawatts: ${z.years.map(([y, v]) => `${y}, ${n0(v)}`).join('; ')}.`)}">${z.years.map(([y, v], i) => { const x = i * step + (step - w) / 2; return `<g class="nt-bar" data-i="${i}"><rect x="${x.toFixed(1)}" y="${(base - h(v)).toFixed(1)}" width="${w.toFixed(1)}" height="${h(v).toFixed(1)}" rx="3"/><text x="${(x + w / 2).toFixed(1)}" y="${(base - h(v) - 9).toFixed(1)}" class="v">${n0(v)}</text><text x="${(x + w / 2).toFixed(1)}" y="${base + 22}" class="y">${y}</text></g>`; }).join('')}<line x1="0" x2="${W}" y1="${base}" y2="${base}"/></svg>`;
}
const aboutHomes = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')} million` : n0(Number(n.toPrecision(2))));
/** What the chart says, in a sentence or two. */
export function sayZone(z: ZoneRow, d: Pick<NightData, 'since'>): string {
  const [, v1] = z.years.at(-1)!, [y0, v0] = z.years.find(([y]) => y !== 2020 && !(y === 2021 && z.id.startsWith('ERCO'))) ?? z.years[0]!; // the lockdown year, and the Texas blackout, are no starting point
  const p = (x: number) => (Math.abs(x) < 2.5 ? 'about the same as' : `${Math.abs(Math.round(x))}% ${x > 0 ? 'more' : 'less'} than`), longer = y0 < d.since ? `, and ${p((v1 / v0 - 1) * 100)} in ${y0}` : '';
  const homes = z.mw >= 50 && z.home ? ` The rise since ${d.since} is as much as about ${aboutHomes(z.mw / z.home.mw)} ${z.home.label} use on average.` : '';
  return `On its quietest nights ${z.name} uses ${n0(v1)} MW. That is ${p(z.pct)} in ${d.since}${longer}${z.years.at(-1)![0] < Number(new Date().getUTCFullYear()) ? ` (figures to ${z.years.at(-1)![0]})` : ''}.${homes}`;
}
export function zoneHtml(z: ZoneRow, d: NightData): string {
  return `<h3 id="nt-name">${esc(z.name)}</h3><p class="muted">${esc(z.where)}.</p><figure class="nt-fig">${chartHtml(z)}<figcaption>Megawatts, average of the 20 quietest nights of each year</figcaption></figure><p id="nt-said">${esc(sayZone(z, d))}</p>${z.slug ? `<p><a href="/q/${z.slug}">What Hum knows about data centres there</a></p>` : ''}`;
}
/** The note goes from 60 Hz up as the load does. */
export const notesOf = (z: ZoneRow): number[] => z.years.map(([, v]) => note(v, z.years[0]![1], z.mains));

const rowHtml = (z: ZoneRow) => `<li><button type="button" class="nt-row" data-zone="${esc(z.id)}"><span>${esc(z.name)}</span> <b class="num">${pct(z.pct)}</b> <span class="muted">${n0(z.years.at(-1)![1])} MW</span></button></li>`;

export function nightBody(all0: NightSources): string {
  const { us, ie } = all0, d = nightData(all0), s2 = testShift(ie), dutch = testDutch(all0.eu), z = d.zones.find((x) => x.id === START_ZONE)!, t = testIreland(ie), up = d.zones.filter((x) => x.pct >= 2.5), down = d.zones.filter((x) => x.pct <= -2.5).reverse(), flat = d.zones.length - up.length - down.length;
  const all = d.zones.reduce((s, x) => s + x.mw, 0), f = ie.floors.IE, ni = ie.floors.NI, share = t.meters / t.floor;
  return `<article class="answer about night">
<h1>What never sleeps</h1>
<p class="lede">At four in the morning on a mild night, almost everything is off. No heating, no air conditioning, shops shut, people asleep. The electricity a place still uses then is its night floor. In Virginia, the world’s busiest place for data centres, the floor ${rose(z.pct)} from ${d.since} to ${d.last}.</p>
<section class="nt-stage" aria-labelledby="nt-name">
<div id="nt-zone">${zoneHtml(z, d)}</div>
<p class="nt-do js-only"><button type="button" class="btn solid" id="nt-play">Hear it change</button> <span class="muted">Mains electricity hums: at 60 Hz in America, at 50 Hz in Europe. The note starts there and goes up as the floor does. Twice the power would be one octave.</span></p>
<p class="nt-find js-only"><label for="nt-q">Another place</label> <input id="nt-q" type="search" autocomplete="off" placeholder="Omaha, Ohio or Denmark" /></p>
<ul id="nt-hits" class="nt-list" hidden></ul>
<p class="sr-only" id="nt-say" role="status"></p>
</section>

<h2>Where the night got heavier</h2>
<p>Hum worked this out for ${d.zones.length} parts of the US grid, from the figures the grids themselves publish every hour. From ${d.since} to ${d.last} the floor rose in ${up.length}, fell in ${down.length} and hardly changed in ${flat}. Virginia’s zone alone makes up ${Math.round((z.mw / all) * 100)}% of the whole rise.</p>
<ol class="nt-list">${up.slice(0, 12).map(rowHtml).join('')}</ol>
<details><summary>All ${d.zones.length} zones</summary><ol class="nt-list">${d.zones.map(rowHtml).join('')}</ol></details>

<h2>Across the Atlantic</h2>
<p>Most of Europe’s nights have changed far less. Ireland’s rose the most, and data centres there use a larger share of the electricity than anywhere else in the EU. In ${d.isles.filter((x) => x.pct < 2.5).length} of these ${d.isles.length} places the floor hardly rose, or fell. Keep in mind that 2022 was the year of the energy crisis, when many people and factories used less. The figures run to ${Object.values(all0.eu.countries).reduce((m, y) => Math.max(m, ...Object.keys(y).map(Number).filter((k) => y[k]!.nights >= MIN_NIGHTS)), 0)}, and to ${d.last} for Ireland, Northern Ireland and Britain.</p>
<ol class="nt-list">${d.isles.map(rowHtml).join('')}</ol>

<h2 id="test">Is it data centres?</h2>
<p>Partly, and nobody can say how much from this alone. Hum tried to find out, and <b>${t.passed ? 'the method passed its test' : 'the method failed its own test'}</b>.${s2 ? ' So did a second one.' : ''}</p>
<p>Data centres run day and night, so a rising floor should show them. Ireland can check that, because its statistics office reads data centres’ own meters. Before looking, Hum wrote down the rule: if the rise in the floor is more than ${LIMIT * 100}% away from what the meters say, don’t use it to count data centres.</p>
<div class="nt-test">
<p><b class="num">+${n0(t.floor)} MW</b> <span>how much Ireland’s night floor rose, ${t.from} to ${t.to}</span></p>
<p><b class="num">+${n0(t.meters)} MW</b> <span>what the meters say data centres added, as a steady load</span></p>
<p><b class="num">${Math.round(Math.abs(t.off) * 100)}% ${t.off > 0 ? 'too high' : 'too low'}</b> <span>so Hum doesn’t use the floor to count data centres anywhere</span></p>
</div>
<p>Something else grew at night too. Still, in Ireland data centres added as much as ${Math.round(share * 100)}% of the rise. And in Northern Ireland, on the same island with the same weather, the floor went from ${n0(ni[t.from]!.mw)} to ${n0(ni[t.to]!.mw)} MW from ${t.from} to ${t.to}, while Ireland’s went from ${n0(f[t.from]!.mw)} to ${n0(f[t.to]!.mw)}.${ni[d.last] && d.last > t.to && ni[d.last]!.mw > ni[t.to]!.mw * 1.025 ? ` In ${d.last} Northern Ireland’s rose again, to ${n0(ni[d.last]!.mw)} MW.` : ''}</p>

${s2 ? `<h3>The second try</h3>
<p>Data centres are flat: they use nearly the same day and night. Other demand comes in waves. So instead of the floor, Hum measured how far the whole range of winter’s dark hours had moved up. This time the recipe and the pass mark were <a href="https://github.com/kumarganduri/humearth/blob/main/docs/sources/night-method-2.md" rel="noopener noreferrer">written down</a> and signed by an outside clock on ${dateWords(ie.shift!.sealed.slice(0, 10))}, before it was run on anything.</p>
<p>It said +${n0(s2.mw)} MW. The meters say +${n0(s2.meters)}. That is ${Math.round(Math.abs(s2.off) * 100)}% ${s2.off > 0 ? 'too high' : 'too low'}: it failed, and by more. The rest of Ireland’s demand has become flatter too, so its waves got smaller while the sea rose. From the outside, that looks just like a data centre.</p>
<p>The sealed plan had a second country: the Netherlands, which also counts its data centres. It failed there too. The estimates went ${dutch.rows.map((r) => `${r.mw > 0 ? '+' : '−'}${n0(Math.abs(r.mw))}`).join(', ')} MW from ${dutch.rows[0]!.y} to ${dutch.rows.at(-1)!.y}, while the count climbed steadily from +${dutch.rows[0]!.meters} to +${dutch.rows.at(-1)!.meters}. The last year came within ${Math.round(dutch.last * 100)}%, by luck.</p>
<p>Hum’s conclusion: a grid’s total alone can’t tell you what its data centres use. Somebody has to read the meters, and <a href="/missing">say so</a>.</p>` : ''}

<h2>What else never sleeps</h2>
<ul class="plain">
<li><b>Factories and mines on night shift, oil and gas pumps, and Bitcoin mining.</b> Far West Texas has a lot of oil and gas.</li>
<li><b>Electric cars that charge overnight,</b> and heat pumps on a cool night.</li>
<li><b>More people.</b> Every home has a fridge.</li>
<li><b>Things that got better.</b> Better bulbs and fridges pull the floor down, so new loads can hide behind them.</li></ul>
<h2>What to keep in mind</h2>
<ul class="plain">
<li><b>Zones follow power companies, not state lines.</b> Some states have several, and much of the south-east and the west isn’t split up in these figures at all.</li>
<li><b>Hum compares from ${d.since}.</b> Lockdowns and long blackouts before that made some nights too quiet. The charts show the years before where they are complete, except California’s 2019, a year of planned blackouts.</li>
<li><b>One thing changed after the test was written down.</b> “The quietest hours” first meant any time of day. With many solar roofs, that can be noon. So only midnight to six counts now. The Irish result was the same either way.</li>
<li><b>Not every European country is here.</b> Hum left out the smallest, and Switzerland, whose figures jump from one year to the next.</li>
<li><b>Small zones of the US grid are left out:</b> under ${n0(MIN_MW)} MW in ${d.since}, one factory can be the whole story.</li></ul>
<h2>Check it yourself</h2>
<p>The figures come from <a href="${esc(us.source.replace('/sixMonthFiles', '/about'))}" rel="noopener noreferrer">the US Energy Information Administration’s hourly grid data</a> (to ${dateWords(us.to)}), <a href="${esc(all0.gb.source)}" rel="noopener noreferrer">Britain’s grid operator, NESO</a>, <a href="${esc(all0.eu.source)}" rel="noopener noreferrer">ENTSO-E, the association of Europe’s grid operators</a>, <a href="https://www.cbs.nl/en-gb/news/2026/47/data-centres-consume-5-percent-of-the-netherlands-electricity" rel="noopener noreferrer">Statistics Netherlands</a>, <a href="https://www.eirgrid.ie/grid/system-and-renewable-data-reports" rel="noopener noreferrer">EirGrid’s system data</a> and <a href="https://data.cso.ie/table/MEC02" rel="noopener noreferrer">Ireland’s Central Statistics Office, table MEC02</a>. In a copy of <a href="https://github.com/kumarganduri/humearth" rel="noopener noreferrer">Hum’s code</a>, <code>npm run night -- --all</code> works everything out again from the raw files. <a href="/data/night.json">The results as a file</a>.</p>
<p>See also <a href="/missing">the missing numbers</a>: what you can do when an office has the real figure.</p>
<script type="application/json" id="nt-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>
</article>`;
}
