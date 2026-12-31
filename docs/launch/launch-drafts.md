# Hum: launch drafts

Drafts for Kumar to post in their own name. Nothing here has been posted. What to check on the day, and answers to likely comments: [launch-day.md](launch-day.md). Refreshed 2026-12-13 for the new front door (globe, live counter, stamped claims, comparisons in your own country), and again the same day for the six local answers (Loudoun County, Phoenix, Querétaro, and bills in Ireland, Great Britain and Georgia). Refreshed 2026-12-20 for the calculator (Your year of AI), the weekly source check page and the question box, and 2026-12-21 for What's new, the lesson for teachers, the open data page, the corrections list, the converter, the quiz, the glossary and the page for journalists. Refreshed 2026-12-26: OpenAI published new per-question figures on 9 December, and the bottle-of-water answer changed from "No" to "Partly", so every draft that used either was rewritten. Refreshed 2026-12-25 for Three guesses and Read it with Hum, which now lead. Every figure below is taken from a live answer or the calculator on humearth.org; if you change a number, check it against that page first.

**When: open on 31 December, post in January**

- The site can go official on 31 December. The posts below should wait: New Year's Eve and the first days of January are among the quietest of the year on Hacker News and Reddit, and a post gets one real chance. I suggest Hacker News on Tuesday 5 or Wednesday 6 January 2027, in the morning US Eastern time, and one community a few days apart after that.
- On 31 December itself, tell people you know: friends, former colleagues, your own social accounts. Draft 0 is for that. Their mistakes and questions are the last test before strangers arrive.

**Before posting anywhere**

