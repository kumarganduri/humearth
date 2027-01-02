import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkedAmong, EXAMPLE, markedHtml, notesText, PLACES, read, readBody, readData, READ_MAX, READ_MIN, readingHtml, RULES, summary, textFromHash, TRACED, turnedBy, unitOf, WORDS } from './read';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const d = readData(src);
const notes = (t: string) => read(t, d).paragraphs.flatMap((p) => p.notes);
const claims = (t: string) => notes(t).filter((n) => n.kind === 'claim').map((n) => n.slug);
/** Claims too short or too loose to tell from ordinary sentences: left out on purpose. */
const TOO_LOOSE = ['smaller-models', 'what-can-i-do'];

describe('reading a story: claims', () => {
  it('knows every claim as people say it', () => {
    for (const a of src.answers.filter((x) => x.heard && !TOO_LOOSE.includes(x.slug))) expect(claims(a.heard!.replace(/[“”]/g, '')), a.slug).toContain(a.slug);
  });
  it('knows them in a reporter’s words too', () => {
    const said: [string, string][] = [
      ['A single ChatGPT query consumes nearly ten times the electricity of a Google search, analysts say.', 'google-search'],
      ['Researchers found the chatbot effectively “drinks” a 500ml bottle of water for each email.', 'bottle-of-water'],
      ['Residents blame the server farms for soaring power bills, and say AI is to blame.', 'bills'],
      ['Microsoft’s emissions have risen 29% since 2020 as it builds AI data centers.', 'big-tech-emissions'],
      ['The coal plant was due to close, but data center demand has kept it open.', 'coal-kept-open'],
      ['The data center will use up to five million gallons of drinking water a day.', 'drinking-water'],
      ['A real estate agent told the board that homes next to data centers lose 20 percent of their value.', 'home-values'], ['Every question you ask ChatGPT pours out a bottle of water.', 'bottle-of-water'], ['The data center will double electricity bills.', 'bills'],
      ['The grid operator has warned that data centers could leave it short of power by 2027.', 'blackouts'], ['The data center’s diesel generators, 96 of them, would be tested monthly.', 'backup-generators'],
      ['Data centres now consume about 2 per cent of the world’s electricity.', 'world-share'],
      ['AI already uses as much electricity as the Netherlands.', 'ai-total'],
      ['The data centre is vast. It will create thousands of jobs.', 'jobs'], // “data centre” is a sentence earlier
    ];
    for (const [t, slug] of said) expect(claims(t), t).toContain(slug);
  });
  it('remembers what the story is about, paragraphs later', () => {
    const t = 'A company plans a 300 MW data center outside Millbrook.\n\nOpponents fear their electricity bills will rise. The site would use 1.2 million gallons of drinking water a day.\n\nThe developer says it will run on 100% renewable energy and bring 150 permanent jobs.\n\nThe basketball team won on Friday. Volunteers baked cookies.';
    const r = read(t, d);
    expect(r.paragraphs.map((p) => p.notes.filter((n) => n.kind === 'claim').map((n) => n.slug))).toEqual([[], ['bills', 'drinking-water'], ['renewable-claims', 'jobs'], []]);
  });
  it('says nothing about sentences it has no business with', () => {
    for (const t of [
      'The council approved its budget on Tuesday. Jobs in retail fell by 200, and the mayor thanked staff.',
      'OpenAI released a new model that makes images faster and answers questions in more languages.',
      'Microsoft said revenue rose 12% to a record, helped by its cloud business.',
      'A power outage closed the school for a day after a storm brought down a line.',
      'Please send your photos of the garden, and thank you to everyone who came.',
      'Congress passed the Infrastructure and Jobs Act as data centers spread.',
      'The museum uses AI to sort its pictures.', 'Preheat the oven to 200C and bake for 30 minutes.',
    ]) expect(notes(t), t).toEqual([]);
  });
  it('gives each claim one note in the whole story, and a sentence two at most', () => {
    const twice = 'Data centres push up electricity bills.\nAnd again: data centres push up electricity bills.';
    expect(claims(twice)).toEqual(['bills']);
    expect(claims(EXAMPLE).length).toBe(new Set(claims(EXAMPLE)).size);
  });
  it('every rule, place and word points at something Hum has', () => {
    for (const [slug] of [...RULES, ...PLACES]) expect(src.answers.some((a) => a.slug === slug), slug).toBe(true);
    for (const [id] of WORDS) expect(src.glossary!.some((g) => g.id === id), id).toBe(true);
  });
});

