// npm run build:og (part of `npm run build`, after vite build): renders the link-preview cards to
// dist/og/<page>.png from the same data the site ships. Fonts are the site's own (woff2 decompressed to TTF
// for the renderer); no system fonts, so the cards look the same on every machine.

import { openLots, type Lot } from '../src/lots/ledger';
import { existsSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
// @ts-expect-error: wawoff2 ships no types
import { decompress } from 'wawoff2';
import { cardSvg, OG_PAGES, OG_W, personalCardSvg, type OgData } from '../src/present/og';
import { resultRange } from '../src/present/share-preview';
import { answerCardSvg } from '../src/answers/og';
import { nbsp, type Spanish } from '../src/i18n/check';
import { STAMP_ES } from '../src/i18n/page';
import { CARD_PAGES, pageCardSvg, placeCardSvg, topicCardSvg } from '../src/answers/cards';
import { PLACES } from '../src/answers/places';
import { topicSlug } from '../src/answers/render';
import { CATEGORIES } from '../src/answers/types';
import { yearCompare } from '../src/present/year';
import type { AnswersSource } from '../src/answers/types';
// @ts-expect-error: upng-js ships no types
import UPNG from 'upng-js';

const read = <T>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T;
const FONTS = ['instrument-serif-latin-400-normal', 'atkinson-hyperlegible-next-latin-400-normal', 'atkinson-hyperlegible-next-latin-700-normal', 'atkinson-hyperlegible-mono-latin-600-normal'];

const dir = mkdtempSync(join(tmpdir(), 'hum-og-'));
const fontFiles: string[] = [];
for (const f of FONTS) {
  const ttf = Buffer.from(await decompress(readFileSync(`public/fonts/${f}.woff2`)));
  const out = join(dir, `${f}.ttf`);
  writeFileSync(out, ttf);
  fontFiles.push(out);
}

/** The mono font file names its own family "… Mono ExtraLight" (its variable source's default), and the renderer
 *  matches on that name; asked for the CSS name it silently falls back to the body font. */
const MONO_IN_FILE = 'Atkinson Hyperlegible Mono ExtraLight';
const draw = (svg: string) =>
  new Resvg(svg.replaceAll('font-family="Atkinson Hyperlegible Mono"', `font-family="${MONO_IN_FILE}"`), { fitTo: { mode: 'width', value: OG_W }, font: { fontFiles, loadSystemFonts: false, defaultFontFamily: 'Atkinson Hyperlegible Next' } });

const d: OgData = {
  series: read('public/data/series.json'),
  countries: read('public/data/countries.json'),
  constants: read('public/data/constants.json'),
  world: read('public/data/world.json'),
  hubs: read('public/data/hubs.json'),
  grids: read('public/data/grids.json'),
  impacts: read('public/data/impacts.json'),
  year: yearCompare(read<AnswersSource>('data/sources/answers.source.json')),
  ...(existsSync('data/freshness.json') ? { freshness: read<{ checkedOn: string; counts: Record<string, number> }>('data/freshness.json') } : {}),
};

// A missing family fails silently, so check it: in a monospaced font these two are equally wide.
const monoWidth = (t: string) => draw(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><text x="0" y="99" font-family="Atkinson Hyperlegible Mono" font-weight="600" font-size="40">${t}</text></svg>`).getBBox()?.width ?? 0;
if (Math.abs(monoWidth('HiiiiiiiH') - monoWidth('HMMMMMMMH')) > 2) throw new Error(`the cards' number font isn't loading: no family called "${MONO_IN_FILE}" in the font files`);

mkdirSync('dist/og', { recursive: true });
for (const page of OG_PAGES) {
  const png = draw(cardSvg(page, d)).render().asPng();
  writeFileSync(`dist/og/${page}.png`, png);
  console.log(`wrote dist/og/${page}.png (${Math.round(png.length / 1024)} KB)`);
}

// Personal /2030 cards: one per whole million tonnes the page can produce (functions/2030.ts picks one).
const { min, max } = resultRange(d.series, d.constants, d.grids);
mkdirSync('dist/og/2030', { recursive: true });
let bytes = 0;
for (let mt = min; mt <= max; mt++) {
  const img = draw(personalCardSvg(mt, d)).render();
  // 256-colour palette: these cards use a handful of flat colours, so this is ~23 KB instead of ~54 KB, same look.
  const png = Buffer.from(UPNG.encode([new Uint8Array(img.pixels).buffer], img.width, img.height, 256));
  writeFileSync(`dist/og/2030/${mt}.png`, png);
  bytes += png.length;
}
console.log(`wrote dist/og/2030/${min}..${max}.png (${max - min + 1} cards, ${(bytes / 1048576).toFixed(1)} MB, ~${Math.round(bytes / (max - min + 1) / 1024)} KB each)`);

// Answer pages: one card each, showing the question and Hum's verdict (or the result).
const answersSource = read<AnswersSource>('data/sources/answers.source.json'), codes = openLots(read<Lot[]>('data/lots.json'));
const answers = answersSource.answers;
mkdirSync('dist/og/q', { recursive: true });
for (const a of answers) {
  const img = draw(answerCardSvg(a, codes.get(a.slug)?.code)).render();
  writeFileSync(`dist/og/q/${a.slug}.png`, Buffer.from(UPNG.encode([new Uint8Array(img.pixels).buffer], img.width, img.height, 256)));
}
// The same for the answers in Spanish: what a link looks like in a chat in Mexico or Chile.
const es = read<Spanish>('data/i18n/es.json');
mkdirSync('dist/og/es', { recursive: true });
for (const [slug, t] of Object.entries(es.answers)) {
  const a = answers.find((x) => x.slug === slug)!, img = draw(answerCardSvg({ ...a, q: nbsp(t.q), result: nbsp(t.result), heard: t.heard }, undefined, { stamp: a.stamp ? STAMP_ES[a.stamp][1] : '', path: '/es/q/', foot: 'cada número con su fuente' })).render();
  writeFileSync(`dist/og/es/${slug}.png`, Buffer.from(UPNG.encode([new Uint8Array(img.pixels).buffer], img.width, img.height, 256)));
}
{
  const img = draw(answerCardSvg({ slug: 'cerca', q: '¿Planean un centro de datos cerca de ti?', result: 'Ocho preguntas para la reunión, y lo que se sabe' }, undefined, { stamp: '', path: '/es/', foot: 'cada número con su fuente' })).render();
  writeFileSync('dist/og/es/cerca.png', Buffer.from(UPNG.encode([new Uint8Array(img.pixels).buffer], img.width, img.height, 256)));
}
console.log(`wrote dist/og/q/*.png (${answers.length} answer cards, ${Object.keys(es.answers).length} in Spanish)`);

// The generated pages that aren't answers (/quiz, /convert, /claims…): one card each.
mkdirSync('dist/og/topics', { recursive: true });
mkdirSync('dist/og/place', { recursive: true });
const topics = CATEGORIES.filter((c) => answers.some((a) => a.cat === c));
const cards: [string, string][] = [...CARD_PAGES.map((p): [string, string] => [p, pageCardSvg(p, answersSource)]), ...topics.map((c): [string, string] => [`topics/${topicSlug(c)}`, topicCardSvg(c, answersSource)]), ...PLACES.map((p): [string, string] => [`place/${p.slug}`, placeCardSvg(p, answersSource)])];
for (const [page, svg] of cards) {
  const img = draw(svg).render();
  writeFileSync(`dist/og/${page}.png`, Buffer.from(UPNG.encode([new Uint8Array(img.pixels).buffer], img.width, img.height, 256)));
}
console.log(`wrote dist/og/{${cards.map(([p]) => p).join(',')}}.png`);

// Home-screen icons (public/manifest.webmanifest, apple-touch-icon): the favicon's two circles on the site's
// night colour, kept inside the middle 62% so a round or squircle mask never cuts them.
const marks = /<svg[^>]*>(.*)<\/svg>/s.exec(readFileSync('public/favicon.svg', 'utf8'))![1]!;
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0B0D12"/><g transform="translate(16 16) scale(.62) translate(-16.25 -16.75)">${marks}</g></svg>`;
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]] as const) {
  writeFileSync(`dist/og/${name}.png`, new Resvg(iconSvg, { fitTo: { mode: 'width', value: size } }).render().asPng());
}
console.log('wrote dist/og/icon-192.png, icon-512.png, apple-touch-icon.png');
