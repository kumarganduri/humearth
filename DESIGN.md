---
# gstack: design-md-format=spec
name: Hum
description: The planet at night seen from orbit, where only measured electricity is allowed to shine; calm, precise, serious and beautiful.
colors:
  night: "#0B0D12"
  surface: "#161A23"
  rule: "#2A3038"
  text: "#F2EBDD"
  text-muted: "#9BA1AD"
  data-centres: "#FFA630"
  ai: "#FFF1C9"
  country: "#7D93B5"
  forecast: "#B07A2E"
  band: "#3A2A14"
  primary: "#FFA630"
  on-primary: "#0B0D12"
  focus: "#FFF1C9"
  success: "#5FBF8F"
  warning: "#FF6B5B"
  error: "#FF6B5B"
typography:
  display:
    fontFamily: Instrument Serif
    fontWeight: 400
    fontSize: clamp(2.4rem, 5.2vw, 4.1rem)
    lineHeight: 1.04
    letterSpacing: -0.005em
  title:
    fontFamily: Instrument Serif
    fontWeight: 400
    fontSize: clamp(1.9rem, 3.6vw, 2.6rem)
    lineHeight: 1.1
  body:
    fontFamily: Atkinson Hyperlegible Next
    fontWeight: 400
    fontSize: 1.0625rem
    lineHeight: 1.6
  label:
    fontFamily: Atkinson Hyperlegible Next
    fontWeight: 700
    fontSize: 0.95rem
  mono:
    fontFamily: Atkinson Hyperlegible Mono
    fontWeight: 400
    fontFeature: tnum
rounded:
  sm: 3px
  md: 6px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 72px
components:
  button-primary:
    textColor: "{colors.data-centres}"
    borderColor: "{colors.data-centres}"
    rounded: "{rounded.md}"
  badge-measured:
    backgroundColor: "{colors.data-centres}"
    textColor: "{colors.night}"
    rounded: "{rounded.sm}"
  badge-explained:
    borderColor: "{colors.text-muted}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.sm}"
  nav-link:
    textColor: "{colors.text}"
---

# Hum

## Overview

**Creative North Star:** "Lights at Night". The planet at night, seen from orbit: brightness is a unit of evidence. Only measured electricity gets to shine. Forecasts are dim, and calculated values are dashed.

**Product context:** Hum v2 is an open-source, carefully sourced editorial data site about the electricity, CO2 and water used by data centres and AI. It is for everyday adults who use AI, and stays readable by a teenager. It works in two layers: a headline you get in 10 seconds, and a data layer for skeptics, teachers and journalists. Plan: `docs/designs/hum-v2-world-story.md`.

**Mode per surface:**
- **The first screen** is a poster. The headline and a live chart own the viewport.
- **The story sections and How We Know** are for reading, in one 640px column.
- **The calculator and the year slider** are tools to operate.

**Reference sites:**
- https://ourworldindata.org (trust, sourcing), https://pudding.cool (personality) and https://ember-energy.org/data/ (energy data). All three are light pages with charts kept small. Hum departs from them with a dark page where the chart is the hero.
- Three independent design proposals (2026-10-03) all converged on a dark page, amber for energy, and ranges printed as prominently as the main figure.

**Key characteristics:**
- **The first five seconds:** a quiet "oh". A sentence-sized headline, then one amber bar standing among grey-blue countries.
- **Every number is a reading, not a claim:** `240 · 415 · 580 TWh`, or "single published estimate".
- **Nothing pulses, counts up or glows for decoration.** Things move only when the reader moves them.
- **Every chart ends with a source line** that links to How We Know.

## Colors

**Strategy:** Committed. Night owns the page, and one amber hue carries the subject (data-centre electricity). Everything else is quiet reference.

**Light or dark:** dark, decided by the subject and the use scene. The story is electricity seen as light at night, and the stage 2 hero is a night Earth. The page is single-theme on purpose. How We Know uses the same night palette with a capped measure (62 to 70 characters) so long reading stays comfortable.

