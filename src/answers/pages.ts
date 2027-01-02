// Whole pages for Hum v4, generated at build time by scripts/build-data.ts:
//   q/{slug}.html, topics/{slug}.html, topics.html  (full documents; vite.config.ts picks them up)
//   src/home.generated.html, src/today.generated.html      (bodies inlined into index.html and today.html)

import { CATEGORIES, type Answer, type AnswersFile, type AnswersSource, type Findable } from './types';
import { answerPage, answerRow, cardHtml, dateWords, energy, esc, fitSentences, homesData, resultLine, sentencesOf, SITE, topicPage, topicSlug, UNITS_NOTE } from './render';
import { FIND_SHOWN, FIND_START, findRow, REPO, stampClass } from './bits';
import { nbsp, type Spanish } from '../i18n/check';
import { ES_NEAR, ES_PATH, esAnswerBody, esFindables, esHomeBody, esNearBody, esUrl, FOOTER_ES, NAV_ES, STAMP_ES } from '../i18n/page';
import { teachBody } from './teach';
import { correctionsBody } from './data';
import { glossaryBody, glossaryFindables, pressBody, quizBody } from './more';
import { pageCard, topicCard } from './cards';
import { CONVERT_PATH, convertBody } from './convert';
import { waterParts } from './water';
import { co2Parts } from './co2';
import { PLANNED_PATH, plannedBody } from './planned';
import { LETTER_PATH, letterBody } from './letter';
import { READ_PATH, readBody } from './read';
import { ANYWHERE_PATH, anywhereBody } from './anywhere';
import { LIGHTER_PATH, lighterBody } from './lighter';
import { MISSING_PATH, missingBody, missingUrl, missingWith } from './missing';
import { FORECASTS_PATH, forecastsBody } from './forecasts';
import { EUROPE_PATH, europeBody } from './europe';
import { TRACED_PATH, tracedBody } from './traced';
import { STATES_PATH, statesBody } from './states';
import { PROMISES_PATH } from './promises';
import { AI_PATH, forAiBody } from '../mouth/page';
import { replyLink } from './reply';
import { briefBody, checkedClaims, claimsBody, claimsLd, glossaryLd, kindsHtml, sumsBody } from './extra';
import { holdHtml } from './hold';
import { PLACE_PATH, PLACES, placeUrl, STATES } from './places';
import { dotLine, timesFit, todaySlug } from './pure';

export { FIND_SHOWN, FIND_START, findRow, REPO };

export const NAV_LINKS: [href: string, label: string][] = [
  ['/guess', 'Guess'],
  ['/read', 'Read'],
  ['/topics', 'Answers'],
  ['/how-we-know', 'How we know'],
];

