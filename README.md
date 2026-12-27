# Hum

**What people say about AI's electricity, water and CO₂, checked, with every source shown.** → [humearth.org](https://humearth.org)

[![Three guesses: how much electricity does one question use? A ring the size of one phone charge, with a question mark inside.](docs/guess.png)](https://humearth.org/guess)

Start with one of these:

- **[Three guesses](https://humearth.org/guess).** Drag a circle until it looks as big as one ChatGPT question, then see the real one. Then every data centre in the world. Then 2030.
- **[Read a story with Hum](https://humearth.org/read).** Paste a news story. Hum puts notes beside it: claims it has checked, sizes in everyday terms, slips like "megawatts per hour". It matches patterns, it isn't a language model, and the text never leaves your browser.
- **[Do something with it](https://humearth.org/letter).** Write to your council, your electricity company or an AI company with a polite, sourced letter. Or see [what would change your own year of AI most](https://humearth.org/your-ai-year), and [how to use AI with less energy](https://humearth.org/lighter).
- **[Ask for a missing number](https://humearth.org/missing).** Figures nobody publishes, who to ask for them, and a request ready to send. When somebody asks and a number comes out, it goes up with its source.
- **[Show me where it says that](https://humearth.org/where).** An AI gave you an answer with links. Paste it, and every claim opens its source at the very words, lit up. Nothing you paste leaves your browser. What you've checked stays in a notebook on your own device.
- **[Does this number still hold?](https://humearth.org/code)** Every number on Hum has a code, like the lot number on a box of medicine. Type it in years later and see if it still holds, has changed, or was recalled.
- **[Weigh a place at four in the morning](https://humearth.org/night).** What 65 parts of the US grid and 17 places in Europe use when almost everything is off, year by year, worked out from the grids' own hourly figures. Hear Virginia rise. Hum tried two ways to count data centres with it. Both failed their tests, and the page shows how.
- **[See how the old forecasts did](https://humearth.org/forecasts).** In 1999, half the US grid was going to power the internet. What people said data centres would use by a year that has now come, next to what came: too high, too low and right.
- **[See who promised what, by when](https://humearth.org/promises).** What companies and governments said would happen, the date they gave, and what happened when it came. The dates go into your calendar.
- **[Try to cheat the record](https://humearth.org/witness).** Every week Hum looks whether its sources still say what it quotes, and writes the result in a record that can't be quietly changed, not even by Hum. Your own browser checks it.
- **[Plug Hum into your AI](https://humearth.org/for-ai).** Claude, ChatGPT and other assistants can look things up in Hum (`https://humearth.org/mcp`, no sign-up), so they can answer with a source.
- **[Find your place](https://humearth.org/place).** More than thirty countries, states and cities, each with what Hum knows about data centres there, and what nobody has published.
- **[Look something up](https://humearth.org).** Does ChatGPT use a bottle of water per email? Will data centres cause blackouts? Each answer has a verdict in plain words, the quotes behind it, the sums, and what nobody knows yet.

Hum is independent and self-funded. No company pays for it, or to be in it or left out of it. Hum is built with heavy use of an AI coding assistant, Claude, which also read most of the quotes.

## How the numbers stay honest

The site won't build unless all of this holds:

- Every number a reader sees in an answer is in one of its quotes or in a sum shown on the page.
- Every sum adds up. The build works each one out again.
- Every quote has a link and the date it was read on the source's own page.
- A company's figure about itself is labelled as that, and is never ranked against independent measurements.
- Anything Hum worked out itself is drawn dashed or dotted. Published figures are solid.

Every Monday a script looks for each quote again. [What it found, and what it couldn't read](https://humearth.org/sources). When Hum gets something wrong, it goes [on the corrections page](https://humearth.org/corrections).

## Use the data

Every answer, quote and sum is a [CSV or JSON file](https://humearth.org/open-data). The source of truth is [`data/sources/`](data/sources).

## Run it

Node 24.

```bash
npm install
npm run build:data   # check every number and quote, and write the pages
npm run dev          # http://localhost:5173
```

```bash
npm test             # unit tests
npm run build        # production build, with link pictures
npm run test:e2e     # browser tests (first: npx playwright install chromium webkit)
npm run lighthouse   # speed, after a build
```

Vite and TypeScript, no framework. Pages are written at build time, and every answer reads in full with scripts off. A strict Content-Security-Policy lets nothing load from other servers, except Cloudflare's cookieless visit count.

| Where | What |
|---|---|
| `data/sources/` | Every figure, quote, sum and answer |
| `src/answers/` | The answers, search, Three guesses and the story reader (pure functions, tested beside the code) |
| `src/footprint/` | The energy, CO₂ and water model |
| `scripts/` | The build, the weekly quote check, link pictures |
| `DESIGN.md` | The design system: brightness means certainty |

## Found a mistake?

[Open an issue](https://github.com/kumarganduri/humearth/issues/new) with the page and what looks wrong. A better primary source is the most useful thing you can send.

## Licence

[MIT](LICENSE) for the code, the answers and the sums. The quotes belong to their publishers.
