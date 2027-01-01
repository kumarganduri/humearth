import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { afterPlain, paragraphs, answerPage, cardHtml, niceMax, dateWords, energy, figureHtml, isRightChoice, ladderHtml, revealHtml, timesWords } from './render';
import { answerLd, answerPages, byAdded, feedXml, FEED_LINK, FEED_MAX, FRONT_CLAIMS, newBody, REPO, searchPages, sitemapXml, homeBody } from './pages';
import { teachBody, TEACH_MINUTES } from './teach';
import { validateAnswersSource } from './schema';
import { answerCardSvg, wrap } from './og';
import { dayNumber, homeFor, localLine, matches, todayIndex, todaySlug } from './pure';
import type { Findable, AnswersSource } from './types';

const src: AnswersSource = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8'));
const get = (slug: string) => src.answers.find((a) => a.slug === slug)!;
const companies = new Set(Object.entries(src.sources).filter(([, s]) => s.kind === 'company_claim').map(([k]) => k));

describe('words for numbers', () => {
  it('writes energy without thousands separators', () => {
    expect(energy(0.34)).toBe('0.34 Wh');
    expect(energy(28000)).toBe('28 kWh');
    expect(energy(10_500_000)).toBe('10.5 MWh'); // beside "about 10,500 kWh", 11 looked like a mistake
    expect(energy(4.85e14)).toBe('485 TWh');
  });
  it('says how much bigger a rung is in words', () => {
    expect(timesWords(1.1)).toBe('about the same as the line above');
    expect(timesWords(4.7)).toBe('about 4.7× the line above');
    expect(timesWords(56)).toBe('about 56× the line above');
    expect(timesWords(1.5e7)).toBe('about 15 million times the line above');
  });
  it('writes dates the same everywhere', () => expect(dateWords('2026-10-18')).toBe('18 Oct 2026'));
});