describe('reading a story: what visitors pasted', () => {
  const inStory = (t: string) => claims(`A company wants to build an AI data centre outside Millbrook.\n${t}`);
  it('a bottle of water for one use of AI, in either order', () => {
    for (const t of [
      'Every ChatGPT question drinks half a litre of water.', 'Half a litre of water for every ChatGPT question.', 'Each AI prompt uses 500 ml of water.', 'ChatGPT uses 16 oz of water per query.',
      'A bottle of water is what one ChatGPT message costs.', 'An AI answer consumes a bottle of water.', 'Every email written by AI guzzles a 500-millilitre bottle of water.', 'ChatGPT drinks bottles of water.',
    ]) expect(claims(t), t).toEqual(['bottle-of-water']);
  });
  it('homes, bills and no water, in a story about a data centre', () => {
    const said: [string, string][] = [
      ['It would use as much electricity as 250,000 homes.', 'big-data-centre'], ['It would use as much power as about a quarter of a million homes.', 'big-data-centre'], ['The campus will draw enough power for 100,000 homes.', 'big-data-centre'], ['Its power demand is equivalent to 90,000 homes.', 'big-data-centre'],
      ['“Our bills will go up to pay for it,” said one resident.', 'bills'], ['“They will raise our bills to pay for it.”', 'bills'], ['Residents say their monthly bills have doubled.', 'bills'],
      ['The developer says the site uses no water.', 'drinking-water'], ['The cooling system uses almost no water.', 'drinking-water'], ['The data centre will not use any water, the firm said.', 'drinking-water'],
    ];
    for (const [t, slug] of said) { expect(inStory(t), t).toEqual([slug]); expect(claims(t.replace(/data centre/, 'mill')), `on its own: ${t}`).toEqual([]); }
  });
  it('two notes on one sentence when they are about different things', () => {
    const share = 'Data centres already use 3% of the world’s electricity';
    expect(claims(`${share}.`)).toEqual(['world-share']);
    expect(claims(`${share}, and they are pushing up electricity bills.`)).toEqual(['world-share', 'bills']);
    expect(claims(`${share}, bring few jobs and cause blackouts.`)).toEqual(['world-share', 'blackouts']); // two at most
    expect(claims('AI already uses 3% of the world’s electricity, and each ChatGPT question drinks half a litre of water. The data centre is new.')).toEqual(['bottle-of-water', 'world-share']);
    expect(claims('One ChatGPT question uses 10 times the energy of a Google search.')).toEqual(['google-search']); // one thing, one note
    expect(claims(`Data centres push up electricity bills.\nData centres push up electricity bills, cause blackouts and bring jobs.`)).toEqual(['bills', 'blackouts', 'jobs']); // a claim noted before takes no place
  });
  it('says nothing about ordinary sentences, even in a story about an AI data centre', () => {
    for (const t of [
      'Volunteers handed out bottles of water at the meeting.', 'He drinks a bottle of water before every question-and-answer session.', 'Guests can email us to order a bottle of water.', 'She answered every question with a glass of water in her hand.',
      'One study put it at one bottle of water for every 20 to 50 questions.', // what the study said
      'The chatbot shows a photo of a water bottle in every answer.', 'A pint of water costs $2, and one question remained.',
      'The storm cut power to 250,000 homes.', 'The town has enough power for 5,000 homes to be built by 2030.', 'The wind farm will generate enough electricity for 40,000 homes.', 'The firm paid as much as $2 million for 30 homes near the power line.', 'The insulation scheme saved as much energy as 10,000 homes use.',
      '“Our bills will go up,” said a hospital manager, speaking of medical costs.', 'Senators said their bills would raise taxes.', 'Our water bills went up last year.', 'Their bills are paid on time.', 'They raised $5,000 to pay their monthly bills.', 'We paid our bills and watched the sun rise.', 'The company says our bills will not go up.',
      'The recipe uses no water and no butter.', 'The car wash next door says it uses no water in winter.', 'The site uses no water heater.', 'The county does not use water from the river at the site.',
      'Her pay went up 3% last year, more than the world average.', 'China generates 30% of the world’s electricity.', 'Global electricity demand rose 3% last year.', 'The AI firm has 40% of the global market for power chips.', 'About 5% of its customers worldwide use AI to manage energy bills.', 'Air conditioning uses about 10% of the world’s electricity.',
    ]) expect(inStory(t), t).toEqual([]);
  });
  it('reads 40,000 letters of short sentences, or of digits, in well under 200 ms', () => {
    for (const [what, t] of Object.entries({
      'the same sentence': 'Data centres use power now. '.repeat(1500), 'short sentences': `An AI data centre. ${Array.from({ length: 2500 }, (_, i) => `It is ${i} today.`).join(' ')}`,
      lines: 'AI uses power.\n'.repeat(3000), digits: `AI ${'1'.repeat(READ_MAX)}`, commas: `AI ${'1,'.repeat(READ_MAX / 2)}`,
    })) {
      const ms = Math.min(...[0, 1, 2].map(() => { const t0 = performance.now(); read(t, d); return performance.now() - t0; }));
      expect(ms, what).toBeLessThan(200);
    }
  });
  it('never reads a size out of the end of a longer number', () => {
    expect(notes(`It draws ${'1'.repeat(40)} MW.`)).toEqual([]);
    expect(notes('It draws 1,200 MW.')[0]!.quote).toBe('1,200 MW');
    expect(notes('Sizes (300 MW/500 MW) vary.').map((n) => n.quote)).toEqual(['300 MW', '500 MW']);
  });
});

