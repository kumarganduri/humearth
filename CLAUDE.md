# Hum (humearth)

An open-source data story for everyone: the world's data centres already use as much electricity as a country, and AI is the fastest-growing part. Two layers: a headline anyone gets in 10 seconds, and every number's source underneath.
v2 design: `docs/designs/hum-v2-world-story.md` (approved). Stage 1a engineering plan: `docs/designs/hum-v2-stage-1a-plan.md` (eng review cleared). Sourcing record: `docs/sources/stage-1a-sourcing.md`. v1 (kid-first clay world) design: `docs/design-plan.md` (superseded).

## Design System
Always read DESIGN.md before making any visual or UI decisions.
All font choices, colors, spacing, and aesthetic direction are defined there.
Do not deviate without explicit user approval.
In QA mode, flag any code that doesn't match DESIGN.md.

## Numbers are the product's honesty
- Every figure lives in `data/sources/` with low/mid/high, a unit and https sources, each quote checked on the page itself (`checked: "page"`), never from a search summary. Never hard-code a figure in UI code.
  - `constants.source.json`: per-use figures (text, picture, video), water, grid carbon, AI share.
  - `series.source.json`: only what sources published, per year (electricity and CO2). Unpublished edges stay `null` and are never filled in.
  - `countries.source.json`: rows copied from a named dataset file (`checked: "dataset"`, sha256). `npm run check:countries` re-downloads the file and compares every row; it fails only when one of Hum's numbers changed (a re-published file with the same rows just logs a note).
  - `answers.source.json` (v4): the reviewed answers, their quotes (`sources`) and Hum's sums (`calcs`, each an arithmetic `expr` the build evaluates against its `result`). Every number a reader sees in an answer (question, right guess option, answer, reveal, world line, share line, chart labels) must appear in one of its cited quotes or sums, or the build fails (`src/answers/schema.ts`). Assumptions in a sum go in `assume` and must be shown in its text. Every answer also has `plain`: the verdict and one everyday comparison in plain words, shown first on its page and on the front door's claim cards; the build rejects energy units (Wh, kWh, TWh, MW, GW) in it.
- `npm run build:data` validates everything and writes `public/data/*.json` plus the prerendered How We Know body. The build fails on any unsourced or out-of-order value.
- Years between published figures are derived by `src/footprint/series.ts` and tagged `published` / `derived` / `none`. The UI must draw derived values differently (dashed, hatched or dotted, per DESIGN.md).
- Say consumption vs generation explicitly. The IEA quotes both, and Hum uses consumption.