describe('cards', () => {
  it('a claim card offers the four verdicts; a how-much card its four options', () => {
    expect(cardHtml(get('flight'))).toContain('data-k="NOBODY KNOWS"');
    expect(cardHtml(get('one-question')).match(/data-i="/g)).toHaveLength(4);
  });
  it('knows the right choice', () => {
    expect(isRightChoice(get('flight'), { k: 'PARTLY' })).toBe(true);
    expect(isRightChoice(get('flight'), { k: 'YES' })).toBe(false);
    expect(isRightChoice(get('one-question'), { i: 0 })).toBe(true);
  });
  it('the reveal carries the bigger picture, and "what this means for you" only on personal answers', () => {
    // The reveal stays light: answer, Next and the full answer, the bigger picture. No chart, no unit detail.
    const rv = revealHtml(get('one-question'), true, { label: 'Next question' });
    expect(rv).not.toContain('<figure');
    expect(rv.indexOf('next-card')).toBeLessThan(rv.indexOf('The bigger picture'));
    expect(rv).toContain('data-share-image="/og/q/one-question.png"');
    expect(answerPage(get('one-question'), src)).toContain('What this means for you');
    expect(answerPage(get('bills'), src)).not.toContain('What this means for you');
    expect(revealHtml(get('flight'), false)).toMatch(/Not quite\..*Hum’s verdict|Hum’s verdict.*Not quite\./s);
  });
  it('with scripts off the card links to its answer', () => {
    expect(cardHtml(get('netflix'))).toContain('href="/q/netflix"');
    expect(cardHtml(get('netflix'))).toContain('class="choices js-only"');
  });
});

describe('figures', () => {
  it('draws company figures hollow and labels them, and never as low / middle / high', () => {
    const html = figureHtml(get('one-question'), companies);
    expect(html.match(/class="m-co"/g)).toHaveLength(3);
    expect(html).toContain('(company figure)');
    expect(html).toContain('not comparable');
    expect(html).not.toMatch(/\b(low|middle|high)\b/i);
  });
  it('writes big chart values with thousands commas and keeps their decimals', () => {
    const html = figureHtml(get('smaller-models'), companies);
    expect(html).toContain('12,791.22 Wh');
    expect(html).toContain('18.35 Wh');
    expect(html).toMatch(/<span>15,000 Wh<\/span>/); // the axis ends on a round number
    expect(html.match(/<svg /g)).toHaveLength(4); // one row per figure, so close values never overlap
    expect([niceMax(0.34), niceMax(525), niceMax(4058849), niceMax(100)]).toEqual([0.4, 600, 5000000, 120]);
  });
  it('uses no inline styles anywhere (the CSP refuses them)', () => {
    for (const html of [...Object.values(answerPages(src)), homeBody(src)]) expect(html).not.toMatch(/\sstyle=/);
  });
  it('puts every ladder rung on one axis and marks this answer’s rung', () => {
    const html = ladderHtml(src.ladder, 'question');
    expect(html.match(/<li[ >]/g)).toHaveLength(src.ladder.length);
    expect(html).toContain('<li class="me">');
  });
});

describe('answer pages', () => {
  it('give every claim its verdict, the total, sources with check dates, sums and three next questions', () => {
    const html = answerPage(get('flight'), src);
    expect(html).toContain('Hum’s verdict');
    expect(html).toContain('The bigger picture');
    expect(html).toMatch(/Quote checked on the page, \d+ \w{3} 20\d\d/);
    expect(html).toContain('Hum’s sums');
    expect(html.match(/<span class="k">(Go deeper|Zoom out|Closer to home)<\/span>/g)).toHaveLength(3);
  });
  it('show a data row as a data row, not as a quote', () => {
    const html = answerPage(get('world-share'), src);
    expect(html).toContain('Row checked against the published file');
  });
  it('generate one page per answer plus topic pages, each with its own preview card', () => {
    const pages = answerPages(src);
    expect(Object.keys(pages).filter((k) => k.startsWith('q/'))).toHaveLength(src.answers.length);
    expect(pages['q/flight.html']).toContain('https://humearth.org/og/q/flight.png');
    expect(pages['topics.html']).toBeTruthy();
  });
});

describe('preview cards', () => {
  it('wrap long questions and show the verdict', () => {
    expect(wrap('one two three four five', 9)).toEqual(['one two', 'three', 'four five']);
    expect(answerCardSvg(get('flight'))).toContain('>PARTLY<');
  });
});

describe('for search engines', () => {
  it('marks a claim as a fact-check with Hum’s verdict, and a question as an article', () => {
    const claim = answerLd(get('bottle-of-water'), src) as Record<string, any>;
    expect(claim['@type']).toBe('ClaimReview');
    expect(claim.claimReviewed).toBe('ChatGPT drinks a bottle of water for every email it writes.');
    expect(claim.reviewRating.alternateName).toBe('Partly true');
    expect(claim.datePublished).toMatch(/^20\d\d-\d\d-\d\d$/);
    expect((answerLd(get('world-share'), src) as Record<string, any>)['@type']).toBe('Article');
    const page = answerPages(src)['q/bottle-of-water.html']!;
    expect(JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/.exec(page)![1]!)['@type']).toBe('ClaimReview');
  });
  it('lists every answer in the sitemap, and keeps the not-found page out of search', () => {
    const xml = sitemapXml(src);
    for (const a of src.answers) expect(xml).toContain(`<loc>https://humearth.org/q/${a.slug}</loc>`);
    expect(xml).toContain('<loc>https://humearth.org/about</loc>');
    expect(answerPages(src)['404.html']).toContain('<meta name="robots" content="noindex" />');
  });
});

describe('Today and search', () => {
  it('counts days from launch in UTC', () => {
    expect(dayNumber('2026-10-18', new Date('2026-10-18T23:30:00Z'))).toBe(0);
    expect(dayNumber('2026-10-18', new Date('2026-10-20T00:10:00Z'))).toBe(2);
  });
  it('starts Today one card in, so the front door keeps its lead card most days (it skips Today’s card)', () => {
    expect(todayIndex(0, 11)).toBe(1);
    expect(todayIndex(-1, 11)).toBe(0);
    expect(todayIndex(10, 11)).toBe(0);
  });
  it('finds answers by any word, ignoring accents and small words', () => {
    expect(matches('is AI raising my bill?', src.answers)[0]!.slug).toBe('bills');
    expect(matches('agua? water bottle', src.answers)[0]!.slug).toBe('bottle-of-water');
    expect(matches('the and of', src.answers)).toEqual([]);
  });
  it('finds what people actually typed in the phone test, and says nothing when it has nothing', () => {
    const pages = searchPages(['India', 'Ireland', 'South Korea', 'Canada']);
    const all = [...src.answers, ...pages];
    const top = (q: string) => { const m = matches<Findable>(q, all)[0]; return m ? (m.href ?? m.slug) : null; };
    expect(top('is AI bad for the planet?')).toBe('should-i-stop');
    expect(top('bottle of water email')).toBe('bottle-of-water');
    expect(top('AI art image')).toBe('pictures-and-video');
    expect(top('training a model')).toBe('training-vs-using');
    expect(top('Ohio')).toBe('ohio');
    expect(top('india')).toBe('india'); // a place with its own answer finds it first
    expect(top('South Korea')).toBe('/earth'); // a place without one goes to The Earth
    expect(top('data centres Ireland electricity')).toBe('ireland');
    expect(top('copilot company employees')).toBe('ai-at-work');
    expect(top('dollars a month')).toBe('bill-dollars');
    expect(top('2030 forecast')).toBe('by-2030'); expect(matches<Findable>('2030 forecast', all).some((m) => m.href === '/2030')).toBe(true);
    expect(top('who is behind Hum')).toBe('/about');
    expect(top('who pays for this site')).toBe('/about');
    // One common word is not a match.
    expect(matches('Loudoun water', all).map((m) => m.slug)).not.toContain('bottle-of-water');
    expect(top('does AI use more power than Minecraft')).toBeNull();
    expect(top('how many GW')).toBe('big-data-centre');
    expect(top('tiktok')).toBeNull();
    expect(top('what can I do')).toBe('what-can-i-do'); // every word is a small one: the phrase finds it
    expect(top('my kids use chatgpt for homework')).toBe('homework');
    // Towns and bills: a place's own answer comes first.
    expect(top('Loudoun County')).toBe('loudoun');
    expect(top('Phoenix water')).toBe('phoenix-water');
    expect(top('Querétaro')).toBe('queretaro');
    expect(top('Georgia Power bill')).toBe('georgia-bills');
    expect(top('UK energy bills')).toBe('uk-bills');
    expect(top('Irish electricity bills')).toBe('ireland-bills');
    expect(top('Ireland')).toBe('ireland');
    expect(top('virginia')).toBe('virginia'); // on a tie, the answer whose question names the place
  });
  it('restates an answer’s quantity in the visitor’s own country’s homes, with the sum’s basis', () => {
    const gb = { langs: ['en-GB'], label: 'a typical home in Great Britain', kwh: 2500, year: '2026', by: 'Ofgem' };
    expect(localLine({ kwh: 43.8e9, as: 'homes', what: 'the campus, run flat out for a year,' }, gb)).toBe('Where you are: the campus, run flat out for a year, would use as much electricity as about 18 million typical homes in Great Britain. Hum’s sum with 2,500 kWh a year for a typical home in Great Britain (Ofgem, 2026).');
    expect(localLine({ kwh: 1700, as: 'share', what: 'the company’s questions' }, gb)).toContain('about 68% of the electricity of a typical home in Great Britain in a year');
  });
  it('picks the visitor’s own country’s home from the browser’s languages, by region only', () => {
    const homes = [{ langs: ['en-GB'], label: 'a typical UK home', kwh: 1, year: '2024', by: 'x' }, { langs: ['de-DE'], label: 'a typical German home', kwh: 2, year: '2024', by: 'y' }];
    expect(homeFor(homes, ['en-GB', 'en'])!.label).toBe('a typical UK home');
    expect(homeFor(homes, ['en', 'de-AT', 'de-DE'])!.label).toBe('a typical German home');
    expect(homeFor(homes, ['en-US', 'en'])).toBeNull();
  });
  it('takes Today from the everyday rotation, and from the deck when there is none', () => {
    expect(todaySlug({ deck: ['a', 'b', 'c'], today: ['x', 'y'] }, 0)).toBe('y');
    expect(todaySlug({ deck: ['a', 'b', 'c'] }, 0)).toBe('b');
    expect(src.today!.every((s) => src.deck.includes(s))).toBe(true);
  });
});

describe('What’s new and the feed', () => {
  it('orders answers by the day they were added, newest first, keeping the file’s order within a day', () => {
    const list = byAdded(src);
    expect(list).toHaveLength(src.answers.length);
    for (let i = 1; i < list.length; i++) expect(list[i - 1]!.added >= list[i]!.added).toBe(true);
    const day = list[0]!.added, sameDay = list.filter((a) => a.added === day).map((a) => a.slug);
    expect(sameDay).toEqual(src.answers.filter((a) => a.added === day).map((a) => a.slug));
  });
  it('the page lists every answer once, under its day', () => {
    const html = newBody(src);
    for (const a of src.answers) expect(html.split(`href="/q/${a.slug}"`)).toHaveLength(2);
    expect(html.indexOf(`<h2>${dateWords(byAdded(src)[0]!.added)}</h2>`)).toBeLessThan(html.indexOf(`<h2>${dateWords(src.launch)}</h2>`));
    expect(html).toContain('href="/feed.xml"');
  });
  it('the feed is well-formed Atom with one entry for each of the newest answers', () => {
    const xml = feedXml(src);
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">')).toBe(true);
    expect(xml.match(/<entry>/g)).toHaveLength(Math.min(FEED_MAX, src.answers.length));
    expect(xml.match(/<\/entry>/g)).toHaveLength(Math.min(FEED_MAX, src.answers.length));
    const newest = byAdded(src)[0]!;
    expect(xml).toContain(`<updated>${newest.added}T00:00:00Z</updated>`);
    expect(xml).toContain(`<id>https://humearth.org/q/${newest.slug}</id>`);
    // No raw ampersand or angle bracket inside any text: every "&" starts an entity.
    expect(xml.replace(/&(amp|lt|gt|quot|#39);/g, '')).not.toContain('&');
    for (const t of xml.match(/<(title|summary)>[^]*?<\/\1>/g)!) expect(t.replace(/^<\w+>|<\/\w+>$/g, '')).not.toMatch(/[<>]/);
  });
  it('every generated page and the front door point feed readers at it', () => {
    const pages = answerPages(src);
    for (const f of ['q/one-question.html', 'topics.html', 'new.html', 'for-teachers.html', 'about.html']) expect(pages[f]).toContain(FEED_LINK);
    expect(readFileSync('index.html', 'utf8')).toContain(FEED_LINK);
    expect(sitemapXml(src)).toContain(`<loc>https://humearth.org/new</loc><lastmod>${byAdded(src)[0]!.added}</lastmod>`);
  });
  it('an answer needs the day it was added, and not before the launch', () => {
    const bad = (added: unknown) => validateAnswersSource({ ...src, answers: [{ ...src.answers[0]!, added }, ...src.answers.slice(1)] });
    expect(bad(undefined).join(' ')).toContain('.added: the day it was added');
    expect(bad('13 Dec 2026').join(' ')).toContain('.added: the day it was added');
    expect(bad('2026-13-45').join(' ')).toContain('.added: the day it was added');
    expect(bad('2020-01-01').join(' ')).toContain('is before the launch');
    expect(validateAnswersSource(src)).toEqual([]);
  });
  it('search finds both pages', () => {
    const pages = searchPages([]);
    expect(matches('latest updates', pages)[0]?.href).toBe('/new');
    // "new" is also in a question about gas plants; the whole phrase still leads to the page.
    const all = [...src.answers.map((a) => ({ href: `/q/${a.slug}`, q: a.q, keys: a.keys })), ...pages];
    for (const q of ['what is new', 'What’s new?', 'new answers']) expect(matches(q, all)[0]?.href).toBe('/new');
    expect(matches('new gas plants', all)[0]?.href).toBe('/q/new-gas-plants');
    expect(matches('lesson plan for my class', pages)[0]?.href).toBe('/for-teachers');
  });
});

describe('Hum in the classroom', () => {
  const html = teachBody(src, { claims: FRONT_CLAIMS, repo: REPO });
  it('lists each front-door claim to vote on, then links its page and gives Hum’s verdict in the key', () => {
    for (const slug of FRONT_CLAIMS) {
      const a = get(slug);
      expect(html).toContain(`href="/q/${slug}"`);
      expect(html.split(a.plain.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;'))).toHaveLength(2);
    }
    expect(html.match(/<ol class="teach-claims">([^]*?)<\/ol>/)![1]!.match(/<li>/g)).toHaveLength(FRONT_CLAIMS.length);
  });
  it('keeps the verdicts out of the part students vote on', () => {
    const vote = html.slice(html.indexOf('teach-claims'), html.indexOf('2. Check one claim'));
    expect(vote).not.toMatch(/True|False|Partly|Nobody knows\./);
    expect(html.indexOf('teach-key')).toBeGreaterThan(html.indexOf('4. Talk about it'));
  });
  it('the minutes in the lede are the sum of the four parts', () => {
    const m = TEACH_MINUTES;
    expect(html).toContain(`About ${m.guess + m.check + m.year + m.talk} minutes.`);
  });
  it('takes its figures from the answers, never typed in', () => {
    expect(html).toContain(get('one-question').share.replace(/'/g, '&#39;'));
    expect(html).toContain(get('world-share').share.replace(/'/g, '&#39;'));
  });
});

describe('an answer in paragraphs', () => {
  it('loses and changes nothing, and none is a wall', () => {
    for (const a of src.answers) {
      const p = paragraphs(a.answer);
      expect(p.join(' '), a.slug).toBe(a.answer);
      for (const x of p) expect(x.length, `${a.slug}: ${x.slice(0, 40)}`).toBeLessThan(520);
      if (a.answer.length > 600) expect(p.length, a.slug).toBeGreaterThan(2);
    }
  });
  it('knows a full stop from an initial', () => {
    expect(paragraphs('PJM runs the grid in Washington, D.C. and Ohio. It is large.', 30)).toEqual(['PJM runs the grid in Washington, D.C. and Ohio. It is large.']);
    const p = paragraphs('The grid across the whole of the U.S. South is old and it is very long indeed. Building in the U.S. North takes a lot longer than anyone there would like. New lines take many years to build here.', 60);
    expect(p.length).toBeGreaterThan(1);
    for (const x of p) expect(x).not.toMatch(/U\.S\.$/);
  });
  it('starts a new thought in a new paragraph', () => {
    const p = paragraphs(src.answers.find((x) => x.slug === 'blackouts')!.answer);
    expect(p.some((x) => x.startsWith('The second risk is sudden. When a power line fails'))).toBe(true);
  });
  it('doesn’t say the verdict word twice', () => {
    const b = src.answers.find((x) => x.slug === 'blackouts')!;
    expect(b.answer.startsWith('Partly. ')).toBe(true);
    expect(afterPlain(b).startsWith('There are two different risks.')).toBe(true);
    const c = src.answers.find((x) => x.slug === 'is-ai-the-reason')!;
    expect(afterPlain(c)).toBe(c.answer); // “Yes, but not on its own.” says more than the word
  });
});

describe('older phones', () => {
  it('no lookbehind in any pattern: Safari before 16.4 refuses the whole script', async () => {
    const { readdirSync } = await import('node:fs');
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
    for (const f of files) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/\(\?<[=!]/);
  });
});