describe('reading a story: sizes and slips', () => {
  it('reads units however they are written', () => {
    const u: Record<string, string> = { MW: 'MW', megawatts: 'MW', Gigawatt: 'GW', 'gigawatt-hours': 'GWh', 'kilowatt hours': 'kWh', kWh: 'kWh', 'watt-hours': 'Wh', 'terawatt-hour': 'TWh' };
    for (const [w, unit] of Object.entries(u)) expect(unitOf(w), w).toBe(unit);
    for (const w of ['mw', 'miles', 'terawatt', 'watts']) expect(unitOf(w), w).toBeNull();
  });
  it('puts a size in homes or phone charges, with the converter’s own sums', () => {
    expect(notes('The site would draw 1 GW.')[0]!.text).toBe('At that rate all year, about 830,000 US homes for a year, or 1.8% of what all the world’s data centres use in a year. A real site runs below its full size.');
    expect(notes('It used 190 Wh of power.')[0]!.text).toBe('About 10 phone charges.');
    expect(notes('Demand fell to 96,205 MW.')[0]!.text).not.toContain('real site'); // a whole grid, not one site
    expect(notes('They bought 3 million kWh.')[0]!.quote).toBe('3 million kWh');
  });
  it('catches a rate given a second time, and leaves honest rates alone', () => {
    for (const t of ['It draws 50 megawatts per hour.', 'It draws 50 MW/h at peak.', 'It uses 50 MW an hour.']) { const n = notes(t); expect(n.map((x) => x.kind), t).toEqual(['slip']); expect(n[0]!.text).toContain('MWh'); }
    for (const t of ['It draws 50 MW.', 'It uses 50 MWh per hour.', 'The state adds 50 MW a year of solar.']) expect(notes(t).map((x) => x.kind), t).not.toContain('slip');
  });
});