**Colour roles:**
- **The brightness rule:**
  - `data-centres` amber is only for measured electricity: published figures and their bars, lines and badges.
  - `forecast` is the same hue, dimmed. It is used for projections and forecast bars.
  - `band` with dashed `forecast` edges marks uncertainty ranges.
  - Calculated (derived) values reuse their colour but are dashed (lines), hatched (areas) or dotted-underlined (in sentences).
- **The AI slice:** `ai` (white-hot) is only for AI's share inside the data-centre total. It always sits behind a 2px `night` gap and carries a direct label, because amber against white-hot alone is only 2.2:1.
- **Countries:** `country` (cool moonlight) is for the reference countries. They are context, never the story.
- **Interaction:** `primary` is amber (an outline button: amber text and border on night). `focus` is a 2px white-hot outline.
- **Warnings:** `warning` and `error` always come with a word and an icon, never colour alone.

**Contrast on night:**

| Token | Contrast |
|---|---|
| text | about 16:1 |
| text-muted | about 7:1 |
| data-centres | about 9:1 |
| country | about 6:1 |
| forecast | about 5:1 |

## Typography

- **Display: Instrument Serif,** set upright. Use it for the headline sentence and section titles only. The italic is not used as decoration. Emphasis in headlines is colour (amber for "data centres", white-hot for "AI"), never weight tricks.
- **Body: Atkinson Hyperlegible Next.** It is built for legibility, so a teenager on a 320px phone reads it easily, and it carries over from Hum v1. Size 17px with line height 1.6.
- **Numbers: Atkinson Hyperlegible Mono** with tabular figures. Use it for every figure, axis tick, range, the slider year and the calculator outputs, so numbers line up and never jitter as the slider moves.
- **Loading:** self-host all three with `@fontsource` (OFL-1.1, verified 2026-10-03) at the weights used: display 400, body 400/700, mono 400/600. Use `font-display: swap` with real fallbacks (Georgia; system sans; ui-monospace).
- **Scale:** display about 41–66px, title about 30–42px, body 17px, small/label 13–15px, mono badge 12px with 0.08em tracking (12px is the floor for any text).

## Layout

- **First screen (poster):**
  - Desktop: a 5/7 asymmetric grid, with the headline and range reading on the left and the live race, year slider and Play button on the right.
  - Phones: one column, headline first, then the race, with the slider in thumb reach.
- **Front door (`/`, since 2026-11-15):** the planet, then the scale, then the claims, then what to remember.
  - The first screen pairs the night globe (countries data centres have passed lit amber, the biggest hubs as cream dots sized by their power, never in amber) with the headline fact, one line saying what Hum does ("Hum checks it, and shows every source", display face in `ai`), and the lookup, which lists three answers before anyone types so an empty box never invites a chatbot question. A live counter of electricity used since the page opened follows; it is a sum, so its digits are dotted. Phones put the globe first, at most 230px, so the search is on the first screen.
  - Claims people repeat come next, as cards; tapping one stamps Hum's verdict (a rotated, bordered stamp in the verdict's colour) above the one-line answer and a link to the sources.
  - "From one question to the planet": the size ladder as five ruled rows (one question, a phone charge, a home's day, a home's year, all data centres). It was a sticky zoom over two screens until 2026-12-25; Three guesses does that job by hand, and the zoom gave its answers away.
  - "Three things to remember" closes the story.
  - "What brings you here?" is the last band (since 2026-12-31): four doors named for why somebody came, each a short ruled list of links, two by two on wide screens. A door holds four links at most. A new page goes behind a door in place of another link, or only in "Everything on Hum": the front page never gets a band for a feature.