- Post one place at a time, a few days apart, and stay online for two or three hours afterwards to answer comments. A post with no replies from its author dies quickly.
- Read each community's rules on the day you post. Rules on self-promotion change, and I have not checked them.
- Lead with **Three guesses** (https://humearth.org/guess): it asks for something instead of telling, and the result is about the person who shares it. It is new and hasn't been through a round with real visitors, so watch what people say about it. For reporters, lead with **Read it with Hum** (https://humearth.org/read).
- If you lead with an answer, lead with one, not the whole site. In every earlier test round, the bottle-of-water answer was the one people said they would share. For general communities, the front page itself now works as the hook: in the last simulated round, all 20 visitors understood it in ten seconds, and the live counter was what they mentioned most.
- The calculator is a second possible lead for communities about AI tools (draft 2d). It hasn't been through a test round with visitors, so I can't say how it compares with the bottle-of-water answer.
- The question box saves questions only once its storage is set up in Cloudflare. Until then it offers GitHub instead. Lines that mention it are marked **[once the question box is on]**; leave them out before that.
- The lesson plan for teachers hasn't been tried in a classroom, and its page says so. Don't describe it as tested.
- The source check page has results since the weekly run of 28 December: 1,114 quotes found, 0 changed, 0 missing, 51 saved copies, and 160 on pages the script couldn’t read. Say “every page that lets it in”, never “every quote”.
- **Show me where** (https://humearth.org/where) and the number codes (https://humearth.org/code) are on the site only once the release of 31 December is out: open both before you link to them. Nobody outside has used either yet.
- The About page says since 26 December that Hum is built with heavy use of an AI coding assistant, Claude, which also read most of the quotes. The Hacker News comment says it too: keep that line in, because the public code history shows it anyway.

---

## 0. For people you know (31 December)

> How much electricity does one ChatGPT question use? Drag the circle and guess: https://humearth.org/guess
>
> It takes a minute. I've been building this for months: it checks what people say about AI's electricity and water, and shows where every number comes from. Tell me how far off you were, and tell me if anything looks wrong.

---

## 1. Hacker News (Show HN)

Post at news.ycombinator.com/submit. Weekday mornings US Eastern time tend to get the most readers.

**Title**

> Show HN: Guess how much electricity one ChatGPT question uses

A plainer second choice: "Show HN: Hum – Sourced answers to claims about AI's electricity and water use", with the front page as the URL.

**URL**

> https://humearth.org/guess

**First comment (post it yourself, right after submitting)**

> Hi HN. I kept seeing the same claims about AI and the environment ("a bottle of water per email", "10x a Google search") repeated with no source, so I built a site that checks each one and shows where every number comes from.
>
> The link is three guesses: drag a circle until it looks as big as one ChatGPT question next to a phone charge, then all the world's data centres next to Sweden, then 2030. The circles are true to area and the sizes come from the data files, with the published range shown.
>
> The other new part is https://humearth.org/read: paste a news story and it puts notes beside it, on claims like ones Hum has checked, on sizes ("1.2 GW is about a million US homes"), and on slips like "megawatts per hour". It's pattern matching, not a language model, and it runs in your browser; the text isn't sent anywhere.
>
> How the answers work:
>
> - Each answer cites quotes that were checked on the source's own page, with a link and the date. A weekly job looks for each quote again and flags any that changed or disappeared. Some sites refuse automated checks, so the results page also lists what it couldn't read: https://humearth.org/sources
> - Any arithmetic is shown, and the build fails if a sum doesn't add up or a number on the page isn't in a quote.
> - A company's own figure is labelled as the company's and never ranked against independent measurements.
> - When nobody has published a number, the answer says so.
>
> Four parts for people who like to take things apart:
>
> - https://humearth.org/night: I tried to weigh data centres from outside, by the electricity a grid still uses on its quietest nights. I fixed the recipe and a pass mark first, then tested it on Ireland, where data centres have their own meters. It failed: 35% too high. A second method, time-stamped before I ran it, failed by 60%. So the page doesn't use either to count data centres. The raw result is still striking: Virginia's quietest nights use 34% more than in 2022. You can hear it.
> - https://humearth.org/forecasts marks old forecasts against what came, from Forbes in 1999 (half the US grid would power the internet economy within ten years) to Ireland's grid operator in 2017 (15% of the country's electricity by 2026; it was 23% in 2025).
> - https://humearth.org/witness is a log of what each quoted page said, week by week: a Merkle root per check, each check chained to the one before, and its id signed by an outside time-stamp service (RFC 3161). Your browser checks the proof itself. Change one letter in the box and watch it fail. It proves what Hum wrote down and when, not that a source is right, and the page says what else it can't show.
> - https://humearth.org/mcp is an MCP server (no sign-up, read-only, nothing stored), so an assistant can look things up here instead of answering from memory: https://humearth.org/for-ai
>
> A few results that surprised me:
>
> - "A bottle of water per ChatGPT email" was one 2024 estimate, for GPT-4. The researcher behind it now says not to use it for today's ChatGPT, and estimates 40 to 75 questions to a bottle. https://humearth.org/q/bottle-of-water
> - OpenAI's December report puts a typical (median) question at 0.33 Wh, about 2% of a phone charge, but its average at 2.9 Wh, about 9 times more, because heavy users give it long jobs. Both are on the page. Even so, all of ChatGPT would come to under 1% of the 485 TWh the world's data centres used in 2025 (IEA), by Hum's sums.
> - Ireland's data centres used about 23% of the country's metered electricity in 2025, up from 5% in 2015, by its statistics office.
>
> If your browser is set to the UK, Ireland, Germany, France, Spain, India, Canada or Brazil, comparisons use a typical home in your country, from that country's own statistics.
>
> There's also a calculator for your own year: set how many questions, pictures and short videos you ask for, and it gives a year's electricity, CO₂ and water, each as a range. About 4 typical questions a day comes to about 480 Wh a year, around 25 phone charges; at OpenAI's average, which long jobs pull up, the same number comes to about 4,220 Wh. One short AI video uses about as much electricity as 270 typical questions. https://humearth.org/your-ai-year
>
> **[once the question box is on]** If you search for something Hum hasn't checked, you can send the question. Hum keeps only the text and the day, for 90 days.
>
> There are 79 answers so far. It's independent and self-funded; no company pays for it. Code, data and every quote are open: https://github.com/kumarganduri/humearth. The answers and all the quotes are also there as CSV files (https://humearth.org/open-data), and mistakes Hum has fixed are listed at https://humearth.org/corrections.
>
> I built it with heavy use of an AI coding assistant, Claude, which also read most of the quotes. That's part of why every quote links to its page, every sum is shown, and the build fails if they don't agree. Mistakes are listed at https://humearth.org/corrections.
>
> I'd most like to hear where an answer is wrong or a source is weak. There's a "report an error" link on the About page.

---

## 2. Reddit

Pick the subreddit that matches the answer you lead with. Check each one's rules on self-promotion and link posts first; some want a text post with the link in the body, some allow links only on certain days.

### 2a. For a community about ChatGPT or AI tools

**Title**

> I checked the "ChatGPT uses a bottle of water per email" claim against its source

**Body**

> The claim has a real source: a 2024 estimate by the Washington Post and UC Riverside, 519 ml for a 100-word email, for GPT-4. But the Riverside researcher behind it now says it "should not be used to describe general AI/ChatGPT or today's optimized systems". From the figures OpenAI published in December 2026, the same researcher estimates roughly 7 to 12 ml for an average question, power plants included. That's 40 to 75 questions to a bottle.
>
> OpenAI's own median is far lower still (under a millilitre), but those are a company's own measurements, and nobody outside has checked the data.
>
> I wrote this up with the quotes and links here: https://humearth.org/q/bottle-of-water
>
> It's part of a small site I made that does the same for other claims (10x a Google search, should you stop using it, please and thank you), and has a calculator for a year of your own use: https://humearth.org/your-ai-year. I made it myself and no company funds it. Happy to be corrected if I've read a source wrong.

### 2b. For a community about energy or climate

**Title**

> How much electricity do data centres use? I collected the published figures by country, with sources

**Body**

> I've been collecting what official sources actually publish, because the numbers quoted in news stories vary a lot.
>
> - World: about 1.5% of electricity in 2024 (IEA).
> - United States: about 4.7% in 2024 (Berkeley Lab).
> - Ireland: about 23% of metered electricity in 2025 (Central Statistics Office).
> - Great Britain: about 2% in 2024, by the government's first official count.
> - Virginia: about 31% in 2025, by the state’s own energy plan.
>
> Several countries publish nothing official, and where that's the case the page says so and labels whatever estimate exists.
>
> Each figure links to the page it came from: https://humearth.org/topics
>
> I made the site myself and it's self-funded. If you know a better primary source for your country, I'd like to add it.

### 2c. For a general "interesting websites" community

**Title**

> Drag a circle to guess how much electricity one ChatGPT question uses

**Body**

> Three guesses, about a minute: https://humearth.org/guess. You lock yours in, then see the real one drawn to the same scale.
>
> The rest of the site checks what people say about AI's electricity and water. It opens on a globe with a counter of the electricity the world's data centres have used since you arrived. Tap a claim you've heard and it stamps a verdict, with the source underneath. For example: one typical ChatGPT question uses about as much electricity as 2% of a phone charge, by OpenAI's own figure.
>
> https://humearth.org
>
> There's also a calculator that adds up a year of your own AI use: https://humearth.org/your-ai-year
>
> I made it; no ads and no sign-up.

### 2d. For a community about ChatGPT or AI tools, leading with the calculator

Use this or 2a in one community, not both.

**Title**

> What a year of ChatGPT adds up to in electricity, CO₂ and water: a calculator with sources

**Body**

> I made a calculator that adds up a year of AI use from the published figures.
>
> For about 4 typical questions a day (OpenAI's usage paper gives about 26 a week for each user), a year comes to:
>
> - Electricity: about 480 Wh, around 25 phone charges.
> - CO₂: about 220 g.
> - Water: about 1.22 litres, counting the water power plants use.
>
> That's for typical questions. OpenAI's average question uses about 9 times more, because heavy users give it long, hard jobs, so the range runs up to about 4,220 Wh. Video changes the picture most: one short AI video uses about as much electricity as 270 typical questions.
>
> Set your own numbers here: https://humearth.org/your-ai-year
>
> It leaves out training the models, making the chips and building the data centres, and says so on the page. Your answers stay on the page unless you share the link. I made it myself and no company funds it.

---

## 3. Note to reporters and teachers

Short, personal, one answer. Send it individually, not as a mass mail. Change the first line to say why you're writing to that person.

**Subject**

> A sourced fact-check of the "bottle of water per ChatGPT email" claim

**Body**

> Hello [name],
>
> [One line on why them: "I read your piece on data centres in ..." or "I saw you teach ..."]
>
> I've built a small independent site that checks common claims about AI's electricity and water use against their sources. The one I think is most useful to you:
>
> "ChatGPT uses a bottle of water for every email." That was a 2024 estimate, for GPT-4. The researcher behind it now says not to use it for today's ChatGPT, and estimates 40 to 75 questions to a bottle. The page has the quotes and links: https://humearth.org/q/bottle-of-water
>
> Every number on the site links to the page it came from, and a weekly script looks for each quote again on every page that lets it in, with the results public at https://humearth.org/sources. It's self-funded, and no company is involved. You're welcome to use anything on it, and I'd be grateful to hear if you spot an error.
>
> **[for teachers]** There's a one-lesson plan on checking a claim against its source, free to print: https://humearth.org/for-teachers. It uses a calculator where a class can add up a year of their own AI use, with every figure shown as a range: https://humearth.org/your-ai-year
>
> **[for newsletter writers and reporters]** New answers are listed at https://humearth.org/new, which also has a feed. The quotes behind every answer can be downloaded as a spreadsheet: https://humearth.org/open-data
>
> **[for reporters]** Paste a draft or a press release into https://humearth.org/read, or add the button at https://humearth.org/anywhere and open any story with one click. It puts notes beside it: claims already checked, sizes in everyday terms, and unit slips. The text stays in your browser; nothing is sent. The figures people ask for, each with its source, and how to quote Hum: https://humearth.org/press. To turn a headline's MW, GW or TWh into homes and a share of the world's data centres: https://humearth.org/convert (1 GW at full power all year is 8.76 TWh, about 830,000 US homes; real sites run below full power, and the page says so).
>
> **[for local reporters and residents]** Type a planned data centre's size into https://humearth.org/planned and get one sheet: homes, what is known about bills, water, noise and jobs, and eight questions for the meeting. https://humearth.org/letter turns the same questions into a polite letter to a council, an electricity company or an AI company. Hum takes no side, and nothing you type is sent to it. For more than thirty countries, states and cities, everything Hum knows is on one page: https://humearth.org/place.
>
> **[for people who code with AI agents]** Agents are where one person's use adds up. https://humearth.org/lighter has habits that use less, each with its source, and text to paste into AGENTS.md or CLAUDE.md. Nobody has measured what they save in the big apps, and the page says so.
>
> **[for sceptics]** Every claim Hum has checked, sorted by verdict: https://humearth.org/claims. Every sum Hum does, with arithmetic you can type into a calculator: https://humearth.org/sums.
>
> Kumar Ganduri
> https://humearth.org/about

**Who to send it to (you choose the names)**

- Reporters who have recently written about data centres, AI energy use or local data-centre planning fights.
- Science and computing teachers, and people who run media-literacy or fact-checking classes.
- Newsletter writers who cover energy or AI.

---

## After each post

- Tell me which post went up and when. I'll read the Cloudflare Web Analytics numbers with you a few days later: visits, which pages people landed on, and where they came from.
- Send me any correction someone raises. A fixed error, acknowledged in the open, is the best thing that can happen in a launch thread.
- **[once the question box is on]** I'll also list the questions visitors sent, so we can see what people looked for and didn't find.

---

## 4. For people near a data centre (local groups, planning meetings)

Only where a data centre is being proposed or built. Check the group's rules first. If the place has its own answer (list below), lead with that one and put the general page second.

**Title**

> Questions about the data centre planned here, with sources

**Body**

> If you're trying to work out what a data centre would mean locally, I've collected what's actually published on noise, water, electricity bills, new power plants, jobs and waste heat, with every figure linked to where it comes from and a note where nobody has published anything: https://humearth.org/near-a-data-centre
>
> I made this independently; no company funds it. If there's a question about our area it doesn't answer, tell me and I'll look for a source.

**Places with their own answer**

Swap in the matching line as the first paragraph of the body. Each line is taken from the live answer.

- **Loudoun County, Virginia.** Title: "What data centres mean for Loudoun, with the county's own figures"
  > Data centres paid about 39% of Loudoun County's budget in fiscal year 2026, and the county has generally cut the home tax rate each year for ten years. The page also covers the noise limit at a home's property line (55 dBA), the power lines, the 95 existing and proposed substations, and drinking water, with what nobody publishes yet: https://humearth.org/q/loudoun
- **Phoenix area, Arizona.**
  > Are data centres using up the Phoenix area's water? Not on the evidence published so far: farming there uses hundreds of times more. The bigger water cost is at the power plants that make their electricity, and electricity is the tighter limit: https://humearth.org/q/phoenix-water
- **Querétaro, Mexico.** The page is in English; say so if the group writes in Spanish.
  > Nobody publishes how much water Querétaro's data centres use; the state says it will start in 2027. The page sets out what does exist (one Microsoft permit, the industry's own figure, the aquifers' official deficits) and the strain on the power grid: https://humearth.org/q/queretaro
- **Electricity bills, by place.** For a group arguing about bills, link the place's own answer:
  - Ireland: probably a little, but no official body has put a figure on it. https://humearth.org/q/ireland-bills
  - Great Britain: nobody official knows yet; estimates run from £35 a year less to £317 a year more. https://humearth.org/q/uk-bills
  - Georgia, US: not so far on the official record; base rates are frozen until the end of 2028. https://humearth.org/q/georgia-bills
  - Eastern US (PJM: Ohio, Virginia, Maryland, Pennsylvania, New Jersey and others): estimates land around $9 to $11 a month. https://humearth.org/q/bill-dollars
