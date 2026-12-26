# Launch day: one page

For Kumar. Written 26 December 2026. The posts themselves are in [launch-drafts.md](launch-drafts.md).

## Before 31 December

Only you can do these. The first two matter most.

- [ ] **IEA forecast.** Open https://www.iea.org/reports/world-energy-outlook-2026/executive-summary in Claude's browser pane, pass the check, and tell Claude. Hum still shows the April forecast on The Earth.
- [ ] **Virginia grid card.** Cloudflare → Workers & Pages → humearth → Settings → Variables: is `EIA_API_KEY` there and still valid? If you can't get it working, the page says so by itself and nothing else breaks.
- [ ] **Your own phone.** Play https://humearth.org/guess to the end and share it to yourself. Then hand the phone to someone who has never seen Hum, and say nothing.
- [ ] **VoiceOver, two minutes.** iPhone Settings → Accessibility → VoiceOver, then the front page and Three guesses. Nobody has tried the site with a real screen reader.
- [ ] **GitHub's one-line description** still needs changing if you haven't run this:

```bash
gh repo edit kumarganduri/humearth --description "What people say about AI's electricity, water and CO2, checked, with every source shown." --homepage https://humearth.org
```

- [ ] **Question box (optional).** It saves questions only once a KV namespace is bound as `ASKED`, with a rate limit on `/api/ask`. Without it, visitors are pointed to GitHub.

## On 31 December

1. Open the front page, /guess, /read and /q/one-question on your phone, on mobile data. Do they load?
2. Look at https://github.com/kumarganduri/humearth/actions: is the newest run on main green?
3. Send draft 0 to people you know. Ask for one thing: "tell me if anything looks wrong".
4. Make no big changes on the day. Fix wrong facts and broken things only.

## On the day you post (5 or 6 January)

- Post, add the first comment straight away, and stay for two or three hours.
- Thank people who find mistakes, fix them the same day, and add them to the corrections list. A visible correction does more for Hum than a perfect page.
- If a comment is right, say "you're right" first.

## If something breaks

| What you see | What to do |
|---|---|
| A new version broke the site | Cloudflare → Workers & Pages → humearth → Deployments → the last good one → Rollback. It takes seconds. |
| A wrong number or verdict | Tell Claude the page and what is wrong. The fix, its correction and the checks take a few minutes, and publishing takes about ten more. |
| The grid card or question box stops | Leave it. Both say so on the page, and the rest of the site doesn't need them. |
| CI is red | The live site stays as it was: nothing is published until every check passes. |

## Honest answers to likely comments

**"Did an AI make this?"**
Yes, with heavy use of one, and the About page says so. Claude helped build it and read most of the quotes. So don't trust me: every quote links to its page, every sum is shown, and mistakes are at https://humearth.org/corrections. Tell me which one is wrong.

**"You're trusting OpenAI's own number."**
Nobody outside can measure it, so the page says whose number it is. It covers just over 27% of the computing they use for answers, and the outside reviewer never saw the data. I show their average (2.9 Wh) beside the typical question (0.33 Wh), because the average is far less flattering.

**"This plays down the harm."**
One question is tiny and all data centres together use about as much electricity as France. Both are on the front page. So are the 650 early deaths a year in the US that researchers estimate from data centres' power supply: https://humearth.org/q/air-pollution

**"This is alarmist: those deaths are a model."**
They are, and the page's label says "modelled, not counted". The study is peer-reviewed, and a second team using another model got 433 for the same year.

**"The bottle of water is real, I read it in the Washington Post."**
You did: 519 ml for a 100-word email, for GPT-4, in 2024. The researcher behind it now says not to use it for today's ChatGPT, and estimates 40 to 75 questions to a bottle. Hum had this wrong until 26 December, and the correction is on the page.

**"Average grid carbon is wrong: new demand is met by gas."**
Often, yes. Hum uses averages because that's what is published for every country, and says the real figure could be higher.

**"Who pays for this?"**
I do. No AI company, energy company or advertiser funds it.