- **Answer pages (since 2026-12-25):** the plain-words line is the page's headline sentence, so it has the display face. The full answer follows in paragraphs of two or three sentences (`paragraphs` in `src/answers/render.ts`), never one block.
- **Menu:** Guess, Read, Answers, How we know. Two things to do, then where to look, then why to believe it.
- **Three guesses (`/guess`, since 2026-12-25):** one question, one stage, one control. The ring (`country`) is a size people know; the visitor's guess is dim and dashed, the real circle bright (`ai` for a question, amber for data centres, dim and dashed for the 2030 forecast). Circles are area-true. The real one is never on the page's stage before a guess is locked in. On phones the question, the stage and the button share the first screen, down to 320 x 568; on wide screens the stage takes seven of twelve columns.
- **Read it with Hum (`/read`, since 2026-12-25):** the story in the reading column, Hum's notes beside each paragraph (under it on phones). A claim is underlined in amber, a size dotted in `country`, a unit slip underlined in `warning`; every mark also carries a number, so colour is never the only sign.
- **The story:**
  - One left-aligned 640px reading column. Charts break out to the full content width (max 1120px).
  - 20px side gutter, 48–72px between sections, separated by a 1px `rule` line rather than by cards.
- **Charts:**
  - Labels sit directly on the lines, with no legends.
  - No y-axis line, hairline `rule` gridlines, and units on the top tick only.
- **Lists of unequal things** (impacts, levers) are ruled rows with a badge column, not card grids.

## Elevation & Depth

The page is flat. Depth comes only from `surface` panels on `night` and from 1px `rule` lines. There are no shadows, no glow halos, no frosted glass and no gradients. The stage 2 three.js night Earth is the only real depth on the page.

## Shapes

Small, quiet radii: 3px for bars and badges, 6px for buttons and panels. Bars are flat rectangles. The range band behind a bar is a dashed outline 3px larger than the bar.

## Components

- **Range reading:** the middle value is large and amber in mono. Low and high are muted and one step smaller, separated by `·`. A caption underneath names the year and the source type (published, calculated, forecast range).
- **Year slider:**
  - It is a native range input with arrow-key steps and `aria-valuetext` such as "2030: about 945 terawatt-hours".
  - The page opens at the latest measured year. A "Play 2017 to 2035" outline button animates it (650ms a year) and becomes "Pause".
  - Under reduced motion, Play jumps straight to 2035.
- **Country race:**
  - It is a sorted horizontal bar chart. The data-centre row is amber with the AI slice in white-hot; country rows are `country`.
  - Rows reorder with a 350ms ease-in-out move.
  - Forecast years use `forecast` with the range band behind the bar. Calculated years are dashed.
- **Fan chart:** the measured history is a solid, bright line with dots. Calculated history is a dashed amber line. The forecast is a dim dashed line inside a `band` cone with dashed edges. Country reference lines are labelled at the right end.
- **Badges:** ESTIMATED (one number for the world; it said MEASURED until 2026-12-26, but the sources call theirs estimates) is a solid amber fill with night text. EXPLAINED is a muted 1.5px outline. Fill versus outline carries the meaning, not colour alone.
- **Button:** an outline in amber, filling with a 12% amber tint on hover and showing the white-hot outline on focus. The minimum target is 44px.
- **States:**
  - **Loading:** the chart shows the latest published figure as static text first.
  - **No JavaScript:** a static table.
  - **Missing data:** the label "no projection published" (greyed).
  - **Long country names:** these truncate with a full name in the accessible label.

## Do's and Don'ts

**Do:**
- Print the range next to every number, or label it "single published estimate".
- Dash or hatch every calculated value, in charts and in prose (dotted underline).
- Put a source line under every chart.
- Use amber only for measured data-centre electricity.
- Keep every interactive target at 44px or larger, down to 320px wide.

**Don't:**
- No glow halos, neon edges, radial spotlights or gradient text. They are the dark-page AI cliché, and brightness here means data.
- Don't animate anything the reader didn't touch: no count-up numbers, pulsing dots or autoplaying loops.
- Don't use red or alarm colours for the future. Forecasts are dim, not scary.
- No card grids, icon tiles, kickers above headings, or centred everything.
- No kid comparisons (balloons, bathtubs) as the main unit. Use real units, plus one everyday comparison where it helps.