describe('reading a story: on the page', () => {
  it('keeps every letter of the story, and escapes it', () => {
    const plain = (h: string) => h.replace(/<a class="rd-n"[^>]*>\d+<\/a>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const nasty = 'A 1.2 GW data centre <img src=x onerror=alert(1)> will create jobs & "push up" electricity bills with 50 megawatts per hour.';
    for (const t of [EXAMPLE, nasty]) for (const p of read(t, d).paragraphs) { const h = markedHtml(p.text, p.notes); expect(plain(h)).toBe(p.text); expect(h).not.toContain('<img'); expect((h.match(/<(span|mark)/g) ?? []).length).toBe((h.match(/<\/(span|mark)>/g) ?? []).length); }
  });
  it('numbers the notes in reading order, and says what it is and isn’t', () => {
    const r = read(EXAMPLE, d), html = readingHtml(r, d);
    expect(r.paragraphs.flatMap((p) => p.notes).map((n) => n.n)).toEqual(Array.from({ length: 10 }, (_, i) => i + 1));
    expect(summary(r)).toBe('10 notes: 5 claims Hum has looked into, 1 unit that looks wrong, 1 size and 3 words.');
    expect(html).toContain('Hum has checked a claim like this');
    expect(html).toContain('it doesn’t judge the article');
    expect(html).not.toMatch(/this (article|sentence|claim) is (wrong|false)/i);
    expect(html).not.toMatch(/\sstyle=|undefined/);
    expect(notesText(r, d)).toContain('https://humearth.org/q/bottle-of-water');
  });
  it('has something honest to say when it has nothing', () => {
    expect(summary(read('AI is changing how museums sort pictures.', d))).toBe('Hum has no notes on this one.');
    expect(summary(read('Bake the bread for thirty minutes.', d))).toBe('This doesn’t seem to be about AI or data centres.');
  });
  it('reads a very long paste quickly, and stops at its limit', () => {
    const t0 = performance.now(), r = read(`${EXAMPLE}\n`.repeat(200), d);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(r.paragraphs.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(READ_MAX);
  });
  it('promises privacy, and the page has no form or address to leak through', () => {
    const html = readBody(src);
    expect(html).toContain('The text stays in your browser.');
    expect(html).not.toMatch(/<form|action=/);
    // The one address change allowed is the one that takes a story out of it.
    const out = "history.replaceState(null, '', location.pathname + location.search);", source = readFileSync('src/read.ts', 'utf8');
    expect(source.split(out)).toHaveLength(2);
    // The browser's history may keep where a story came from and how far down the page was, never its words: these lines only.
    const kept = ["history.replaceState({ from, y } satisfies Came, '');", "history.replaceState(null, ''); box.value = '';", 'const came = history.state as Partial<Came> | null;'];
    for (const line of kept) expect(source.split(line), line).toHaveLength(2);
    expect(source).toContain('interface Came { from: keyof typeof FROM; y: number }');
    const code = [out, ...kept].reduce((c, line) => c.replace(line, ''), source);
    expect(code).not.toMatch(/fetch\(|sendBeacon|localStorage|sessionStorage|XMLHttpRequest|history\.|location\.(hash|href|search)\s*=/);
  });
});

describe('a story from the Hum button', () => {
  const sent = (s: string) => textFromHash(`#t=${encodeURIComponent(s)}`)!.text;
  it('comes out as it went in', () => {
    for (const s of ['One & two = 3, 40% of “it” #1?\n\nCO₂ is here.', 'Überall Größe, 数据中心, 🌍 + 1', '']) expect(sent(s)).toBe(s);
    expect(textFromHash('#t=abc')).toEqual({ text: 'abc', cut: false });
    expect(textFromHash('#t=abc&cut')).toEqual({ text: 'abc', cut: true });
  });
  it('ignores every other address', () => {
    for (const h of ['', '#', '#n3', '#q=water', '#x&t=abc', '#main']) expect(textFromHash(h), h).toBeNull();
  });
  it('survives broken codes', () => {
    expect(textFromHash('#t=100%25%20%E2%80')!.text).toBe('100% \ufffd');
    expect(textFromHash('#t=50%zz%2%')!.text).toBe('50%zz%2%');
    expect(textFromHash('#t=%ff%fe ok')!.text).toContain(' ok');
  });
  it('stops at its limit, however long the address, and says so', () => {
    const t0 = performance.now();
    for (const h of [`#t=${'a'.repeat(5_000_000)}`, `#t=${'%E6%95%B0'.repeat(500_000)}`]) {
      const r = textFromHash(h)!;
      expect(r.text).toHaveLength(READ_MAX);
      expect(r.cut).toBe(true);
    }
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(textFromHash(`#t=${'%E6%95%B0'.repeat(READ_MAX)}`)!.cut).toBe(false);
  });
  it('is shown as text, whatever is in it', () => {
    const evil = '<img src=x onerror=alert(1)> <script>alert(2)</script> The data centre’s “300 MW” "><svg onload=alert(3)> plan means bills go up &lt;b&gt;.';
    const html = readingHtml(read(sent(evil), d), d);
    expect(html).not.toMatch(/<(img|script|svg)/i);
    expect(html).toContain('&lt;script&gt;');
    expect(evil.length).toBeGreaterThan(READ_MIN);
  });
});

describe('air pollution and home values', () => {
  const about = 'A data centre is planned on the edge of town. ';
  const found = (s: string) => read(about + s, d).paragraphs.flatMap((p) => p.notes).filter((n) => n.kind === 'claim').map((n) => n.slug);
  it('knows the claims as people say them', () => {
    for (const s of ['Pollution from data centres is killing people.', 'Critics say the pollution will cause asthma and early deaths.', 'Doctors warned that smog from the site could harm children’s health.']) expect(found(s), s).toContain('air-pollution');
    for (const s of ['Neighbours fear it will lower their property values.', 'House prices nearby could fall, one agent said.', 'It will hurt the value of our homes.']) expect(found(s), s).toContain('home-values');
  });
  it('knows the claims about dirty water, however people say them', () => {
    for (const s of ['Residents say it turned their well water brown.', 'It is contaminating the drinking water, campaigners claim.', 'Families blame it for sediment in their wells.', 'Bacteria got into the city’s recycled water.']) expect(found(s), s).toContain('water-pollution');
    for (const s of ['It will use 2 million litres of drinking water a day.', 'The mayor wore a brown coat.', 'Air pollution is a worry too.']) expect(found(s), s).not.toContain('water-pollution');
  });
  it('stays quiet about other pollution, other deaths and other houses', () => {
    for (const s of ['Noise pollution keeps residents awake and harms their health.', 'Water pollution in the river killed fish last year.', 'Two people died in a crash on the road beside the site.', 'The council will build 200 new homes next door.', 'House hunters have been busy this spring.', 'The company values its neighbours.', 'The mayor lives in a house near the site.']) {
      expect(found(s), s).not.toContain('air-pollution');
      expect(found(s), s).not.toContain('home-values');
    }
  });
});

describe('heavy uses are not “one question”', () => {
  it('no Netflix note for coding agents or AI videos: those can use more than an hour of streaming', () => {
    const slugs = (s: string) => read(s, d).paragraphs.flatMap((p) => p.notes).map((n) => n.slug);
    for (const s of ['One prompt to an AI coding agent uses more electricity than an hour of Netflix.', 'Making one short AI video uses more electricity than an hour of Netflix.']) expect(slugs(s), s).not.toContain('netflix');
    expect(slugs('One ChatGPT question uses more energy than an hour of Netflix.')).toContain('netflix');
  });
});

describe('numbers and hours that could be misread', () => {
  const notes = (s: string) => read(s, d).paragraphs.flatMap((p) => p.notes).filter((n) => n.kind === 'size' || n.kind === 'slip');
  it('reads "1,5 GW" as one and a half, not fifteen', () => {
    expect(notes('The data centre needs 1,5 GW.')[0]!.text).toBe(notes('The data centre needs 1.5 GW.')[0]!.text);
    expect(notes('The data centre needs 1,500 MW.')[0]!.text).toBe(notes('The data centre needs 1.5 GW.')[0]!.text);
  });
  it('gives "1 200 MW" no note rather than one about 200 MW', () => {
    expect(notes('The data centre will draw 1 200 MW at its peak.')).toEqual([]);
    expect(notes('It hopes to add by 2030 200 MW more.')).toHaveLength(1);
  });
  it('doesn’t call "20 MW an hour ago" or "a 500 MW hourly average" a slip', () => {
    for (const s of ['The data centre drew 20 MW an hour ago.', 'The site has a 500 MW hourly average.']) expect(notes(s).map((n) => n.kind), s).toEqual(['size']);
    for (const s of ['It draws 20 MW an hour.', 'It uses 50 MW hourly.', 'It takes 5 kW per hour of electricity.']) expect(notes(s).map((n) => n.kind), s).toEqual(['slip']);
  });
});

describe('burgers and warm neighbourhoods', () => {
  const slugs = (s: string) => read(s, d).paragraphs.flatMap((p) => p.notes).filter((n) => n.kind === 'claim').map((n) => n.slug);
  it('knows both claims as people say them', () => {
    for (const s of ['One burger has a bigger carbon footprint than a year of ChatGPT.', 'Your morning cup of coffee emits more carbon than a month of ChatGPT.']) expect(slugs(s), s).toContain('everyday-things');
    for (const s of ['Data centres create heat islands, residents say.', 'The data centre has made the streets around it hotter, neighbours claim.']) expect(slugs(s), s).toContain('heat-island');
  });
  it('golf: the comparison, not every golf course', () => {
    for (const s of ['Data centers use less water than golf courses, the lobby group says.', 'America’s golf courses use far more water than all its data centres.']) expect(slugs(s), s).toContain('golf-courses');
    for (const s of ['The data centre would be built on a former golf course.', 'Recycled water from the data centre will go to the golf course.']) expect(slugs(s), s).not.toContain('golf-courses');
  });
  it('stays quiet about lunch, global warming and heated homes', () => {
    for (const s of ['He asked ChatGPT for a burger recipe.', 'Staff at the AI firm get free coffee.']) expect(slugs(s), s).not.toContain('everyday-things');
    for (const s of ['The data centre will heat 2,000 homes nearby.', 'Global warming will make data centres harder to cool.']) expect(slugs(s), s).not.toContain('heat-island');
  });
});

// A press release said its campus would use "almost no water", and got the verdict on "Data centres use drinking water".
describe('a sentence that says no', () => {
  const about = 'The new AI data centre is planned outside town. ';
  const SAYS_NO = ['The campus uses almost no water.', 'Residents will not see any increase in their electricity bills because of the data centre.', 'Our data centre will never cause blackouts.', 'Data centres don’t lower home values nearby.', 'ChatGPT does not use a bottle of water for every email it writes.', 'The data centre will bring power without raising anyone’s electricity bills.'];
  it('never carries a verdict that is about the opposite', () => {
    for (const t of SAYS_NO) {
      const n = notes(about + t).filter((x) => x.kind === 'claim' && t.includes(x.quote)); expect(n.length, t).toBeGreaterThan(0);
      for (const x of n) { expect(x.turned, t).toBe(true); expect(x.text, t).toContain('may say the opposite'); expect(x.text).toContain(d.answers.find((a) => a.slug === x.slug)!.heard!); }
      const html = readingHtml(read(about + t, d), d); expect(html, t).not.toContain('rd-stamp'); expect(notesText(read(about + t, d), d), t).not.toMatch(/ (?:YES|NO|PARTLY)\. /);
    }
  });
  it('and a plain one names the claim its verdict is about', () => {
    const html = readingHtml(read('Data centres are pushing up electricity bills for everyone.', d), d);
    expect(html).toContain('rd-stamp'); expect(html).toContain(d.answers.find((a) => a.slug === 'bills')!.heard!.replace(/&/g, '&amp;'));
  });
  it('knows a “not” that turns nothing round', () => {
    for (const t of ['It is not only the bills.', 'No doubt it uses water.', 'Data centres push up bills.']) expect(turnedBy(t), t).toBeNull();
    for (const t of ['It won’t.', "It isn't true.", 'That is a myth.', 'With zero water.']) expect(turnedBy(t), t).not.toBeNull();
  });
  it('the plain claim still gets its note when a “no” sentence came first', () => {
    const n = notes('Data centres will not raise electricity bills, says the firm. Critics say data centres raise electricity bills.').filter((x) => x.slug === 'bills');
    expect(n.map((x) => !!x.turned)).toEqual([true, false]);
  });
  it('tells /where which claims Hum has checked, by what the whole answer is about', () => {
    const all = 'ChatGPT uses more energy than you think. Each question uses about ten times a Google search. Paris is in France.';
    expect(checkedAmong(['Each question takes 10 times the energy of a Google search.', 'Paris is in France.'], all, d).map((n) => n?.slug ?? null)).toEqual(['google-search', null]);
  });
});

describe('what a fresh reader found wrong (1 January 2027)', () => {
  const dc = (t: string) => notes(`${t}\nThis is about a data center and AI.`), slips = (t: string) => dc(t).filter((n) => n.kind === 'slip').map((n) => n.quote), kinds = (t: string) => dc(t).map((n) => n.slug ?? n.kind);
  it('an amount of water is not a claim about drinking water, and wastewater is the opposite of one', () => {
    for (const t of ['It will cool its servers with reclaimed wastewater, 2 million gallons of water a day.', 'The data centre will use 5 million litres of water a year.', 'The cooling would use no more than 250,000 gallons of water a day.']) { expect(kinds(t), t).not.toContain('drinking-water'); expect(kinds(t), t).toContain('size'); }
  });
  it('a “not” that only says why or when doesn’t turn the claim; one that does still does', () => {
    expect(dc('A gas plant will be built for the data center because the grid cannot connect it before 2031.')[0]).toMatchObject({ slug: 'new-gas-plants' }); expect(dc('A gas plant will be built for the data center because the grid cannot connect it before 2031.')[0]!.turned).toBeUndefined();
    for (const t of ['The data center, which will not raise electricity bills, will open in May.', 'Data centres do not raise electricity bills, the company said.', 'The data center does not use drinking water, the company said.']) expect(dc(t)[0]!.turned, t).toBe(true);
  });
  it('knows a unit that can’t be right', () => {
    for (const [t, q] of [['The site will use 4.4 terawatts a year.', '4.4 terawatts a year'], ['It will consume 300 megawatts of electricity a year.', '300 megawatts of electricity a year'], ['Its battery will store 200 megawatts of energy.', '200 megawatts'], ['A query uses 3 watts.', '3 watts'], ['The utility charges 9 cents per kW.', '9 cents per kW'], ['A gas plant of 800 MWh will be built.', '800 MWh'], ['By 2030, data centers worldwide will use 945 GW.', '945 GW']] as const) expect(slips(t), t).toEqual([q]);
  });
  it('and leaves right ones alone', () => {
    for (const t of ['The utility charges 9 cents per kWh.', 'The state adds 500 MW a year of new wind.', 'The plant produced 1.1 GWh yesterday.', 'A query uses 0.3 watt-hours.', 'The battery stores 200 megawatt-hours.', 'America’s peak demand was 745 GW in July.', 'The country will build 300 MW a year.', 'It needs 50 W of light to answer one question.'].slice(0, 7)) expect(slips(t), t).toEqual([]);
  });
  it('doesn’t count what makes or stores power, or a kettle, as a data centre’s use', () => { for (const t of ['It would be powered by 200 MW of solar panels.', 'A kettle uses 3 kW.', 'The developer will add a 50 MW battery.']) expect(kinds(t), t).not.toContain('size'); expect(dc('Each rack draws 120 kW.')[0]!.text).not.toContain('A real site'); });
  it('a story from Britain gets the page on bills in Britain', () => {
    expect(claims('A data centre is planned in England. Everybody’s energy bills will go up, they say.')).toEqual(['uk-bills']); expect(claims('A data center is planned in Ohio. Everybody’s energy bills will go up, they say.')).toEqual(['bills']);
  });
  it('a page that isn’t about a claim is shown with its question', () => { const r = read('Data center jobs: they say it will bring hundreds of permanent jobs.', d); expect(readingHtml(r, d)).toContain(`<p class="rd-heard">${d.answers.find((a) => a.slug === 'jobs')!.q}</p>`); expect(claims('By 2030, data centers worldwide will use more electricity than Japan.')).not.toContain('ai-total'); });
});

describe('reading a story: where a famous number comes from', () => {
  const traced = (t: string) => notes(t).flatMap((n) => (n.traced ? [n.traced] : []));
  it('knows each of them as Hum quotes it, and each has a chain', () => {
    expect(TRACED.map(([id]) => id).sort()).toEqual(src.traces!.map((t) => t.id).sort());
    for (const t of src.traces!) expect(traced(`${t.heard.replace(/[“”]/g, '')}. AI.`), t.id).toEqual([t.id]);
  });
  it('knows them as news stories say them', () => {
    for (const [said, id] of [
      ['Training a single AI model can emit as much carbon as five cars in their lifetimes.', 'five-cars'],
      ['Generating one image with AI takes as much energy as fully charging your smartphone.', 'picture-phone-charge'],
      ['Large data centers can consume up to 5 million gallons of water per day, equal to a town of 50,000.', 'five-million-gallons'],
      ['ChatGPT uses more than 17,000 times the electricity of the average US home; that is 17,000 US households.', 'seventeen-thousand-homes'],
      ['By 2027 AI could use the same amount of electricity as Ireland.', 'as-much-as-ireland'],
      ['A ChatGPT query needs 2.9 watt-hours, against 0.3 for a Google search.', 'ten-google-searches'],
    ] as const) expect(traced(said), said).toEqual([id]);
  });
  it('says nothing of a sentence with another figure, or about something else', () => {
    for (const said of ['AI investment in Ireland rose by as much as a third, and electricity got dearer.', 'The data centre will use 2 million gallons of water a day.', 'A data centre used 5 million gallons of water in 2025.', 'AI apps now work on your phone, and charge for images.', 'The company parked five cars outside its AI lab.', 'Searches for AI rose tenfold in five years.', 'The data centre will use as much power as 17,000 homes.']) expect(traced(said), said).toEqual([]);
  });
  it('adds the way back to a note on the same claim, and makes one of its own otherwise', () => {
    const one = notes('A ChatGPT question takes 10 times the electricity of a Google search.');
    expect(one.map((n) => [n.kind, n.traced])).toEqual([['claim', 'ten-google-searches']]);
    expect(readingHtml(read('A ChatGPT question takes 10 times the electricity of a Google search.', d), d)).toContain('href="/traced#ten-google-searches"');
    const own = read('Training one AI model emits as much as five cars.', d), html = readingHtml(own, d);
    expect(own.count.trace).toBe(1);
    expect(summary(own)).toContain('1 number Hum has followed back');
    expect(html).toContain('href="/traced#five-cars"');
    expect(notesText(own, d)).toContain('https://humearth.org/traced#five-cars');
  });
});
