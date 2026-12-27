# Lot numbers for numbers

27 December 2026. **Problem:** a number travels, its correction doesn't. In its first ten weeks Hum changed the headline numbers of its own answers 48 times. Nobody who had quoted one was told.

**Locked out:** publishing more, a fact-checking bot or extension, a corrections page or newsletter. The first adds copies of the truth and leaves the wrong ones. The second helps people who already check. Nobody who copied a number comes back for the third.

**Idea, from medicine:** every packet has a lot number, so any packet can be checked and recalled, however far it has gone. A number gets a six-character code. It survives print, screenshots, slides and AI answers, and says for ever after whether the number holds, changed, or was wrong.

## Workstreams

```
 1 code ──► 2 ledger ──► 3 history ──► 4 pages + badge ──► 7 the copies people send
                │                          │                     (links, cards, cites, assistants)
                ├──► 5 checks that stop a release ◄──────────────┤
                └──► 6 scanner (a whole text at once) ──► 8 audit: the worst flaw, and its fix
```

| # | What | Why it beats the usual way | Done when |
|---|---|---|---|
| 1 | A code of 5 characters and a check character over GF(32) | A short web address goes to the wrong page after a slip. Here one wrong character, or two swapped, can never be another valid code | Every single error and every swap is tested, not a sample |
| 2 | A ledger worked out from the answers: a new lot when a verdict or a headline number changes, none when only words do | Nobody decides, tags or versions anything, so nobody can forget | The same input always gives the same ledger |
| 3 | The ledger starts with every version since launch, rebuilt from the code's history | A new system usually starts empty, and has nothing to recall for years | 100+ real lots on the first day |
| 4 | One page and one small picture for each lot, still pages with no database | The picture sits on other people's sites and changes there when the number does | A changed number shows on a page Hum doesn't control |
| 5 | A release stops if a number has no lot, or if a code that is live would disappear | A dead code is worse than none | Tested against the live site's own ledger |
| 6 | Paste a text: every code in it is checked at once | One look-up a number is work nobody does | It also says when the number beside a code isn't the code's number |
| 7 | Codes go out by themselves: links, cards, citations, assistants' answers | If people had to add it, they wouldn't | A link sent today tells its reader when the number has changed since |
| 8 | Attack the design, name the worst flaw, rebuild | | Written below |

## The audit (workstream 8)

**Worst flaw: a real code beside a false number lends it Hum's name.** Anybody can write "40% (Hum 5AM-07D)". A code that only said "still holds" would make the lie stronger. What was rebuilt because of it:

- The page and the picture for a code never say "holds" alone: they start with the number the code stands for.
- The page asks: did you see this code next to a different number? Then it isn't Hum's.
- The scanner reads the sentence around a code and warns when its number isn't the code's.
- Assistants are told never to make a code up or move it to another number, and `check_codes` reports a mismatch.

**Second: crying wolf.** At first, 43 lots counted as changed. In 19 of them Hum had only added something. Those hold now.

**What it can't fix:** a number copied without its code. And it isn't something people use every day; it works in the background. `/where` is the daily tool.
