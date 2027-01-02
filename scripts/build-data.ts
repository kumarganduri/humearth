// npm run build:data
// Validates the sourced numbers and writes public/data/constants.json. Fails the build on any problem.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { buildConstants, buildCountries, buildGrids, buildImpacts, buildHubs, buildSeries, DataValidationError, type ChangelogEntry } from './lib/build';
import { buildWorld } from './lib/world';
import type { Constants, GridsFile, HubsFile, ImpactsFile } from '../src/footprint/types';
import type { CountriesFile, SeriesFile } from '../src/footprint/series-types';
import { renderPage } from '../src/how/render';
import { renderHero } from '../src/present/hero';
import { changeHtml } from '../src/present/change';
import { questionPageHtml } from '../src/present/question';
import { livePageHtml } from '../src/present/live';
import { simPageHtml } from '../src/present/sim';
import { extractInlineStyles } from '../src/present/inline-styles';
import { validateAnswersSource } from '../src/answers/schema';
import { answerPages, answersFile, feedXml, FOOTER_HTML, homeBody, pageShell, REPO, sitemapXml, todayBody } from '../src/answers/pages';
import { answersCsv, dataBody, sourcesCsv } from '../src/answers/data';
import { pageCard } from '../src/answers/cards';
import { placePages } from '../src/answers/place';
import { GUESS_PATH, guessBody, guessData, guessRounds } from '../src/answers/guess';
import { dataLd, sumsCsv } from '../src/answers/extra';
import { homesData } from '../src/answers/render';
import { YEAR_PATH, yearCompare, yearPageHtml } from '../src/present/year';
import { quoteRows, sourcesBody } from '../src/how/sources';
import type { FreshnessFile } from './lib/freshness';
import { readdirSync } from 'node:fs';
import { dayNumber } from '../src/answers/pure';
import { buildPool, dayNumber as dailyDay, questionFor } from '../src/daily/pool';
import { cardHtml as dailyCardHtml } from '../src/daily/view';
import type { AnswersSource } from '../src/answers/types';
import { audit, fingerprint } from '../src/witness/log';
import { witnessBody, witnessFile, WITNESS_PATH } from '../src/witness/page';
import { loadWitness, stampedAt } from './lib/witness-files';
import { calendarIcs, promisesBody, PROMISES_PATH } from '../src/answers/promises';
import { exampleFrom, whereBody, WHERE_PATH } from '../src/where/page';
import { translationErrors, type Spanish } from '../src/i18n/check';
import { sealOf } from './lib/seal';
import { shown } from '../src/lots/code';
import { openLots, stateOf } from '../src/lots/ledger';
import { badgeSvg, CODE_PATH, codeBody, lotBody, recallsXml } from '../src/lots/page';
import { lotPath, STATES } from '../src/lots/words';
import { auditLots, lotsFor, publishedLots } from './lib/lots';
import type { BritainNight, EuropeNight, IrelandNight, UsNight } from '../src/night/floor';
import { nightBody, nightData, NIGHT_PATH } from '../src/night/page';
import { machineData } from '../src/mouth/data';
import { llmsTxt } from '../src/mouth/page';
import { mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SOURCE = 'data/sources/constants.source.json';
const OUT = 'public/data/constants.json';
const CHANGELOG = 'public/data/changelog.json'; // public: How We Know shows it
const HUBS_SOURCE = 'data/sources/hubs.source.json';
const HUBS_OUT = 'public/data/hubs.json';
const SERIES_SOURCE = 'data/sources/series.source.json';
const SERIES_OUT = 'public/data/series.json';
const COUNTRIES_SOURCE = 'data/sources/countries.source.json';
const COUNTRIES_OUT = 'public/data/countries.json';
const GRIDS_SOURCE = 'data/sources/grids.source.json';
const GRIDS_OUT = 'public/data/grids.json';
const IMPACTS_SOURCE = 'data/sources/impacts.source.json';
const IMPACTS_OUT = 'public/data/impacts.json';
const WORLD_OUT = 'public/data/world.json'; // country shapes for the Earth home
const HERO_OUT = 'src/hero.generated.html'; // prebuilt first screen (inlined into index.html by vite.config.ts)
const QUESTION_OUT = 'src/question.generated.html'; // /question, prebuilt (works with scripts off)
const LIVE_OUT = 'src/live.generated.html'; // /live, prebuilt per-second rates
const SIM_OUT = 'src/sim.generated.html'; // /2030 at its starting point
const SIM_CSS_OUT = 'src/sim.generated.css'; // its inline styles, moved out for the CSP
const HERO_CSS_OUT = 'src/hero.generated.css'; // its inline styles, moved out for the CSP (style-src 'self')
const ANSWERS_SOURCE = 'data/sources/answers.source.json';
const ANSWERS_OUT = 'public/data/answers.json'; // the deck, search and Today (no quotes)
const HOME_OUT = 'src/home.generated.html'; // the v4 front door (inlined into index.html)
const TODAY_OUT = 'src/today.generated.html'; // /today's shell
const HOW_OUT = 'src/how/content.generated.html'; // prerendered How We Know body (inlined by vite.config.ts)

const readJson = <T>(p: string): T | null => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : null);