/** The shared header. `current` is the href of the page you're on. */
export function navHtml(current?: string): string {
  const links = NAV_LINKS.map(([h, l]) => `<a class="navlink" href="${h}"${h === current ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  return `<header class="nav"><a class="wordmark" href="/" aria-label="Hum home">Hum</a><nav aria-label="Main" class="nav-links">${links}</nav></header>`;
}

/** Shown by CSS alone, ten seconds on, if the page's script never woke (src/analytics.ts marks it awake): a dropped
 *  connection, or a page kept from before an update. Reading still works; the buttons don't. */
export const LATE_HTML = '<aside class="late" aria-label="This page">The buttons on this page haven’t loaded, so they won’t work yet. <a href="">Load the page again</a></aside>';

export const FOOTER_HTML = `<footer class="foot"><nav aria-label="More"><a href="/guess">Three guesses</a><a href="/read">Read a story with Hum</a><a href="/claims">Claims, checked</a><a href="/topics">All topics</a><a href="/how-we-know">How we know</a><a href="/about">Who makes Hum</a><a href="/about#everything">Everything on Hum</a></nav><p>Hum is open source. Every number is sourced, with the date its quote was checked.</p></footer>`;

/** Everything else, once, on /about: what it is in a line, so nobody has to guess from a name. */
export const EVERYTHING: [heading: string, links: [href: string, name: string, what: string][]][] = [
  ['Try it', [['/where', 'Show me where it says that', 'Paste an AI’s answer and open each source at the words'], ['/guess', 'Three guesses', 'Drag a circle, then see the real size'], ['/read', 'Read a story with Hum', 'Paste a news story and get notes beside it'], ['/anywhere', 'Hum on any page', 'A button that opens the story you’re reading in Hum'], ['/quiz', 'True or false?', 'Ten guesses, and a link that deals a friend the same ten'], ['/your-ai-year', 'Your year of AI', 'Your own use, added up'], ['/lighter', 'Use AI with less energy', 'Settings, habits and text to paste'], ['/convert', 'Converter', 'What does 1 GW mean?'], ['/today', 'Today', 'One question a day']]],
  ['Look it up', [['/missing', 'The missing numbers', 'Figures nobody publishes, who has them, and how to ask'], ['/promises', 'Promises, with dates', 'Who said what would happen, by when, and what did'], ['/forecasts', 'Forecasts, marked', 'What they said data centres would use, and what came'], ['/topics', 'All topics', 'Every answer, by topic'], ['/claims', 'Claims, checked', 'Every verdict in one list'], ['/traced', 'Where did that number come from?', 'Famous figures, followed back to the start'], ['/in-brief', 'In brief', 'Every answer in a line or two'], ['/near-a-data-centre', 'Living near a data centre', 'Noise, water, bills, jobs'], ['/place', 'Your place', 'Your country, state or county on one page'], ['/states', 'Your US state', 'Every state’s share, on a map'], ['/europe', 'Europe, country by country', 'Each country’s share, and who keeps it secret'], ['/planned', 'A data centre is planned near you', 'One sheet for its size, with questions for the meeting'], ['/glossary', 'Glossary', 'The words and units'], ['/new', 'What’s new', 'The latest answers, and a feed']]],
  ['See it', [['/night', 'What never sleeps', 'Weigh a place at four in the morning, and hear it rise'], ['/earth', 'The Earth', 'Data centres next to countries'], ['/live', 'Live', 'What AI uses while you watch'], ['/question', 'One question', 'Follow it from your phone and back'], ['/2030', '2030', 'Choose the power, see the CO₂'], ['/daily', 'More or less?', 'A daily pair to compare']]],
  ['Check Hum', [['/how-we-know', 'How we know', 'The method and every source'], ['/sources', 'Source check', 'What a weekly script found, and couldn’t read'], ['/witness', 'What the sources said, and when', 'A record nobody can quietly change, Hum included'], ['/sums', 'Hum’s sums', 'Every sum, to retype'], ['/corrections', 'Corrections', 'What Hum got wrong and fixed'], ['/code', 'Does this number still hold?', 'Type in the code next to any number of Hum’s']]],
  ['Other languages', [['/es', 'Hum en español', 'The first answers in Spanish, for Mexico, Chile, Spain and everyone else'], ['/es/cerca', '¿Planean uno cerca de ti?', 'Eight questions for the meeting, in Spanish, to share']]],
  ['Use it', [['/letter', 'Write a letter', 'To your council, your power company or an AI company'], ['/for-teachers', 'For teachers', 'A lesson to print'], ['/press', 'For journalists', 'Key figures and how to quote them'], ['/open-data', 'Open data', 'Everything as files'], ['/for-ai', 'Plug Hum into your AI', 'Sourced answers inside Claude, ChatGPT and others']]],
];

const FONTS = ['instrument-serif-latin-400-normal', 'atkinson-hyperlegible-next-latin-400-normal', 'atkinson-hyperlegible-next-latin-700-normal', 'atkinson-hyperlegible-mono-latin-600-normal']
  .map((f) => `<link rel="preload" href="/fonts/${f}.woff2" as="font" type="font/woff2" crossorigin />`).join('\n    ');

/** Lets a browser add Hum as a search engine (public/opensearch.xml). Also in the hand-written pages’ heads. */
export const SEARCH_LINK = '<link rel="search" type="application/opensearchdescription+xml" title="Hum" href="/opensearch.xml" />';

/** Tells feed readers (and browsers that look) where Hum’s feed is. Also in the hand-written pages’ heads. */
/** Lets a phone add Hum to its home screen with its own name and icon. */
export const APP_LINKS = '<link rel="manifest" href="/manifest.webmanifest" />\n    <link rel="apple-touch-icon" href="/og/apple-touch-icon.png" />';

export const FEED_LINK = '<link rel="alternate" type="application/atom+xml" title="Hum: new answers" href="/feed.xml" />';

interface Shell { title: string; description: string; path: string; ogImage: string; ogAlt: string; body: string; nav?: string; /** schema.org data for search engines */ ld?: object; /** the same page as data, for assistants and crawlers */ json?: string; noindex?: boolean; /** the page's script entry (default: the answer pages' Share button) */ script?: string; /** a page in another language: its code, with its own header and footer */ other?: { lang: string; skip: string; nav: string; footer: string }; /** the same page in each language, for search engines: [language, path] */ langs?: [string, string][] }

/** A full document for a generated page. The script entry brings in the shared CSS and the share button. */
export function pageShell(p: Shell): string {
  const url = SITE + p.path;
  return `<!doctype html>
<html lang="${p.other?.lang ?? 'en'}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(p.title)}</title>
    <noscript><link rel="stylesheet" href="/noscript.css" /></noscript>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <meta name="description" content="${esc(p.description)}" />
    <meta name="theme-color" content="#0B0D12" />
    ${FONTS}
    <link rel="canonical" href="${url}" />${(p.langs ?? []).map(([l, to]) => `\n    <link rel="alternate" hreflang="${l}" href="${SITE}${to}" />`).join('')}
    ${FEED_LINK}
    ${SEARCH_LINK}
    ${APP_LINKS}
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Hum" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(p.title.replace(/ · Hum$/, ''))}" />
    <meta property="og:description" content="${esc(p.description)}" />
    <meta property="og:image" content="${SITE}${p.ogImage}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(p.ogAlt)}" />
    <meta name="twitter:card" content="summary_large_image" />${p.json ? `\n    <link rel="alternate" type="application/json" href="${p.json}" />` : ''}${p.noindex ? '\n    <meta name="robots" content="noindex" />' : ''}${p.ld ? `\n    <script type="application/ld+json">${JSON.stringify(p.ld).replace(/</g, '\\u003c')}</script>` : ''}
  </head>
  <body>
    <a class="skip-link" href="#main">${p.other?.skip ?? 'Skip to content'}</a>
    ${p.other?.nav ?? navHtml(p.nav)}${p.script ? `\n    ${LATE_HTML}` : ''}
    <main id="main" tabindex="-1" class="v4">
${p.body}
    </main>
    ${p.other?.footer ?? FOOTER_HTML}
    <script type="module" src="${p.script ?? '/src/answer-page.ts'}"></script>
  </body>
</html>
`;
}

/** Water and CO₂ beside electricity on /convert. */
export const both2 = (w: ReturnType<typeof waterParts>, c: ReturnType<typeof co2Parts>) => ({ options: w.options + c.options, preset: w.preset + c.preset, how: w.how + c.how, data: { ...w.data, co2: c.data } });

/** Everything build-data writes for the answers: file path -> contents. */
export function answerPages(src: AnswersSource, es: Spanish = { answers: {} }, stale: Set<string> = new Set()): Record<string, string> {
  const out: Record<string, string> = {}, both = (slug: string): [string, string][] | undefined => (es.answers[slug] ? [['en', `/q/${slug}`], ['es', esUrl(slug)]] : undefined);
  const other = { lang: 'es', skip: 'Ir al contenido', nav: NAV_ES, footer: FOOTER_ES };
  for (const [slug, t] of Object.entries(es.answers)) {
    const a = src.answers.find((x) => x.slug === slug)!, word = a.stamp ? `${STAMP_ES[a.stamp][1]}. ` : '';
    out[`es/q/${slug}.html`] = pageShell({ title: `${nbsp(t.q)} · Hum`, description: fitSentences(nbsp(`${word}${t.result}.`), sentencesOf(nbsp(t.plain))), path: esUrl(slug), ogImage: `/og/es/${slug}.png`, ogAlt: nbsp(`${t.q} ${word}${t.result}.`), body: esAnswerBody(a, t, src, stale.has(slug)), other, langs: both(slug) });
  }
  if (Object.keys(es.answers).length) out['es/cerca.html'] = pageShell({ title: '¿Planean un centro de datos cerca de ti? Ocho preguntas para la reunión · Hum', description: 'Qué preguntar en la reunión sobre electricidad, agua, ruido, empleos e impuestos, y lo que se sabe de quienes ya viven cerca de uno.', path: ES_NEAR, ogImage: '/og/es/cerca.png', ogAlt: '¿Planean un centro de datos cerca de ti? Ocho preguntas para la reunión.', body: esNearBody(es), other, langs: [['en', '/planned'], ['es', ES_NEAR]] });
  if (Object.keys(es.answers).length) out['es.html'] = pageShell({ title: 'Hum en español: la electricidad y el agua de la IA, con fuentes', description: 'Lo que se dice sobre la electricidad y el agua de la IA y los centros de datos, comprobado, con la fuente de cada número.', path: ES_PATH, ogImage: '/og/es/bottle-of-water.png', ogAlt: nbsp(es.answers['bottle-of-water']?.q ?? 'Hum en español'), body: esHomeBody(src, es), other, langs: [['en', '/'], ['es', ES_PATH]] });
  for (const a of src.answers) {
    out[`q/${a.slug}.html`] = pageShell({
      title: `${a.q} · Hum`,
      description: fitSentences(resultLine(a), sentencesOf(a.reveal)),
      path: `/q/${a.slug}`, json: `/data/q/${a.slug}.json`,
      ogImage: `/og/q/${a.slug}.png`,
      ogAlt: `${a.q} ${resultLine(a)}`,
      body: answerPage(a, src, !!es.answers[a.slug]),
      ld: answerLd(a, src), langs: both(a.slug),
    });
  }
  const used = CATEGORIES.filter((c) => src.answers.some((a) => a.cat === c));
  for (const c of used) {
    const inIt = src.answers.filter((a) => a.cat === c);
    out[`topics/${topicSlug(c)}.html`] = pageShell({
      title: `${c}: AI and data centres, answered · Hum`, description: fitSentences(`${inIt.length} ${inIt.length === 1 ? 'answer' : 'answers'}, every number sourced.`, inIt.map((a) => a.q)),
      path: `/topics/${topicSlug(c)}`, ...topicCard(c, src), body: topicPage(c, src.answers), nav: '/topics',
    });
  }
  out['topics.html'] = pageShell({
    title: 'All topics: AI’s electricity, water and CO₂ · Hum', description: `${src.answers.length} reviewed answers about AI and data centres, by topic, with every number sourced.`,
    path: '/topics', ...pageCard('topics', src), nav: '/topics',
    body: `<section class="topic"><h1>All topics</h1><p class="muted">${src.answers.length} reviewed answers. More are being checked.</p>${used.map((c) => `<h2><a href="/topics/${topicSlug(c)}">${esc(c)}</a></h2><ul class="rows">${src.answers.filter((a) => a.cat === c).map(answerRow).join('')}</ul>`).join('')}</section>`,
  });
  out['near-a-data-centre.html'] = pageShell({
    title: 'Living near a data centre · Hum', description: 'A data centre is planned near you? Noise, water, your electricity bill, power plants, jobs and heat: what is known, with every source.',
    path: '/near-a-data-centre', ...pageCard('near-a-data-centre', src), body: nearBody(src), nav: '/topics',
  });
  out['404.html'] = pageShell({
    title: 'Page not found · Hum', description: 'That page isn’t on Hum.', path: '/404', ogImage: '/og/home.png', ogAlt: 'Hum: straight answers about AI’s electricity, water and CO₂.', noindex: true,
    body: `<article class="answer about"><h1>That page isn’t here</h1><p class="lede">The link may be old or mistyped. Hum has ${src.answers.length} answers about the electricity, water and CO₂ of AI and data centres.</p><p id="try-search" hidden></p><p><a class="btn" href="/">Ask Hum a question</a></p><p><a href="/topics">Browse every answer</a> · <a href="/in-brief">Every answer in plain words</a></p></article>`,
  });
  out['new.html'] = pageShell({
    title: 'What’s new on Hum', description: 'Every answer on Hum in the order it was added, newest first, and a feed to follow.',
    path: '/new', ...pageCard('new', src), body: newBody(src),
  });
  out['for-teachers.html'] = pageShell({
    title: 'Hum in the classroom: check a claim at its source', description: 'One lesson on checking a claim against its source, using what people say about AI’s electricity, water and CO₂. Free to print and copy.',
    path: '/for-teachers', ...pageCard('for-teachers', src), body: teachBody(src, { claims: FRONT_CLAIMS, repo: REPO }),
  });
  out['corrections.html'] = pageShell({
    title: 'Corrections: what Hum got wrong, and fixed', description: 'When Hum gets something wrong, it is fixed and listed here: the day, what was wrong, and what the site says now.',
    path: '/corrections', ...pageCard('corrections', src), body: correctionsBody(src, REPO),
  });
  out['glossary.html'] = pageShell({
    title: 'Words and units, in plain words · Hum', description: 'What MW, TWh, PUE, scope 3, inference and the other words in reports about AI and data centres mean, in plain words.',
    path: '/glossary', ...pageCard('glossary', src), body: glossaryBody(src, REPO), ld: glossaryLd(src),
  });
  out['press.html'] = pageShell({
    title: 'For journalists: AI’s energy numbers and sources · Hum', description: 'The numbers and verdicts journalists ask for about AI’s electricity, water and CO₂, each with its source, and how to quote Hum.',
    path: '/press', ...pageCard('press', src), body: pressBody(src, { claims: FRONT_CLAIMS, repo: REPO }),
  });
  out['quiz.html'] = pageShell({
    title: 'Test yourself: ten guesses about AI’s footprint · Hum', description: 'Ten guesses about AI’s electricity, water and CO₂. After each one you see the answer and where it comes from.',
    path: '/quiz', ...pageCard('quiz', src), body: quizBody(src), script: '/src/quiz.ts',
  });
  out['convert.html'] = pageShell({
    title: 'What does that number mean? · Hum', description: 'Turn the MW, GW and TWh in news about data centres into phone charges, homes and a share of the world’s data centres. Every yardstick is sourced.',
    path: CONVERT_PATH, ...pageCard('convert', src), body: convertBody(src, both2(waterParts(src), co2Parts(src))), script: '/src/convert.ts',
  });
  out['planned.html'] = pageShell({
    title: 'A data centre is planned near you · Hum', description: 'Type its size in MW or GW and get one sheet: how many homes that is, what is known about water, noise, bills and jobs, and questions to ask at the meeting.',
    path: PLANNED_PATH, ...pageCard('planned', src), body: plannedBody(src, !!Object.keys(es.answers).length), script: '/src/planned.ts',
  });
  out['letter.html'] = pageShell({
    title: 'Write to the people who decide · Hum', description: 'A short, polite letter to your council, electricity company or an AI company, with questions and sourced facts. Nothing you type leaves the page.',
    path: LETTER_PATH, ...pageCard('letter', src), body: letterBody(src), script: '/src/letter.ts',
  });
  out['read.html'] = pageShell({
    title: 'Read a news story with Hum', description: 'Paste a story about AI and energy. Hum marks claims it has checked, sizes up the numbers and explains the jargon. The text stays in your browser.',
    path: READ_PATH, ...pageCard('read', src), nav: READ_PATH, body: readBody(src), script: '/src/read.ts',
  });
  out['anywhere.html'] = pageShell({
    title: 'Hum on any page: one button for news stories', description: 'Add one button to your browser. Press it on a news story about AI and energy, and the story opens in Hum with notes beside it. Free, and nothing to install.',
    path: ANYWHERE_PATH, ...pageCard('anywhere', src), nav: READ_PATH, body: anywhereBody(), script: '/src/anywhere.ts',
  });
  out['for-ai.html'] = pageShell({
    title: 'Plug Hum into your AI: sourced answers inside ChatGPT, Claude and others', description: 'Connect your AI assistant to Hum, free and without signing up. Then it can look up what AI and data centres use, and show you the source.',
    path: AI_PATH, ...pageCard('for-ai', src), body: forAiBody(src), script: '/src/for-ai.ts',
  });
  if (src.forecasts?.length) out['forecasts.html'] = pageShell({
    title: 'Forecasts, marked: what they said data centres would use, and what came', description: 'People have forecast data centres’ electricity for more than 25 years. For many forecasts, the year has come. See what they said, next to what came.',
    path: FORECASTS_PATH, ...pageCard('forecasts', src), body: forecastsBody(src), script: '/src/forecasts.ts',
  });
  if (src.states) out['states.html'] = pageShell({
    title: 'Data centres in your US state: the share of its electricity', description: 'How much of each US state’s electricity do data centres use? A map, a card for your state and a table, from two EPRI reports, with what they can’t tell you.',
    path: STATES_PATH, ...pageCard('states', src), nav: '/topics', body: statesBody(src), script: '/src/states.ts',
  });
  if (src.traces?.length) out['traced.html'] = pageShell({
    title: 'Where did that number come from? AI’s most repeated figures, traced back', description: 'Ten times a Google search, a bottle of water an email: who said it first, what they really measured, and how it changed on the way. Every step with its source.',
    path: TRACED_PATH, ...pageCard('traced', src), nav: '/topics', body: tracedBody(src), script: '/src/traced.ts',
  });
  if (src.europe) out['europe.html'] = pageShell({
    title: 'Data centres in Europe: each country’s share of its electricity', description: 'How much of each European country’s electricity do data centres use? A map and a card for each, from the EU’s own table, with who keeps the figure secret.',
    path: EUROPE_PATH, ...pageCard('europe', src), nav: '/topics', body: europeBody(src), script: '/src/europe.ts',
  });
  out['missing.html'] = pageShell({
    title: 'The missing numbers: figures nobody publishes, and how to ask', description: 'How much water or power does a data centre use? Often an office has the figure and nobody publishes it. See who has it, and ask, with the letter ready.',
    path: MISSING_PATH, ...pageCard('missing', src), body: missingBody(src), script: '/src/missing.ts',
  });
  out['lighter.html'] = pageShell({
    title: 'Use AI with less energy: settings and habits', description: 'How to cut the energy your AI use takes, with text to paste into ChatGPT or a coding agent. Every tip has its source.',
    path: LIGHTER_PATH, ...pageCard('lighter', src), body: lighterBody(src), script: '/src/lighter.ts',
  });
  out['claims.html'] = pageShell({
    title: 'Claims about AI and data centres, checked · Hum', description: 'What people say about AI’s electricity, water and CO₂, sorted by verdict: false, partly true, true, and nobody knows. Every verdict links to its sources.',
    path: '/claims', ...pageCard('claims', src), body: claimsBody(src), ld: claimsLd(src), nav: '/topics',
  });
  out['in-brief.html'] = pageShell({
    title: 'Every answer, in plain words · Hum', description: 'All of Hum’s answers about AI’s electricity, water and CO₂ on one page, a line or two each, with no units to decode.',
    path: '/in-brief', ...pageCard('in-brief', src), body: briefBody(src), nav: '/topics',
  });
  out['sums.html'] = pageShell({
    title: 'Check Hum’s sums', description: 'Every sum Hum does, written out with arithmetic you can type into a calculator, and the answer each one belongs to.',
    path: '/sums', ...pageCard('sums', src), body: sumsBody(src),
  });
  out['about.html'] = pageShell({
    title: 'Who makes Hum, and who pays for it?', description: 'Hum is an independent, open-source project made and paid for by Kumar Ganduri. No AI company, energy company or advertiser funds it.',
    path: '/about', ...pageCard('about', src), body: aboutBody(src),
  });
  return out;
}

const RATING: Record<string, string> = { YES: 'True', PARTLY: 'Partly true', NO: 'False', 'NOBODY KNOWS': 'Unknown: nobody has published it' };
const HUM = { '@type': 'Organization', name: 'Hum', url: SITE };

/** The newest date one of an answer's quotes was checked on its page: when the answer was last verified. */
export const checkedOn = (a: Answer, src: AnswersSource) => a.cites.map((k) => src.sources[k]!.retrieved).sort().at(-1)!;

/** schema.org data for an answer page: a fact-check (ClaimReview) for a claim, an article for a question. */
export function answerLd(a: Answer, src: AnswersSource): object {
  const url = `${SITE}/q/${a.slug}`, date = checkedOn(a, src);
  return a.type === 'claim' && a.stamp
    ? { '@context': 'https://schema.org', '@type': 'ClaimReview', url, datePublished: date, author: HUM, claimReviewed: a.heard!.replace(/^[“"]|[”"]$/g, ''),
        reviewRating: { '@type': 'Rating', alternateName: RATING[a.stamp] }, reviewBody: `${a.result}. ${a.answer}` }
    : { '@context': 'https://schema.org', '@type': 'Article', url, mainEntityOfPage: url, headline: a.q, description: `${a.result}. ${a.reveal}`, dateModified: date, author: HUM, publisher: HUM };
}

/** sitemap.xml: every page a search engine should know, answers with the date they were last verified. */
export function sitemapXml(src: AnswersSource, es: Spanish = { answers: {} }): string {
  const used = CATEGORIES.filter((c) => src.answers.some((a) => a.cat === c));
  const urls: [string, string?][] = [['/'], ...(Object.keys(es.answers).length ? [[ES_PATH] as [string], [ES_NEAR] as [string], ...Object.keys(es.answers).map((s): [string] => [esUrl(s)])] : []), ...src.answers.map((a): [string, string] => [`/q/${a.slug}`, checkedOn(a, src)]), ['/topics'], ...used.map((c): [string] => [`/topics/${topicSlug(c)}`]),
    ['/today'], [MISSING_PATH], ['/night'], ['/where'], ['/code'], ...(src.forecasts?.length ? [[FORECASTS_PATH] as [string]] : []), [AI_PATH], ['/witness'], ...(src.promises?.length ? [[PROMISES_PATH] as [string]] : []), ['/your-ai-year'], ['/lighter'], ['/sources'], ['/near-a-data-centre'], [PLACE_PATH], ...(src.states ? [[STATES_PATH] as [string]] : []), ...(src.europe ? [[EUROPE_PATH] as [string]] : []), ...(src.traces?.length ? [[TRACED_PATH] as [string]] : []), ...PLACES.map((p): [string] => [placeUrl(p.slug)]), ['/planned'], ['/letter'], ['/new', byAdded(src)[0]?.added], ['/for-teachers'], ['/open-data'], ['/corrections'], ['/guess'], ['/read'], ['/anywhere'], ['/convert'], ['/quiz'], ['/glossary'], ['/press'], ['/claims'], ['/in-brief'], ['/sums'], ['/earth'], ['/how-we-know'], ['/about'], ['/question'], ['/live'], ['/2030'], ['/daily']];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([p, d]) => `  <url><loc>${SITE}${p}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
}

/** Answers by the day they were added, newest first. Answers added on the same day keep the file's order. */
export function byAdded(src: AnswersSource): Answer[] {
  return src.answers.map((a, i) => [a, i] as const).sort(([a, i], [b, j]) => b.added.localeCompare(a.added) || i - j).map(([a]) => a);
}

/** /new: every answer under the day it was added, newest first, with the feed. */
export function newBody(src: AnswersSource): string {
  const days = new Map<string, Answer[]>();
  for (const a of byAdded(src)) days.set(a.added, [...(days.get(a.added) ?? []), a]);
  return `<section class="topic"><h1>What’s new on Hum</h1>
<p class="lede">Every answer, in the order it was added, newest first. There are ${src.answers.length} so far.</p>
<p class="muted">To hear about new answers, add <a href="/feed.xml">Hum’s feed</a> to a feed reader. It needs no email address and no account.</p>
${[...days].map(([day, list]) => `<h2>${dateWords(day)}</h2><ul class="rows">${list.map(answerRow).join('')}</ul>`).join('\n')}
<p class="muted">Dates are the day an answer first went on Hum. Each answer’s page shows when its quotes were last checked.</p></section>`;
}

/** The feed holds the newest answers; a reader that has been away longer can use /new. */
export const FEED_MAX = 50;

/** feed.xml (Atom): one entry for each answer, newest first, with its plain-words answer as the summary. */
export function feedXml(src: AnswersSource): string {
  const list = byAdded(src).slice(0, FEED_MAX);
  const at = (day: string) => `${day}T00:00:00Z`;
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Hum: new answers</title>
  <subtitle>Sourced answers about the electricity, water and CO₂ of AI and data centres.</subtitle>
  <id>${SITE}/</id>
  <link rel="self" type="application/atom+xml" href="${SITE}/feed.xml" />
  <link rel="alternate" type="text/html" href="${SITE}/new" />
  <updated>${at(list[0]?.added ?? src.launch)}</updated>
  <author><name>Hum</name><uri>${SITE}/about</uri></author>
${list.map((a) => `  <entry>
    <title>${esc(a.q)}</title>
    <link rel="alternate" type="text/html" href="${SITE}/q/${a.slug}" />
    <id>${SITE}/q/${a.slug}</id>
    <published>${at(a.added)}</published>
    <updated>${at(a.added)}</updated>
    <summary>${esc(a.plain)}</summary>
  </entry>`).join('\n')}
</feed>
`;
}

/** "Living near a data centre": the questions neighbours ask, in the order they ask them, from existing answers. */
export const NEAR_GROUPS: [string, string[]][] = [
  ['How big is one?', ['big-data-centre', 'jobs']],
  ['Noise', ['data-centre-noise']],
  ['Water', ['drinking-water', 'water-pollution', 'phoenix-water']],
  ['Your electricity bill', ['bills', 'bill-dollars', 'georgia-bills', 'ireland-bills', 'uk-bills']],
  ['Power cuts', ['blackouts']],
  ['Power plants', ['new-gas-plants', 'coal-kept-open']],
  ['The air', ['air-pollution', 'backup-generators']],
  ['Your home’s value', ['home-values']],
  ['Money for neighbours', ['paid-neighbours']],
  ['The heat', ['heat-island', 'heat-reuse']],
  ['Where data centres cluster', ['loudoun', 'virginia', 'ireland', 'texas', 'oregon', 'queretaro', 'singapore']],
];

export function nearBody(src: AnswersSource): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  return `<section class="topic"><h1>Living near a data centre</h1>
<p class="lede">If a data centre is planned near you, these are the questions people ask first. Each answer says what is measured, what is only estimated, and what nobody has published yet.</p>
<p><a class="all-topic" href="/planned">Know how big it is? Get one sheet to print, with questions for the meeting</a></p>
${NEAR_GROUPS.map(([h, slugs]) => `<h2>${esc(h)}</h2><ul class="rows">${slugs.map((s) => bySlug.get(s)).filter((a): a is Answer => !!a).map(answerRow).join('')}</ul>`).join('\n')}
<h2>Your country or state</h2><p>Each of these has a page with all Hum knows about it, and what you can do there.</p>
<p class="jump">${PLACES.map((p) => `<a href="${placeUrl(p.slug)}">${esc(p.name)}</a>`).join('')}</p>
<p><a class="all-topic" href="${PLACE_PATH}">Find your place</a></p>
<p class="muted">Missing a question about your area? <a href="${REPO}/issues/new" rel="noopener noreferrer">Tell Hum what to check next</a>.</p></section>`;
}

/** /about: who makes Hum, who pays, how an answer is made, how to report an error. */
export function aboutBody(src: AnswersSource): string {
  return `<article class="answer about">
<h1>Who makes Hum</h1>
<p class="lede">Hum is made by Kumar Ganduri, as an independent, self-funded project. No AI company, energy company, advertiser or sponsor funds it, and nobody pays to appear in it or to be left out.</p>
<p>Hum is built with heavy use of an AI coding assistant, Claude, which also read most of the quotes. That is one more reason every quote links to its page, every sum is shown, and mistakes are <a href="/corrections">listed</a>.</p>
<h2>What it’s for</h2>
<p>People hear a lot of claims about AI’s electricity, water and CO₂. Some are right, some are exaggerated, and some can’t be known yet. Hum gives a straight answer to each one and shows where every number comes from, so you can check it yourself.</p>
<h2>How an answer is made</h2>
<ul class="plain">
<li>Every number comes from a quote read on the source’s own page, with a link and the date it was checked.</li>
<li>When Hum does a sum, the sum is shown, and the site won’t build if it doesn’t add up.</li>
<li>A company’s own figure is labelled as the company’s, and is never ranked against independent measurements.</li>
<li>Every week, a script looks for each quote again, on every page that lets it in. If one has changed or gone, it is reviewed. <a href="/sources">This week’s check</a>.</li>
<li>When nobody has published a number, Hum says so.</li>
</ul>
${kindsHtml(src)}
<p>There are ${src.answers.length} reviewed answers so far. <a href="/in-brief">All of them in plain words, on one page</a>. <a href="/how-we-know">How we know</a> has the full method and every source, and <a href="/new">What’s new</a> lists the answers as they are added.</p>
<h2>Found a mistake?</h2>
<p>Please say so. <a href="${REPO}/issues/new" rel="noopener noreferrer">Report an error on GitHub</a>, with the page and what looks wrong. Corrections are made in the open: <a href="/corrections">the list of corrections</a>.</p>
<h2>Open source</h2>
<p>The code, the data and every quote are public: <a href="${REPO}" rel="noopener noreferrer">github.com/kumarganduri/humearth</a>. To download the answers and the quotes as files, see <a href="/open-data">Use Hum’s data</a>. Writing about this? <a href="/press">For journalists</a>.</p>
<h2 id="everything">Everything on Hum</h2>
${EVERYTHING.map(([h, l]) => `<h3>${esc(h)}</h3><ul class="plain all-links">${l.map(([href, name, what]) => `<li><a href="${href}">${esc(name)}</a> <span class="muted">${esc(what)}</span></li>`).join('')}</ul>`).join('\n')}
</article>`;
}

/** The site's own pages for search: places lead to The Earth, where countries and data-centre hubs are compared. */
export function searchPages(places: string[], glossary: AnswersSource['glossary'] = []): Findable[] {
  return [
    { href: '/earth', q: 'The Earth: data centres next to countries and cities', sub: 'How the world’s data centres compare with a country’s electricity use, and where the biggest hubs are', keys: `country countries map globe city cities hub hubs where ${places.join(' ')}` },
    { href: '/near-a-data-centre', q: 'Living near a data centre', sub: 'Noise, water, your bill, power plants, jobs and heat, with every source', keys: 'near living live neighbour neighbor neighbours local town county planning permission proposed planned build building nearby next door house home' },
    { href: PLACE_PATH, q: 'Your place: data centres in your country, state or county', sub: 'Everything Hum knows about one place, on one page, and what you can do there', keys: 'place places country countries region state county area where live my country; my country; my state; my area; where i live; in my country; in my state' },
    ...PLACES.map((p) => ({ href: placeUrl(p.slug), q: `Data centres ${p.where}: everything Hum knows`, sub: 'On one page, with what nobody has published and what you can do', keys: `place ${p.names.join(' ')}` })),
    { href: '/planned', q: 'A data centre is planned near you: a sheet for its size', sub: 'Type the MW: how many homes that is, what is known, and questions to ask at the meeting', keys: 'planned proposed proposal coming meeting council hearing question questions ask resident residents objection sheet handout print town village size megawatts mw gw; questions to ask; what should i ask; what to ask at the meeting' },
    { href: ES_PATH, q: 'Hum en español', sub: 'The first answers in Spanish, for Mexico, Chile, Spain and everyone else', keys: 'spanish español espanol castellano idioma language translation translated; en español; in spanish' },
    { href: ES_NEAR, q: '¿Planean un centro de datos cerca de ti?', sub: 'Eight questions for the meeting, in Spanish, to share', keys: 'reunión preguntas vecinos planean proyecto barrio pueblo ayuntamiento municipio', lang: 'es' },
    { href: '/letter', q: 'Write to the people who decide: a letter to your council, power company or an AI company', sub: 'Three taps, then a short, polite letter with questions and sourced facts, to copy, email or print', keys: 'write letter email official officials council councillor planner regulator utility complain complaint object objection contact template sample ask company publish figures; write a letter; letter to my council; write to my council; email my council; who do i write to' },
    { href: '/your-ai-year', q: 'Your year of AI: a calculator', sub: 'Your own electricity, CO₂ and water for a year, from how much you use AI', keys: 'calculator calculate footprint personal mine me my year yearly annual own usage habit habits estimate work out; usage; my usage; ai usage; my ai usage' },
    { href: '/2030', q: '2030: what could data centres’ CO₂ be?', sub: 'Mix the power sources and see the total change', keys: 'future forecast forecasts prediction projection scenario 2035' },
    { href: '/about', q: 'Who makes Hum, and who pays for it?', sub: 'Made and paid for by Kumar Ganduri. No company funds it', keys: 'about site website behind made maker owner author funded funding funds money pays sponsor trust bias contact error hum; does hum use ai; hum ai' },
    { href: '/sources', q: 'The weekly source check', sub: 'Which quotes are still on their pages, and which need another look', keys: 'source sources check checked checking fresh freshness quote quotes broken link links dead outdated stale verify verified trust' },
    { href: '/new', q: 'What’s new on Hum', sub: 'Every answer in the order it was added, and a feed to follow', keys: 'new newest latest recent recently added update updates updated changes feed rss atom subscribe follow news; what is new; whats new; what s new; new answers; latest answers' },
    { href: '/for-teachers', q: 'Hum in the classroom: a lesson for teachers', sub: 'One lesson on checking a claim against its source, free to print', keys: 'teacher teachers teach teaching school schools class classroom lesson lessons plan student students pupils worksheet activity education media literacy print printable' },
    { href: '/open-data', q: 'Use Hum’s data: download the answers and every quote', sub: 'Spreadsheet and JSON files, free to use, with what to keep in mind', keys: 'data dataset datasets download downloads csv json spreadsheet excel file files open licence license mit api reuse export raw research researcher' },
    { href: '/corrections', q: 'Corrections: what Hum got wrong and fixed', sub: 'The day, what was wrong, and what the site says now', keys: 'correction corrections corrected mistake mistakes error errors wrong fixed fix retraction retracted accuracy; what did hum get wrong' },
    { href: '/how-we-know', q: 'How we know: the method and every source', sub: 'Where each number comes from and how it is checked', keys: 'sources method methodology verdict verdicts citation citations cite evidence' },
    { href: '/convert', q: 'What does that number mean? A converter for MW, GW and TWh', sub: 'Turn a headline’s number into phone charges, homes and a share of the world’s data centres', keys: 'convert converter conversion converting unit units megawatt megawatts gigawatt gigawatts terawatt kilowatt mw gw twh gwh mwh kwh equals equivalent equivalents headline; how much is a gigawatt; how much is a megawatt; what is a gigawatt' },
    { href: '/where', q: 'Show me where it says that', sub: 'Paste an AI’s answer, and open each source at the very words', keys: 'check verify citation citations sources links ai answer chatgpt perplexity gemini claude hallucination hallucinate made up fake reference proof highlight where trust lying lies wrong; can i trust chatgpt; can i trust ai; is chatgpt lying; is ai lying; is chatgpt right; is this true; check an ai answer' },
    { href: '/code', q: 'Does this number still hold?', sub: 'Type in the code next to any number of Hum’s', keys: 'code codes lot number check verify recall recalled still true valid outdated old changed corrected scan' },
    { href: '/states', q: 'Data centres in your US state', sub: 'Every state’s share of electricity, on a map, with a card for each', keys: `us state states map america usa every which ${Object.values(STATES).join(' ')}` },
    { href: '/traced', q: 'Where did that number come from?', sub: 'Famous figures about AI, followed back to where they first appeared', keys: 'trace traced origin original source who said first history myth wrong repeated number figure statistic come from provenance' },
    { href: '/europe', q: 'Data centres in Europe, country by country', sub: 'Each country’s share of its electricity, and who keeps the figure secret', keys: 'europe european eu union eurostat map country countries compare secret confidential hidden italy poland portugal greece belgium austria switzerland czechia czech hungary romania bulgaria croatia slovenia slovakia estonia latvia lithuania luxembourg malta cyprus iceland serbia albania moldova montenegro macedonia turkey' },
    { href: '/forecasts', q: 'Forecasts, marked: how good were the old predictions?', sub: 'What people said data centres would use by a year that has come, next to what came', keys: 'forecast forecasts prediction predictions predicted wrong right accurate accuracy projection projections history hype overestimate underestimate old' },
    { href: '/night', q: 'What never sleeps: how much electricity a place uses at four in the morning', sub: 'The night floor of 65 parts of the US grid, year by year', keys: 'night floor baseload base load minimum demand grid zone overnight four in the morning hum hear sound weigh measure rising virginia texas ohio omaha' },
    { href: '/promises', q: 'Promises, with dates', sub: 'What companies and governments said would happen, by when, and what did', keys: 'promises pledges goals targets deadline deadlines due calendar kept broken missed net zero water positive commitments 2027 2028 2030' },
    { href: '/witness', q: 'What the sources said, and when', sub: 'A record that can’t be quietly changed. Try to cheat it', keys: 'witness record log changed deleted removed edited page archive proof tamper fingerprint hash trust' },
    { href: '/for-ai', q: 'Plug Hum into your AI', sub: 'Connect Claude, ChatGPT or another assistant to Hum’s sourced answers', keys: 'connect assistant mcp server connector plugin api chatgpt claude cursor integration developer llms' },
    { href: '/missing', q: 'The missing numbers: figures nobody publishes, and how to ask for them', sub: 'Who has each one, and a request ready to send', keys: 'missing numbers unpublished secret hidden refused foi freedom of information public records request records transparency disclose disclosure confidential ask office law eir rti woo who has the figure' },
    { href: '/lighter', q: 'Use AI with less energy: settings and habits', sub: 'With text to paste into ChatGPT or a coding agent', keys: 'less save saving reduce cut lower tips tip advice habits settings custom instructions agents.md claude.md codex cursor tokens efficient efficiently greener green lighter; use less energy; reduce my ai use; save energy; how to use ai less' },
    { href: '/guess', q: 'Three guesses: how much electricity does AI use?', sub: 'Drag a circle until it looks right, then see the real size', keys: 'guess guesses guessing game play drag circle size scale visual compare interactive; three guesses' },
    { href: '/read', q: 'Read a news story with Hum', sub: 'Paste it: Hum marks what it has checked and explains the numbers', keys: 'read article articles news story paste check fact checker factcheck text annotate headline journalist; check an article; check this article; fact check an article' },
    { href: '/anywhere', q: 'Hum on any page: a button for your browser', sub: 'Press it on a news story, and the story opens in Hum with notes beside it', keys: 'button browser bookmark bookmarks bookmarklet extension plugin addon add-on toolbar install chrome firefox safari edge app phone anywhere; browser extension; hum on any page' },
    { href: '/quiz', q: 'Test yourself: a quiz of ten guesses', sub: 'Guess, then see the answer and its sources. Send a friend the same ten', keys: 'quiz quizzes game play test guess guessing trivia challenge score fun' },
    { href: '/glossary', q: 'Words and units, in plain words', sub: 'What MW, TWh, PUE, scope 3 and inference mean', keys: 'glossary word words term terms jargon definition definitions meaning unit units abbreviation abbreviations dictionary' },
    { href: '/press', q: 'For journalists: key numbers and how to quote Hum', sub: 'The figures and verdicts people ask for, each with its source', keys: 'journalist journalists press media reporter reporters newsroom quote quoting fact sheet facts interview story article embed' },
    { href: '/claims', q: 'Claims, checked: every verdict in one list', sub: 'What people say about AI and data centres, sorted into false, partly true, true and nobody knows', keys: 'claim claims myth myths rumour rumours rumor rumors debunk debunked misinformation checked verdict verdicts; fact check; fact checks; true or false; is it true' },
    { href: '/in-brief', q: 'Every answer, in plain words', sub: 'All of Hum’s answers on one page, a line or two each', keys: 'brief summary summaries overview short shortest quick everything all gist digest simple; in brief; cheat sheet; one page; tl dr; the short version' },
    { href: '/sums', q: 'Check Hum’s sums', sub: 'Every sum Hum does, with arithmetic you can type into a calculator', keys: 'sum sums maths math arithmetic calculation calculations working workings worked multiply formula formulas; show your working; how did you work that out; check the maths; check the math' },
    ...glossaryFindables(glossary),
  ];
}

/* ---------- the front door ---------- */

/** The size ladder's rungs on the front door, smallest first. */
export const ZOOM_RUNGS = ['question', 'phone', 'home', 'homeyear', 'all'];
/** The claims people repeat most, to tap and stamp. */
export const FRONT_CLAIMS = ['bottle-of-water', 'google-search', 'netflix', 'reasoning', 'please-thank-you', 'delete-emails'];
const SECONDS_A_YEAR = 365 * 24 * 3600;
/** How each rung holds the one before it, in words ("about 56 questions charge one phone"). */
const FITS: Record<string, (x: string) => string> = {
  phone: (x) => `About ${x} questions charge one phone.`,
  home: (x) => `About ${x} phone charges.`,
  all: (x) => `About ${x} US homes for a year.`,
};

/** "What brings you here?": the front door's last band. Until 31 December 2026 there were four bands here, 26 links sorted
 *  by what Hum had built; now it is sorted by why somebody came. A new page goes under one of these or stays in
 *  "Everything on Hum": a door holds four links at most (tested). */
export const DOORS: [why: string, links: [href: string, label: string][]][] = [
  ['I heard something about AI', [['/claims', 'Claims, checked'], ['/read', 'Read a news story with Hum'], ['/where', 'Check an AI’s sources'], ['/anywhere', 'Hum on any news site']]],
  ['I use AI', [['/your-ai-year', 'Your year of AI'], ['/lighter', 'Use AI with less energy'], ['/for-ai', 'Let your assistant look things up here']]],
  ['A data centre is planned near me', [['/near-a-data-centre', 'What neighbours ask'], ['/planned', 'Its size in everyday terms'], ['/place', 'Find your place'], ['/letter', 'Write to the people who decide']]],
  ['I need to teach or quote this', [['/press', 'For journalists'], ['/for-teachers', 'Hum in the classroom'], ['/promises', 'Promises, with dates'], ['/missing', 'The missing numbers']]],
];
const doorsBand = (src: AnswersSource) => `<section class="fd-band" aria-labelledby="doors-h">
  <h2 id="doors-h">What brings you here?</h2>
  <div class="doors">${DOORS.map(([why, links], i) => `<nav class="door" aria-labelledby="door-${i}"><h3 id="door-${i}">${esc(why)}</h3><ul>${links.map(([h, l]) => `<li><a href="${h}">${esc(l)}</a></li>`).join('')}</ul></nav>`).join('')}</div>
  <p class="more-links"><a href="/topics">All ${src.answers.length} answers, by topic</a><a href="/today">Today’s question</a><a href="/earth">Watch data centres pass whole countries</a><a href="/topics" id="lucky">A random answer</a><a href="/about#everything">Everything on Hum</a></p>
  <p class="status">Each source shows the date its quote was checked on its page.</p>
</section>`;

/** The front door's body (inlined into index.html). Everything is prebuilt and reads with scripts off; the
 *  script turns the globe, runs the counter, stamps the claims and filters the lookup.
 *
 *    the planet (globe, headline, what Hum does, the lookup, live counter)  ->  claims people repeat (tap to
 *    stamp)  ->  one question out to the planet (size ladder, area-true)  ->  three things to remember  ->  topics */


export function homeBody(src: AnswersSource): string {
  const bySlug = new Map(src.answers.map((a) => [a.slug, a]));
  const rung = new Map(src.ladder.map((r) => [r.key, r]));
  const steps = ZOOM_RUNGS.map((k) => rung.get(k)!);
  const all = rung.get('all')!;
  const phone = rung.get('phone')!;
  const perSecondCharges = timesFit(all.wh / SECONDS_A_YEAR / phone.wh);
  const claims = FRONT_CLAIMS.map((s) => bySlug.get(s)!);
  const stamped = src.answers.filter((a) => a.stamp);
  const n = (s: string) => stamped.filter((a) => a.stamp === s).length;
  const one = bySlug.get('one-question')!, world = bySlug.get('world-share')!;

  const zoomSteps = steps.map((r, i) => {
    const before = steps[i - 1];
    const fit = before && FITS[r.key] ? ` ${FITS[r.key]!(timesFit(r.wh / before.wh))}` : '';
    return `<li data-key="${r.key}" data-wh="${r.wh}" data-val="${esc(energy(r.wh))}"><span class="what">${esc(r.label)}</span><span class="val num">${esc(energy(r.wh))}</span><p class="line">${esc(r.note.replace(/^./, (c) => c.toUpperCase()))}.${esc(fit)}</p></li>`;
  }).join('');

  const claimCards = claims.map((a) => `<article class="fd-claim" data-slug="${a.slug}"><p class="heard">You’ve probably heard</p><p class="said">${esc(a.heard!.replace(/^“|”$/g, ''))}</p>
<button type="button" class="tap js-only" aria-expanded="false" aria-controls="v-${a.slug}">Tap for Hum’s verdict</button>
<div class="after" id="v-${a.slug}"><span class="stamp-big ${stampClass(a.stamp!)}">${esc(a.stamp!)}</span><p class="result" id="r-${a.slug}">${esc(a.plain)}</p><div class="fd-links"><a class="more" href="/q/${a.slug}" aria-describedby="r-${a.slug}">See the sources →</a>${replyLink(a.slug, a.heard!)}</div></div></article>`).join('');

  return `<section class="fd-hero" aria-labelledby="front-h">
  <div class="fd-text">
    <h1 id="front-h">Heard something about AI’s <span class="dc">electricity</span> or water? Check it.</h1>
    <p class="fd-job">Every answer shows its sources. <a href="/about">No company funds it.</a></p>
    <div class="find">
      <div class="js-only" role="search"><label for="q">A claim, a news story, or an AI’s answer</label><textarea id="q" rows="2" autocomplete="off" enterkeyhint="search" placeholder="Type it, or paste the whole thing" aria-controls="picks" aria-describedby="q-note"></textarea><button type="button" class="q-clear" id="q-clear" hidden>Clear</button></div>
      <div class="one-do js-only" id="one" hidden><p id="one-say"></p><p class="fd-go"><button type="button" class="go" id="one-go"></button><button type="button" class="go quiet" id="one-or"></button></p><p class="muted">It stays in your browser. Hum never sees it.</p></div>
      <div class="ask-box js-only" id="ask" hidden><p>Nothing on this yet. Want Hum to check it? Hum keeps only this text and the day, for 90 days. Nothing else about you or your device is kept. Please leave out names and other personal details.</p><blockquote id="ask-text"></blockquote><p><button type="button" class="btn" id="ask-send">Send this question</button> <span class="muted" id="ask-done" aria-live="polite"></span></p></div>
      <p class="note muted" id="q-note" tabindex="-1">${src.answers.length} checked answers. Some people start with these:</p>
      <p class="sr-only" id="q-say" role="status"></p>
      <ul class="picks" id="picks">${FIND_START.slice(0, FIND_SHOWN).map((s) => findRow(bySlug.get(s)!)).join('')}</ul>
      <p class="near-link"><a href="/near-a-data-centre">Live near a data centre? Start here <span aria-hidden="true">→</span></a></p>
    </div>
  </div>
  <div class="fd-planet"><h2 class="fd-fact">The world’s data centres use about as much electricity as <span class="dc">France</span>.</h2><p class="fd-go"><a class="go quiet" href="/guess">Guess how big one question is</a></p></div>
  <div class="fd-globe" id="globe" data-wh="${all.wh}"><div class="globe-ctrls" hidden><button type="button" class="icon-btn" id="globe-spin" aria-label="Stop turning"></button></div></div>
  <p class="fd-legend" aria-hidden="true"><span><i class="sw-dc"></i>Big electricity users that use less than data centres</span><span><i class="sw-hub"></i>The biggest hubs</span></p>
  <div class="counter js-only" id="counter" data-wh-year="${all.wh}">
    <p class="k">Since you opened this page, the world’s data centres have used</p>
    <p class="v num"><span id="ctr" class="derived">0</span> <small>kWh</small></p>
    ${holdHtml({ label: 'a US home', wh: src.ladder.find((r) => r.key === 'homeyear')!.wh })}
    <p class="how">Every second, about ${perSecondCharges} phone charges. Hum’s sum: ${esc(energy(all.wh))} a year (${esc(all.note.replace(/^about [^ ]+ TWh /, '').replace(/^in /, ''))}) spread over the seconds in a year.</p>
    <button type="button" class="ctr-hold" id="ctr-hold">Pause counting</button>
  </div>
</section>

<section class="fd-band fd-claims" aria-labelledby="claims-h">
  <p class="eyebrow">What people say</p>
  <h2 id="claims-h">True, false, or nobody knows?</h2>
  <p class="muted">Tap a claim you’ve heard. Hum’s verdict comes from the sources, and each one links to them.</p>
  <div class="claims" id="claims">${claimCards}</div>
  <p class="score muted js-only" id="score" aria-live="polite">${claims.length} claims to check.</p>
  <p class="more-links"><a href="/claims">All ${checkedClaims(src).length} checked claims</a></p>
</section>

<section class="fd-band" id="zoom" aria-labelledby="zoom-h">
  <h2 id="zoom-h">From one question to the planet</h2>
  <ol class="zoom-steps" id="zoom-steps">${zoomSteps}</ol>
  ${dotLine(src.ladder.find((r) => r.key === 'question')!.wh, all.wh)}
  ${UNITS_NOTE}
  ${homesData(src)}
</section>

<section class="fd-band" aria-labelledby="take-h">
  <p class="eyebrow">The takeaway</p>
  <h2 id="take-h">Three things to remember</h2>
  <div class="take" id="take">
    <div><p class="who">You</p><div><p class="big">One question is tiny.</p><p class="src">${esc(one.share)}</p><p class="src"><a href="/your-ai-year">Work out your own year of AI →</a></p></div></div>
    <div><p class="who">Everyone</p><div><p class="big">All the world’s data centres together use as much as a country.</p><p class="src">${esc(world.share)}</p></div></div>
    <div><p class="who">The claims</p><div><p class="big">Most claims Hum has checked are partly true.</p><p class="src">Of ${stamped.length} checked claims: ${n('NO')} false, ${n('PARTLY')} partly true, ${n('YES')} true, and for ${n('NOBODY KNOWS')} nobody knows yet.</p></div></div>
  </div>
  <div class="share-row js-only"><button type="button" class="btn solid" id="copy-take">Copy these three</button><span class="muted" id="copied" aria-live="polite"></span></div>
</section>

${doorsBand(src)}`;
}

/** Today's page, prebuilt for the day it's built (CI rebuilds just after midnight UTC), so the card is there before
 *  any script and with scripts off. The card data is embedded (a JSON data block, not a script, so the CSP allows
 *  it); the script only swaps the card if the day has turned over since the build. */
export function todayBody(data: string, src: AnswersSource, day: number): string {
  const slug = todaySlug(src, day);
  const a = src.answers.find((x) => x.slug === slug)!;
  return `<section class="today" aria-labelledby="today-h"><h1 id="today-h">Today’s question</h1>
  <p class="muted"><span id="today-num">Hum #${Math.max(1, day + 1)}</span> · one question a day, the same for everyone. No sign-up.</p>
  <script type="application/json" id="answers-data">${data.replace(/</g, '\\u003c')}</script>
  <div class="card" id="card" data-slug="${slug}">${cardHtml(a)}</div>
  <div id="today-share"></div></section>`;
}

/** public/data/answers.json: what the browser needs for cards, search and Today. */
export function answersFile(src: AnswersSource, contentHash: string, builtAt: string, places: string[] = [], es: Spanish = { answers: {} }): AnswersFile & { companies: string[] } {
  return {
    contentHash, builtAt, launch: src.launch, deck: src.deck, ...(src.today ? { today: src.today } : {}),
    pages: [...searchPages(places, src.glossary), ...esFindables(es)],
    companies: Object.entries(src.sources).filter(([, s]) => s.kind === 'company_claim').map(([k]) => k),
    answers: src.answers.map(({ slug, q, cat, keys, type, heard, heardFrom, stamp, guess, result, reveal, world, you, share, points, range }) =>
      ({ slug, q, cat, keys, type, heard, heardFrom, stamp, guess, result, reveal, world, you, share, points, range })),
  };
}