## Motion

- **Approach:** minimal and functional. Only reader-driven changes animate.
- **Easing:** entering eases out, exiting eases in, moving eases in and out.
- **Duration:**
  - bar width 350ms
  - row reorder 350ms
  - Play steps 650ms a year
  - everything else 150–250ms
  - `prefers-reduced-motion` turns all transitions off
- **The one authored moment:** pressing "Play 2017 to 2035" and watching the amber bar pass France, Germany, then Japan.

## Decisions Log

| Date | Decision | Rationale |
|---|---|---|
| 2026-10-01 | v1 design system: toy globe, clay and dawn light | Kid-first Phase 1 |
| 2026-10-03 | Replaced with v2 "Lights at Night" | The founder found v1 too kid-oriented and unclear. The approved Hum v2 doc moves to adult data journalism in two layers. Three independent proposals plus research (OWID, The Pudding, Ember) converged on a dark page with an amber subject. Approved preview: https://claude.ai/artifact/55tZYU2wTeKooFKiYLLcsQ |
| 2026-10-03 | Brightness means certainty (measured bright, forecast dim, derived dashed) | Turns honesty into the visual identity, so skeptics trust it |
| 2026-10-03 | The page opens at today, with a Play button (replaces autoplay on load) | Scale shock with no waiting; respects reduced motion |
| 2026-11-15 | Front door rebuilt: globe, zoom out from one question, stamped claims, three takeaways, a lookup with a list | The founder found the answer library dull and unclear; two rounds of simulated visitors agreed the page didn't say what Hum is or what to take away. Prototype approved: https://claude.ai/artifact/B4eotwba7urKfAkvHPgytx |
| 2026-11-15 | Front door reordered: what Hum does and the lookup on the first screen, claims before the zoom, zoom cut to two screens | Round 3 of the simulated test: only 4 of 20 read the new page as a fact-checker (several read it as an alarm page), 16 struggled to find search, and 17 felt stuck in the five-screen zoom |
| 2026-12-25 | "Three guesses" added, linked first on the front door | Before launch the founder judged the site not good enough to be proud of: it told people things and gave them nothing to do. Here their own guess is the story |
| 2026-12-25 | Front door: the zoom became a plain ladder; the menu leads with Guess and Read; answers open with a display sentence and short paragraphs | A tough first-time review: the 15-year-old left at the dense paragraphs, and the two new pages were in no menu |
| 2026-12-26 | One finish for every page: the shared footer on the older pages too, How we know without its own header colour, curly apostrophes and CO₂ in Hum's own words (sources' quotes stay as published) | Looking at 30 pages side by side at phone size showed two generations of pages |
| 2026-12-26 | The forecast chart is drawn twice, 640 wide for the reading column and 350 for a phone; ranges in sentences read "1,200 TWh (700 to 1,700)" | One 1080-wide drawing shrank its labels to 4px on a phone, and nothing said which of three dotted numbers was which |
| 2026-12-26 | "Press and hold" in the front door's counter card: one small light for each home's whole year | A number in kWh ticking up means nothing to most people; how long you held a button does |
| 2026-12-26 | /earth's MEASURED badges became ESTIMATED | The sources call their own world totals estimates |
| 2026-12-26 | "What you can do" on the front door: change your own year, write to the people who decide, check any story | The founder asked for features with an impact on people's lives. Hum told people what is true and left them there; these are for the moment after |
| 2026-12-27 | Tips on /lighter are numbered only where there are figures to rank them by; the coding tips are a plain list | A number in front of a tip says "this one matters more", and nobody has compared the coding tips |
| 2026-12-27 | /place: bars compare a place's share with the world's, and gaps come in two lists: what nobody has published, and what Hum hasn't checked | Reviewers outside the US said Hum felt American. A short page that says what is missing is more use than a padded one |
| 2026-12-27 | "Reply to someone who said this" on every claim starts with what is right in the claim | A verdict stamp sent to a friend feels like a slap |
| 2026-12-27 | /missing shows each number's state in a word and a sign, never by colour alone, and folds the request inside the card | The page has to be read as a list first: what is missing, who to ask, what came back. The letter is for the one card a person picks |
| 2026-12-27 | /witness opens with a box the visitor can cheat in, and the explanation comes after | Nobody reads about a hash chain. Changing one letter and seeing every group of the fingerprint underlined takes ten seconds and needs no explanation |
| 2026-12-27 | /promises has no score, no share kept and no red; a state is a word and a sign | Hum chose the entries, so a percentage would mislead, and red would read as a verdict on people rather than on a date |
| 2026-12-27 | Front door band "Don't take anyone's word for it": promises, the record, and Hum inside an assistant | These three keep working after the page is closed, and the last one reaches people who never open a reference site |
| 2026-12-27 | /night draws its columns in the country colour, and its sound is the pitch, not the loudness: twice the power is one octave | Amber means data centres, and this is all electricity. A 60% rise is hardly louder to the ear, but it is a clear step in pitch |
| 2026-12-27 | /forecasts puts what was said (the forecast colour) and what came (a light diamond) on one line from zero, oldest first, with no red or green | Read down the page it is a history. A forecast that missed isn't a failure of character, so the mark is a word and an arrow |
| 2026-12-27 | /where asks for a verdict only after the source was opened, with the claim's years, names and hedges listed to compare | People trust an answer with links more, even when the links are wrong. A number that lights up would make that worse unless it starts a comparison |
| 2026-12-27 | A number's code is shown in the mono face with a dash in the middle; its state is a word and a sign, and the coloured edge only repeats it | It has to be read aloud, typed from paper, and understood without colour |
| 2026-12-31 | Front door: four bands at the bottom (missing numbers, don’t take anyone’s word, what you can do, topics) became one, "What brings you here?" | The founder put the launch off: still behind. The page had grown a band for each thing Hum built, 26 links sorted by Hum’s history. A visitor knows why they came, not what Hum made |
| 2027-01-01 | Hubs on the globe: plain cream dots, not amber glows | Amber means “uses less than data centres”. With amber glows over Virginia and Texas, the US looked like one of those countries, and the legend beside it said otherwise. It was also the glow halo this document rules out |
| 2027-01-01 | The bottle-of-water answer leads with the amount: one bottle covers about 40 to 75 questions | A tough first-time review: a parent leaves after “Partly”. An amount is what people repeat |
| 2027-01-01 | Front door: one question and one box first (a claim, a story, or an AI’s answer), the planet and the France fact second | A tough first-time review found five products behind six headlines, and the search below two buttons and a globe. What most people arrive with is something they heard. The founder said yes on 1 January 2027 |
| 2027-01-02 | Answers over 250 words have small headings inside them: the body face at body size, bold, close to the text under them | On a phone a 400-word answer was one wall of text, and nobody could find “who pays” in it |
| 2027-01-02 | /states draws the US as equal squares in five steps of amber, with the figure in each square; on phones the square keeps only its two letters | A real map makes Montana loud and Virginia invisible. Equal squares give each state the same voice, and amber is right because these are published figures. The number or the card says it too, so nothing rests on colour alone |
| 2027-01-02 | /europe uses the same squares, and a country that keeps its figure confidential is hatched and says “secret” | A missing figure and a hidden one are different facts, and the hidden one is the news. Hatching is not a shade of amber, so it can’t be read as a small share |
| 2027-01-02 | /traced draws a number’s way as one line down the page: solid where a document names the one before it, dashed where that is only likely, dotted where Hum can’t tell | The same rule as everywhere on Hum: solid is known, dashed is worked out. The words beside each step say it too. No red, because nobody is being caught |