try {
  const today = new Date().toISOString().slice(0, 10);
  const { constants, changelog } = buildConstants(readJson(SOURCE), readJson<Constants>(OUT), today);
  if (!changelog) {
    console.log(`constants unchanged (v${constants.constantsVersion}, ${constants.contentHash})`);
  } else {
    writeFileSync(OUT, `${JSON.stringify(constants, null, 2)}\n`);
    const log = readJson<ChangelogEntry[]>(CHANGELOG) ?? [];
    log.push(changelog);
    writeFileSync(CHANGELOG, `${JSON.stringify(log, null, 2)}\n`);
    console.log(`wrote ${OUT} v${constants.constantsVersion} (${constants.contentHash}); ${changelog.changes.length} value(s) changed`);
  }
  const hubs = buildHubs(readJson(HUBS_SOURCE), readJson<HubsFile>(HUBS_OUT), today);
  if (!hubs) console.log('hubs unchanged');
  else {
    writeFileSync(HUBS_OUT, `${JSON.stringify(hubs, null, 2)}\n`);
    console.log(`wrote ${HUBS_OUT}: ${hubs.hubs.length} hubs (${hubs.contentHash})`);
  }
  const series = buildSeries(readJson(SERIES_SOURCE), readJson<SeriesFile>(SERIES_OUT), today);
  if (!series) console.log('series unchanged');
  else {
    writeFileSync(SERIES_OUT, `${JSON.stringify(series, null, 2)}\n`);
    console.log(`wrote ${SERIES_OUT}: ${series.firstYear}-${series.lastYear} (${series.contentHash})`);
  }
  const countries = buildCountries(readJson(COUNTRIES_SOURCE), readJson<CountriesFile>(COUNTRIES_OUT), today);
  if (!countries) console.log('countries unchanged');
  else {
    writeFileSync(COUNTRIES_OUT, `${JSON.stringify(countries, null, 2)}\n`);
    console.log(`wrote ${COUNTRIES_OUT}: ${countries.countries.length} countries, ${countries.year} (${countries.contentHash})`);
  }
  const impacts = buildImpacts(readJson(IMPACTS_SOURCE), readJson<ImpactsFile>(IMPACTS_OUT), today);
  if (!impacts) console.log('impacts unchanged');
  else {
    writeFileSync(IMPACTS_OUT, `${JSON.stringify(impacts, null, 2)}\n`);
    console.log(`wrote ${IMPACTS_OUT}: ${impacts.tiles.length} named cases, ${impacts.practices.length} practices (${impacts.contentHash})`);
  }
  const grids = buildGrids(readJson(GRIDS_SOURCE), readJson<GridsFile>(GRIDS_OUT), today);
  if (!grids) console.log('grids unchanged');
  else {
    writeFileSync(GRIDS_OUT, `${JSON.stringify(grids, null, 2)}\n`);
    console.log(`wrote ${GRIDS_OUT}: ${grids.grids.length} grids (${grids.contentHash})`);
  }
  const world = `${JSON.stringify(buildWorld())}\n`;
  if (!existsSync(WORLD_OUT) || readFileSync(WORLD_OUT, 'utf8') !== world) {
    writeFileSync(WORLD_OUT, world);
    console.log(`wrote ${WORLD_OUT} (${Math.round(world.length / 1024)} KB)`);
  }
  // How We Know, prerendered from exactly what the site ships.
  const html = `<!-- GENERATED by scripts/build-data.ts from public/data. Do not edit; run \`npm run build:data\`. -->\n${renderPage(
    readJson<Constants>(OUT)!,
    readJson<HubsFile>(HUBS_OUT)!.hubs,
    readJson<ChangelogEntry[]>(CHANGELOG) ?? [],
    readJson<SeriesFile>(SERIES_OUT)!,
    readJson<CountriesFile>(COUNTRIES_OUT)!,
    readJson<GridsFile>(GRIDS_OUT)!,
    readJson<ImpactsFile>(IMPACTS_OUT)!,
  )}\n`;
  if (!existsSync(HOW_OUT) || readFileSync(HOW_OUT, 'utf8') !== html) {
    writeFileSync(HOW_OUT, html);
    console.log(`wrote ${HOW_OUT}`);
  }
  // The first screen, prebuilt from exactly what the site ships (eng review D4).
  const constantsNow = readJson<Constants>(OUT)!;
  const prebuilt = extractInlineStyles(
    renderHero({ series: readJson<SeriesFile>(SERIES_OUT)!, countries: readJson<CountriesFile>(COUNTRIES_OUT)!, constants: constantsNow, impacts: readJson<ImpactsFile>(IMPACTS_OUT)! }),
  );
  const sim = extractInlineStyles(simPageHtml(constantsNow, readJson<SeriesFile>(SERIES_OUT)!, readJson<GridsFile>(GRIDS_OUT)!.grids));
  const banner = 'GENERATED by scripts/build-data.ts from public/data. Do not edit; run `npm run build:data`.';
  for (const [file, body] of [
    [HERO_OUT, `<!-- ${banner} -->\n${prebuilt.html}\n`],
    [HERO_CSS_OUT, `/* ${banner} */\n${prebuilt.css}`],
    [QUESTION_OUT, `<!-- ${banner} -->\n${questionPageHtml(constantsNow, readJson<SeriesFile>(SERIES_OUT)!, readJson<AnswersSource>(ANSWERS_SOURCE)!.ladder.find((r) => r.key === 'kettle')!.wh)}\n`],
    [SIM_OUT, `<!-- ${banner} -->\n${sim.html}\n`],
    [SIM_CSS_OUT, `/* ${banner} */\n${sim.css}`],
    [LIVE_OUT, `<!-- ${banner} -->\n${livePageHtml(constantsNow, readJson<SeriesFile>(SERIES_OUT)!, readJson<HubsFile>(HUBS_OUT)!.hubs)}\n`],
  ] as const) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== body) {
      writeFileSync(file, body);
      console.log(`wrote ${file}`);
    }
  }
  // Hum v4 answers: validated (every number a reader sees is in a quote or a checked sum), then the
  // answer and topic pages, the front door and Today are generated from them.
  const answersSrc = readJson<AnswersSource>(ANSWERS_SOURCE);
  const answerProblems = validateAnswersSource(answersSrc);
  if (answerProblems.length) throw new DataValidationError(answerProblems);
  const src = answersSrc!;
  // Every number's code (src/lots/): worked out from the answers and what is already published. No lot, no build.
  const lots = await lotsFor(src, today), lotErrs = auditLots(lots, src, publishedLots() ?? []);
  if (lotErrs.length) throw new Error(`data/lots.json:\n${lotErrs.join('\n')}`);
  const answersHash = createHash('sha256').update(JSON.stringify(src)).digest('hex').slice(0, 16);
  const prevAnswers = readJson<{ contentHash: string; builtAt: string }>(ANSWERS_OUT);
  // Place names search can send to The Earth: the countries and hubs that page actually shows.
  const places = [...readJson<CountriesFile>(COUNTRIES_OUT)!.countries.map((c) => c.name), ...readJson<HubsFile>(HUBS_OUT)!.hubs.flatMap((h) => [h.name, h.country])];
  src.codes = Object.fromEntries([...openLots(lots)].map(([slug, l]) => [slug, l.code]));
  // Hum in Spanish: the numbers must be the English ones, or the build stops. When only the English words have moved on, the page says so.
  const es = readJson<Spanish>('data/i18n/es.json')!, bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  const answersJson = `${JSON.stringify(answersFile(src, answersHash, prevAnswers?.contentHash === answersHash ? prevAnswers.builtAt : today, places, es), null, 2)}\n`;
  const esErrs = Object.entries(es.answers).flatMap(([slug, t]) => translationErrors(slug, t, bySlug.get(slug)));
  if (esErrs.length) throw new Error(`data/i18n/es.json:\n${esErrs.map((e) => `  - ${e}`).join('\n')}`);
  const stale = new Set(Object.entries(es.answers).filter(([slug, t]) => t.of !== sealOf(bySlug.get(slug)!)).map(([slug]) => slug));
  if (stale.size) console.log(`Spanish to read again, the English has changed: ${[...stale].join(', ')}`);
  const pages = { ...answerPages(src, es, stale), ...placePages(src, { countries: readJson<CountriesFile>(COUNTRIES_OUT)!, grids: readJson<GridsFile>(GRIDS_OUT)! }, new Set(Object.keys(es.answers))) };
  // Generated pages are rebuilt from scratch, so a removed answer can't leave an old page behind.
  for (const dir of ['q', 'topics', 'place', 'n', 'es', 'es/q', 'public/n']) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); }
  for (const [file, body] of Object.entries(pages)) writeFileSync(file, body);
  // The weekly source check: its results (data/freshness.json) joined with the source files.
  const sourceFiles = Object.fromEntries(readdirSync('data/sources').filter((f) => f.endsWith('.source.json')).map((f) => [f.replace('.source.json', ''), JSON.parse(readFileSync(`data/sources/${f}`, 'utf8'))]));
  const fresh = readJson<FreshnessFile>('data/freshness.json');
  writeFileSync('sources.html', pageShell({
    title: 'The weekly source check · Hum', description: 'Every number on Hum rests on a quote from its source’s own page. Every week a script looks for each quote again. This is what it found.',
    path: '/sources', ogImage: '/og/sources.png', ogAlt: 'The night globe beside: The weekly source check, with how many quotes were found on their pages.', body: sourcesBody(quoteRows(sourceFiles, fresh), fresh), script: '/src/sources.ts',
  }));
  // The Witness: the record itself is written by the weekly check. A log that doesn't hold together stops the build.
  const record = loadWitness(), broken = await audit(record);
  const signed = record.checkpoints.map((c) => { const s = stampedAt(c.n, c.id); if (s && 'wrong' in s) broken.push(`checkpoint ${c.n}: ${s.wrong}`); return s && 'at' in s ? s.at : null; });
  if (broken.length) throw new Error(`data/witness: ${broken.join('; ')}`);
  const words = new Map<string, ReturnType<typeof quoteRows>[number]>();
  for (const r of quoteRows(sourceFiles, null)) words.set(`${r.url}\n${await fingerprint(r.quote)}`, r);
  const wfile = witnessFile(record, signed, words);
  const firstTry = wfile.lines.findIndex((l) => l.where === 'answers:sources.oai_use'); // the median question: the figure most people come for
  if (firstTry < 0) throw new Error('/witness: no quote to start with');
  writeFileSync('public/data/witness.json', JSON.stringify(wfile));
  writeFileSync('witness.html', pageShell({
    title: 'What the sources said, and when: a record that can’t be quietly changed · Hum', description: 'Every week Hum checks whether its sources still say what it quotes, and writes the result in a record that can only grow. Check it in your own browser.',
    path: WITNESS_PATH, ...pageCard('witness', src), body: witnessBody(wfile, record.events, words, firstTry, new Date().toISOString().slice(0, 10)), script: '/src/witness.ts',
  }));
  // The night floor: worked out by `npm run night` from the grids' own hourly figures.
  const nights = { us: readJson<UsNight>('data/night/us.json')!, ie: readJson<IrelandNight>('data/night/ireland.json')!, gb: readJson<BritainNight>('data/night/gb.json')!, eu: readJson<EuropeNight>('data/night/europe.json')!, ladder: src.ladder, homes: src.homes ?? [] };
  const ie = nights.ie;
  writeFileSync('public/data/night.json', JSON.stringify({ ...nightData(nights), ireland: ie }));
  writeFileSync('night.html', pageShell({
    title: 'What never sleeps: the electricity a place uses at four in the morning · Hum', description: 'On a quiet night almost everything is off. See what each part of the US grid still uses, how fast it is rising, and hear it. Worked out from the grids’ own figures.',
    path: NIGHT_PATH, ...pageCard('night', src), body: nightBody(nights), script: '/src/night.ts',
  }));
  // Show me where: paste an answer with links, open each source at the words.
  writeFileSync('where.html', pageShell({
    title: 'Show me where it says that: check an AI answer’s links · Hum', description: 'Paste an AI’s answer. Every claim gets a button that opens its source at the exact words, lit up. Nothing you paste leaves your browser.',
    path: WHERE_PATH, ...pageCard('where', src), body: whereBody(exampleFrom(src), src), script: '/src/where.ts',
  }));
  // One page and one small picture for every code there ever was, the checker, and the feed of recalls.
  for (const l of lots) {
    const st = stateOf(l, lots);
    writeFileSync(`n/${l.code.toLowerCase()}.html`, pageShell({ title: `Hum ${shown(l.code)}: ${STATES[st][2].toLowerCase()} · Hum`, description: `Number code Hum ${shown(l.code)}. ${STATES[st][1]}. See what it stands for, and since when.`, path: lotPath(l.code), ...pageCard('code', src), body: lotBody(l, lots), script: '/src/lot.ts', noindex: true }));
    writeFileSync(`public/n/${l.code.toLowerCase()}.svg`, badgeSvg(l, lots));
  }
  writeFileSync('public/data/lots.json', JSON.stringify(lots));
  writeFileSync('public/recalls.xml', recallsXml(lots));
  writeFileSync('code.html', pageShell({
    title: 'Does this number still hold? Check a Hum number code', description: 'Every number Hum publishes has a code, like the lot number on a box of medicine. Type it in to see if the number still holds, has changed, or was recalled.',
    path: CODE_PATH, ...pageCard('code', src), body: codeBody(lots), script: '/src/code.ts',
  }));
  // The docket is built with today's date: a day that has come moves to the top by itself, because the site is built every day.
  const now = new Date().toISOString().slice(0, 10);
  writeFileSync('promises.html', pageShell({
    title: 'Promises, with dates: data centres and AI · Hum', description: 'Companies and governments say what will happen, and by when. Hum writes down the words and the date, then what happened when the day came.',
    path: PROMISES_PATH, ...pageCard('promises', src), body: promisesBody(src, now), script: '/src/promises.ts',
  }));
  writeFileSync('public/promises.ics', calendarIcs(src, now));
  // Open data: the page, and the answers and every quote as spreadsheet files.
  const allQuotes = quoteRows(sourceFiles, null);
  // For AI assistants: one file the server at /mcp reads, one file an answer, and llms.txt.
  const machine = machineData(src, today, nightData(nights), lots);
  writeFileSync('public/data/machine.json', JSON.stringify(machine));
  rmSync('public/data/q', { recursive: true, force: true }); mkdirSync('public/data/q', { recursive: true });
  for (const a of machine.answers) writeFileSync(`public/data/q/${a.slug}.json`, `${JSON.stringify(a, null, 1)}\n`);
  writeFileSync('public/llms.txt', llmsTxt(machine));
  writeFileSync('public/data/answers.csv', answersCsv(src));
  writeFileSync('public/data/sources.csv', sourcesCsv(allQuotes));
  writeFileSync('public/data/sums.csv', sumsCsv(src));
  writeFileSync('open-data.html', pageShell({
    title: 'Use Hum’s data: free to download', description: 'Download every answer and every quote behind Hum as spreadsheet or JSON files. Free to use, with what to keep in mind.',
    path: '/open-data', ...pageCard('open-data', src), body: dataBody(src, { quotes: allQuotes.length, pages: new Set(allQuotes.map((q) => q.url)).size }, REPO), ld: dataLd(src, REPO),
  }));
  // Your year of AI: the calculator, prebuilt with an average user's year (the same engine as /earth's "Your part").
  // Three guesses: every circle's size comes from the files the site loads.
  const kn = readJson<Constants>(OUT)!.values.textPromptWh, future = readJson<{ metrics: { electricity: { years: { year: number; mid: { value: number; kind: string } }[] } } }>('public/data/series.json')!.metrics.electricity.years.find((y) => y.year === 2030)!;
  if (future.mid.kind !== 'published') throw new Error('/guess: the 2030 figure must be a published forecast');
  const rounds = guessRounds(guessData(src, { countries: readJson<{ countries: { name: string; demandTWh: number }[] }>('public/data/countries.json')!.countries, question: { low: kn.low, mid: kn.mid, high: kn.high }, next: future.mid.value }));
  writeFileSync('guess.html', pageShell({
    title: 'Three guesses: how much electricity does AI use? · Hum', description: 'Drag a circle of light until it looks right, then see the real one: one ChatGPT question, every data centre in the world, and 2030.',
    path: GUESS_PATH, ...pageCard('guess', src), nav: GUESS_PATH, body: guessBody(rounds), script: '/src/guess.ts',
  }));
  writeFileSync('your-ai-year.html', pageShell({
    title: 'Your year of AI · Hum', description: 'How much electricity, CO₂ and water does your own AI use add up to in a year? Set the sliders; every figure is a range with its sources.',
    path: YEAR_PATH, ogImage: '/og/year.png', ogAlt: 'The night globe beside: Your year of AI: electricity, CO₂ and water, with the yearly electricity of a typical ChatGPT user.', body: yearPageHtml(readJson<Constants>(OUT)!, yearCompare(src), homesData(src), (u) => changeHtml(u, [], readJson<Constants>(OUT)!, yearCompare(src).burgerKg)), script: '/src/year.ts',
  }));
  writeFileSync('public/sitemap.xml', sitemapXml(src, es));
  writeFileSync('public/feed.xml', feedXml(src));
  console.log(`wrote ${Object.keys(pages).length} answer, topic and place pages (${src.answers.length} answers)`);
  for (const [file, body] of [
    [ANSWERS_OUT, answersJson],
    [HOME_OUT, `<!-- ${banner} -->\n${homeBody(src)}\n`],
    [TODAY_OUT, `<!-- ${banner} -->\n${todayBody(answersJson.trim(), src, dayNumber(src.launch, new Date()))}\n`],
    ['src/footer.generated.html', `${FOOTER_HTML}\n`],
    // Hum Daily's question for the build's (UTC) day, prebuilt; CI rebuilds just after midnight UTC.
    ['src/daily.generated.html', (() => {
      const n = new Date();
      const day = dailyDay(new Date(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
      const pool = buildPool({ series: readJson<SeriesFile>(SERIES_OUT)!, countries: readJson<CountriesFile>(COUNTRIES_OUT)!, constants: readJson<Constants>(OUT)!, grids: readJson<GridsFile>(GRIDS_OUT)!, hubs: readJson<HubsFile>(HUBS_OUT)! });
      return `<!-- ${banner} -->\n${dailyCardHtml(questionFor(day, pool), day)}\n`;
    })()],
  ] as const) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== body) {
      writeFileSync(file, body);
      console.log(`wrote ${file}`);
    }
  }
} catch (e) {
  console.error(e instanceof DataValidationError ? e.message : e);
  process.exit(1);
}
