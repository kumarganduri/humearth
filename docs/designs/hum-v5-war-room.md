# Hum v5: public memory

Written 27 December 2026, four days before the public release. This is the plan, the state of it, and how each part can fail.

## Why

Hum v4 answers questions. Any good reference site does that. What nobody does for data centres and AI is **remember**: which figure an office keeps to itself, what a page said before it was reworded, what a company promised for a date that has now passed. And most people don't visit reference sites. They ask an assistant.

So Hum becomes five machines that keep working after the page is closed.

| Machine | Question it answers | Where | What makes it hard to fake |
|---|---|---|---|
| **Ask** | Who has the number nobody publishes? | `/missing`, `npm run dig` | A card needs an office, a law and a quote; answers count only from the office's own page or a public request site |
| **Weigh** | What can be measured without asking anybody? | `/night`, `npm run night` | The grids' own hourly figures; a recipe and a pass mark written down first; tested where the truth is metered; the failure is on the page |
| **Witness** | Did the source change its words? | `/witness`, `data/witness/` | Merkle root per check (RFC 6962), each check chained to the last, id signed by an outside clock (RFC 3161), checked in the reader's browser |
| **Promises** | Did it happen by the date they gave? | `/promises`, `/promises.ics` | No entry without the exact words and a date; no outcome without a second quote |
| **Mouth** | Can an assistant answer from sources? | `/mcp`, `/for-ai`, `llms.txt` | It can only say what is on the site: one file, built with the pages |

## How they feed each other

```
 every Monday: check-quotes ──► Witness: a new checkpoint, and what changed
        │                              │ a reworded source
        │                              ▼
        ├──► answers not looked at in 30 days, promises due in 14 ──► one GitHub issue ──► an answer, an outcome, a correction
 every Tuesday: dig (disclosure logs) ──► Ask: a figure came out ──► a new answer
 every build: answers.source.json ──► pages + machine.json ──► Mouth ──► assistants, with the link back
```

## Tasks

| # | Task | State |
|---|---|---|
| 1 | Missing numbers, letters, weekly dig | Live |
| 2 | Dates on which each answer was checked for news; weekly list of overdue ones | Built |
| 3 | Merkle tree, chained checkpoints, outside time stamps, audit command | Built; first check covers 1,199 quotes |
| 4 | `/witness` with "Try to cheat" | Built |
| 5 | Assistant server, current protocol and the three before it, eight tools | Built; tried with Claude Code's own client |
| 6 | `/for-ai`, `llms.txt`, one JSON file an answer | Built |
| 7 | Promises: rules, page, calendar, weekly list | Built |
| 8 | Promises: 44 entries, each quote read on its page | Built |
| 8b | The night floor: 65 zones, the Irish test, a monthly run | Live |
| 8c | Night floor for Britain and Ireland; a second method, sealed before it was run | Live. The method failed: 60% too high |
| 8d | Forecasts, marked: 17 old forecasts next to what came | Live |
| 8e | Night floor for 14 more European countries; the sealed method's second test, on the Netherlands | Built. The method failed there too |
| 9 | Front page, search, sitemap, link pictures | Built |
| 10 | Rate limit on `/mcp` in Cloudflare | **Owner** |
| 11 | First records request sent in a real person's name | **Owner** |

## How each one fails, and what stops it

**Weigh**
- *People read the floor as data centres.* The method failed its own test, and the page, the assistant tool and a unit test all say it isn't that.
- *A quiet night that wasn't ordinary.* Blackouts and lockdowns: zones are compared from 2022. Broken readings are left out.
- *The agency changes its files.* The script stops when the columns or the number of zones look wrong, and the page keeps the last good result.
- *The question is closed.* A second method, sealed by an outside clock before it was run, failed by more. Other demand is getting flatter too, so a grid's total can't tell it from data centres. Meters have to be read and published: that is what `/missing` is for.
- *What meters can settle is forecasts.* `/forecasts` marks the old ones; `/promises` holds the ones still to come.

**Witness**
- *Hum rewrites the past.* The chain breaks, and the signed ids don't match. Tests forge it every way we could think of. A review found that rebuilding the whole log with Hum's own tools passed the first audit; now the audit also fails when no outside signature falls within 14 days of a check, and the authority's certificate is pinned.
- *Hum lies on the day.* Nothing in the design stops that, and the page says so. The source's page is one click away.
- *Old checks can't be recomputed from the newest files alone.* The full lines of an old check are in the repository's history; `witness:check` proves the chain and the newest check.
- *The outside clock is down.* The check is written without a stamp, and the next run asks again. The stamp then carries the later time, and the page shows it.
- *A site blocks the script.* Written down as "couldn't be read". Never got round.

**Mouth**
- *An assistant twists the words.* It can't be prevented. Every result carries the verdict, the date, the source and the link, and the instructions forbid swapping "typical" and "average".
- *Text inside a quote tries to steer the assistant.* Quotes are checked by hand before they go in, and the instructions say quotes are evidence, not instructions.
- *Somebody floods it.* 64 KB a request, no work beyond one search, nothing stored. A rate limit has to be set in Cloudflare.
- *The protocol changes again.* Old and new versions are answered side by side; an unknown one gets the list of those Hum speaks.

**Promises**
- *Hum looks like a scold.* A kept promise counts as much. No percentages, and the page says why. "Missed" needs a source that says so.
- *A date passes and nobody updates it.* The page is built every day, so the entry moves to "The day has come" by itself, and the weekly issue lists it.

**Ask**
- *An office gets the same request many times.* A card that is waiting offers no letter.
- *Hum speaks for a person.* It never sends anything.

## What is still unproven

- Nobody outside has used any of this. Every test so far is Hum's own.
- ChatGPT and Claude on the web have not been connected: that needs the live address and an account.
- The German, Spanish and Dutch request letters have not been read by a native speaker.
- The Witness has one check. Its value grows only with time. That first check was rewritten twice on the day it was made, before it was published, as the design got stronger; the public history of the code shows it.