## Testing
- `npm test` (Vitest, unit). Tests live next to code as `*.test.ts`.
- `npm run test:e2e` (Playwright, against the production build, desktop + phone, port 4191, audio muted). Specs in `e2e/`.
- `npm run typecheck`, `npm run check:budget` (after build: first-screen JS <= 90 KB gz, no three.js).
- `npm run check:quotes`: the freshness watch. Downloads every quoted page (HTML or PDF) and checks each quote is still there (found / changed / missing / down). A source that is itself an Internet Archive copy is `saved` and not downloaded again. The Archive blocks this script as a suspected bot (HTTP 429): when it refuses, the run stops asking; don't get around it with another client or browser name. `.github/workflows/freshness.yml` runs it every Monday and keeps one "Freshness watch" issue (its state is a hidden comment in the issue); pages down 3 weeks in a row join the issue, unless the quote was read by hand since the page went down (`downSince` in the issue's state) and within 90 days. A site that refuses the script (HTTP 401/403/429, a bot or cookie page: `refusesScript`) is different: its quotes join the issue only once their `retrieved` date is more than 90 days old (`HAND_DAYS`, `handDue`). To clear one, re-read the quote on its page in a browser and set `retrieved` to that day. Logic in `scripts/lib/freshness.ts` (tested). With `--write` it saves every result to `data/freshness.json`; the Monday run commits that file (results from a home connection are mostly rate-limited, so don't commit a local run), and build-data turns it into `/sources` ("The weekly source check", `src/how/sources.ts`). The next daily build deploys it.
- `npm run lighthouse` (after a build): every page in `lighthouserc.json`, three groups at once; `-- 2/4` runs one group. It closes its own browsers.
- CI (`.github/workflows/ci.yml`) runs all of it, with Lighthouse in four jobs of its own beside the tests; a deploy needs them all. Main deploys to Cloudflare Pages when the secrets exist. The `source-data` job runs `check:countries` separately, so a revised country number turns it red without blocking deploys.

## Architecture notes
- **Front door `/` (since 2026-11-15)**: prebuilt by `homeBody` in `src/answers/pages.ts` from `answers.source.json` (ladder rungs for the zoom and counter, claims, shares for the takeaways); `src/front.ts` turns the globe (reusing `src/globe/earth.ts`, `centred`), runs the counter, drives the zoom canvas, stamps the claims and filters the lookup. Styles in `src/front.css`.
- **v4 (branch `hum-v4`)**: the answer library; `/q/{slug}` answer pages and `/topics/*` are generated by `npm run build:data` from `answers.source.json` (`src/answers/pages.ts`, gitignored `q/`, `topics/`, `topics.html`) and picked up by `vite.config.ts`. `/today` is one card a day from launch (UTC). The globe home moved to `/earth` (`earth.html`); old `/?year=` and `/?s=` links forward there. Plan: `docs/designs/hum-v4-build-plan.md`; spec: `docs/designs/hum-rebuild-spec.md`; prototype and reviews: `prototype/v4/`, `docs/designs/hum-prototype-review.json`.
- `homes` in `answers.source.json`: a typical home's yearly electricity by country (each in its quote or a sum, validated like a ladder rung). The front door swaps the zoom's US home for the visitor's country, picked by browser language region (`homeFor` in `src/answers/pure.ts`). `/near-a-data-centre` ("Living near a data centre", `nearBody`) groups the neighbours' questions from existing answers.
- `/about` ("Who makes Hum") is generated too (`aboutBody` in `src/answers/pages.ts`). Search (`matches` in `src/answers/pure.ts`) covers answers, each answer's hidden `keys` (synonyms, places) and the site's own pages (`searchPages`: The Earth for country and hub names, 2030, About); a result must cover at least half of the query by word rarity, so one common word is not a match. A question about AI as a whole ("how much energy does AI use") finds the answer whose `keys` list its words (`ai energy`), in any order. When nothing is found, `withoutSlips` puts likely typing slips right and the page says so; real places one letter away go in `NOT_SLIPS`. On a tie, the answer whose question names the searched words comes first (so "Loudoun" finds the Loudoun answer before Virginia's). `today` in `answers.source.json` is Today's rotation (everyday cards); the front door still plays the whole `deck`.
- For search engines: `public/robots.txt`, a generated `public/sitemap.xml` (`sitemapXml`), a generated `404.html` (so Cloudflare Pages answers unknown paths with 404, not the home page), and schema.org data on every answer page (`answerLd`: ClaimReview for claims, Article for questions). Visits are not counted for automated browsers (`navigator.webdriver`), so test agents and Playwright don't show up in Web Analytics. Launch drafts: `docs/launch/launch-drafts.md`.
- `/new` ("What’s new", `newBody`) lists every answer under the day it was added, newest first; `public/feed.xml` (`feedXml`, Atom) is the same for feed readers, and every page's head points to it (`FEED_LINK`). Both read each answer's `added` date in `answers.source.json` (required, YYYY-MM-DD, not before `launch`): set it to the day a new answer first ships, and leave it alone afterwards.
- `/for-teachers` ("Hum in the classroom", `teachBody` in `src/answers/teach.ts`): one printable lesson made from the front door's claims, the calculator and the takeaways. Nothing is typed in but the suggested minutes. On paper the verdicts stay shut unless opened first; answer pages open their folds for printing (`src/answer-page.ts`).
- `/open-data` ("Use Hum’s data", `dataBody` in `src/answers/data.ts`) offers `public/data/answers.csv` (one row an answer) and `public/data/sources.csv` (one row a quote, from `quoteRows`), both written by build-data, plus the JSON files the site loads.
- `/corrections` (`correctionsBody`): the `corrections` list in `answers.source.json` (date, text, and either an answer's `slug` or a `page` with `pageName`). An answer named by one shows it on its own page (`correctionNote`). Add an entry when a wrong number, verdict or statement that was live is fixed; a figure that changed because its source did goes in the changelog on How we know, and typos or moved links are not listed.
- `/convert` ("What does that number mean?", `convertBody` in `src/answers/convert.ts`, woken by `src/convert.ts`): a number in Wh..TWh, or a size in kW/MW/GW taken as drawn every hour of a year (a ceiling, and the page says so), restated in the size ladder's rungs. The yardsticks are the `ladder` in `answers.source.json`, never typed in; counts are rounded to two figures and a line is dropped when its count is under one or a billion and over. The number is kept after the `#`.
- `/quiz` ("Test yourself", `quizBody` / `quizEndHtml` in `src/answers/more.ts`, `src/quiz.ts`): ten cards from Today's rotation (`quizPool`), shuffled by a seed kept after the `#` (`quizPick`), so a shared link deals the same ten. Nothing is stored. `src/answers/play.ts` plays one card, for Today and the quiz.
- `/glossary` (`glossaryBody`): the `glossary` list in `answers.source.json` (id, term, plain, see: answer slugs), validated by the build. Each term is also a search result; on a tie, search puts answers before the site's pages, and a word's rarity is counted among answers only.
- `/press` ("For journalists", `pressBody`): the ladder's figures with each source and check date, the front door's claims, and how to quote Hum. Nothing typed in.
- `/claims` ("Claims, checked", `claimsBody` in `src/answers/extra.ts`): every checked claim grouped by verdict, false first. `/in-brief` (`briefBody`): every answer's `plain` on one page. `/sums` ("Check Hum's sums", `sumsBody`): every `calc` with arithmetic a reader can retype (`sumCheck`), and `public/data/sums.csv` (`sumsCsv`). `/about` counts the quotes by kind (`kindsHtml`). Nothing typed in.
- Every answer page also says when it was added and between which days its quotes were checked (`datesLine` in `src/answers/render.ts`), links the glossary words whose `see` names it (`wordsLine`) and its whole topic. The quiz has a claims-only round (`quizPool(d, 'claims')`, link `/quiz#claims=<seed>`). The 404 page offers the words in the address as a search (`wordsFromPath` in `src/answers/pure.ts`).
- `public/manifest.webmanifest` lets a phone add Hum to its home screen; its icons (`dist/og/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) are drawn from the favicon by `scripts/build-og.ts`. `/open-data` carries schema.org `Dataset` data (`dataLd`), `/glossary` `DefinedTermSet`, `/claims` `ItemList`. In search, `true` and `false` are small words, so "is it true that…" finds the answer.
- Link pictures (1200 x 630, `npm run build:og`, part of the build): `src/answers/og.ts` draws an answer's, `src/answers/cards.ts` the other generated pages' (`CARD_PAGES`; `pageCard` gives a page its `og:image` and alt text), `src/present/og.ts` the globe cards. Counts come from the data. The mono font's file calls its family "… Mono ExtraLight"; `scripts/build-og.ts` maps the name and stops the build if the font isn't found.
- Every answer page has "Put this on your site" (`embedCode` in `src/answers/render.ts`): its card picture (`/og/q/{slug}.png`) and a link, no script. `public/opensearch.xml` lets a browser add Hum's search (`/#q={searchTerms}`); on the front door "/" focuses the search box and "A random answer" opens one.
- A search is carried in the address after the # (`/#q=water`, `searchHash` / `searchFromHash` in `src/answers/pure.ts`), so it can be sent as a link without reaching a server.
- `/your-ai-year` ("Your year of AI"): the calculator, prebuilt by `yearPageHtml` in `src/present/year.ts` with an average ChatGPT user's year (the same engine as `/earth`'s weekly "Your part", times 52). Its yardsticks (phone charge, home, flight, a person's CO2, the average and heavy user) come from `answers.source.json` via `yearCompare`, never typed in. `src/year.ts` wakes the sliders; a shared link keeps the answers after the `#`.
- "Send this question": when the front door's search finds nothing, the visitor can send the question (shown exactly as it would be sent, cleaned by `cleanAsk` in `src/ask/clean.ts`). `functions/api/ask.ts` cleans it again and keeps only the text and the day in the KV namespace bound as `ASKED`, for 90 days; without the binding it answers 503 and the page offers GitHub instead. `npm run asked` lists them (needs `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `ASKED_NAMESPACE_ID` in your shell).
- `src/answers/` is pure (render, schema, pages, og, pure); `src/answers-client.ts` wakes Today; `src/answer-page.ts` only binds Share.
- `src/footprint/` is pure (no DOM): engine (usage counts -> Wh / CO2 / water), series derivation and crossings, schema validation.
- `src/how/render.ts` is pure string rendering, used at build time to prerender How We Know.
- Stage 1a is in progress on branch `hum-v2`. The home page is a placeholder until T4 builds the prebuilt hero (`src/hero.generated.html`). `src/legacy.ts` quietly removes v1 share links and saved worlds.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. When in doubt, invoke the skill.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- Strategy/scope → invoke /plan-ceo-review
- Architecture → invoke /plan-eng-review
- Design system/plan review → invoke /design-consultation or /plan-design-review
- Full review pipeline → invoke /autoplan
- Bugs/errors → invoke /investigate
- QA/testing site behavior → invoke /qa or /qa-only
- Code review/diff check → invoke /review
- Visual polish → invoke /design-review
- Ship/deploy/PR → invoke /ship or /land-and-deploy
- Save progress → invoke /context-save
- Resume context → invoke /context-restore
- Author a backlog-ready spec/issue → invoke /spec
