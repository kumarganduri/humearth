import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { briefBody, checkedClaims, claimsBody, claimsLd, dataLd, glossaryLd, kindsHtml, otherSums, sumCheck, SUMS_CSV_HEAD, sumsBody, sumsCsv, VERDICT_ORDER } from './extra';
import { answerPages, answersFile, EVERYTHING, FOOTER_HTML, homeBody, LATE_HTML, NAV_LINKS, REPO, searchPages, sitemapXml } from './pages';
import { closest, matches, withoutSlips, QUIZ_SIZE, quizFromHash, quizHash, quizPick, quizPool, quizSeedFromHash, wordsFromPath } from './pure';
import { quizBody, quizEndHtml, quizShareText } from './more';
import { answerPage, datesLine, wordsLine } from './render';
import { evaluate } from './schema';
import type { AnswersSource, Findable } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('/claims', () => {
  const claims = checkedClaims(src);
  const html = claimsBody(src);
  it('lists every checked claim once, under its verdict, with a link to its page', () => {
    expect(claims.length).toBe(src.answers.filter((a) => a.stamp).length);
    for (const a of claims) expect(count(html, `href="/q/${a.slug}"`), a.slug).toBe(1);
    expect(html).toContain(`${claims.length} things people say`);
  });
  it('groups them false first, and leaves out a verdict nothing has', () => {
    const at = VERDICT_ORDER.map(([, , id]) => html.indexOf(`<h2 id="${id}">`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const [stamp, label] of VERDICT_ORDER) expect(html).toContain(`${label} (${claims.filter((a) => a.stamp === stamp).length})`);
    const noTrue = claimsBody({ ...src, answers: src.answers.filter((a) => a.stamp !== 'YES') });
    expect(noTrue).not.toContain('id="true"');
  });
  it('tells search engines the list', () => {
    const ld = claimsLd(src) as { itemListElement: { url: string; position: number }[] };
    expect(ld.itemListElement).toHaveLength(claims.length);
    expect(ld.itemListElement[0]!.url).toBe(`https://humearth.org/q/${claims[0]!.slug}`);
  });
});

describe('/in-brief', () => {
  const html = briefBody(src);
  it('has every answer once, with its plain words and no energy units', () => {
    for (const a of src.answers) expect(count(html, `href="/q/${a.slug}"`), a.slug).toBe(1);
    expect(html).toContain(`All ${src.answers.length} of Hum’s answers`);
    expect(html).toContain('About 2% of a phone charge for a typical question');
    expect(html).not.toMatch(/\b[kMGT]?Wh\b|\b[MG]W\b/);
  });
});

describe('/sums', () => {
  const html = sumsBody(src);
  const keys = Object.keys(src.calcs);
  it('shows every sum with arithmetic that really gives its result', () => {
    for (const k of keys) {
      const c = src.calcs[k]!;
      expect(html, k).toContain(sumCheck(c).replace(/&/g, '&amp;'));
      const [expr, shown] = sumCheck(c).split(' ≈ ');
      const result = shown!.replace(/,/g, '');
      expect(Number(result), k).toBe(c.result); // commas only: nothing is rounded away
      expect(Math.abs(evaluate(expr!) - Number(result)) / Math.abs(Number(result))).toBeLessThan(0.06);
    }
    expect(html).toContain(`Here are all ${keys.length}`);
    expect(html).toContain('6706/3600 ≈ 1.86');
  });
  it('names what a sum assumes, and keeps the sums no answer uses', () => {
    expect(html).toContain('Assumes a heavy user asking 50 questions a day.');
    const rest = otherSums(src);
    expect(rest.length).toBeGreaterThan(0);
    expect(html).toContain('Behind the size ladder');
    for (const k of rest) expect(src.answers.some((a) => a.calcs.includes(k))).toBe(false);
  });
  it('is also a spreadsheet, one row a sum', () => {
    const rows = sumsCsv(src).trimEnd().split('\r\n');
    expect(rows[0]).toBe(SUMS_CSV_HEAD.join(','));
    expect(rows).toHaveLength(keys.length + 1);
    expect(sumsCsv(src)).toContain('llama_wh,"6,706 J ÷ 3,600 ≈ 1.86 Wh",6706/3600,1.86,,https://humearth.org/q/');
  });
});

describe('what kind of quotes', () => {
  it('counts every quote once, by the kind its source file gives it', () => {
    const html = kindsHtml(src);
    const all = Object.values(src.sources);
    const shown = [...html.matchAll(/<li><span class="num">([\d,]+)<\/span>/g)].map((m) => Number(m[1]!.replace(/,/g, '')));
    expect(shown.reduce((a, b) => a + b, 0)).toBe(all.length);
    expect(html).toContain(`<span class="num">${all.filter((s) => s.kind === 'company_claim').length}</span> are a company’s figures about itself`);
    expect(html).toContain(`<span class="num">${all.filter((s) => s.kind === 'dataset').length}</span> are rows of published data files`);
  });
});

describe('schema.org data', () => {
  it('describes the downloads and the glossary', () => {
    const d = dataLd(src, REPO) as { '@type': string; distribution: { contentUrl: string }[]; license: string };
    expect(d['@type']).toBe('Dataset');
    expect(d.distribution.map((x) => x.contentUrl)).toContain('https://humearth.org/data/sums.csv');
    expect(d.license).toBe(`${REPO}/blob/main/LICENSE`);
    const g = glossaryLd(src) as { hasDefinedTerm: unknown[] };
    expect(g.hasDefinedTerm).toHaveLength(src.glossary!.length);
  });
});

describe('the pages are wired in', () => {
  const pages = answerPages(src);
  it('are generated, linked, searchable and in the sitemap', () => {
    expect(pages['claims.html']).toContain('<h1>Claims, checked</h1>');
    expect(pages['in-brief.html']).toContain('<h1>Every answer, in plain words</h1>');
    expect(pages['sums.html']).toContain('<h1>Check Hum’s sums</h1>');
    for (const p of ['/claims', '/in-brief', '/sums']) {
      expect(sitemapXml(src)).toContain(`<loc>https://humearth.org${p}</loc>`);
      expect(searchPages([], src.glossary).some((x) => x.href === p)).toBe(true);
    }
    for (const p of ['/claims', '/in-brief']) expect(pages['about.html']).toContain(`href="${p}"`);
    expect(pages['about.html']).toContain('href="/sums"');
    expect(pages['about.html']).toContain('href="/in-brief"');
    expect(homeBody(src)).toContain(`<a href="/claims">All ${checkedClaims(src).length} checked claims</a>`);
    expect(pages['claims.html']).toContain('"@type":"ItemList"');
    expect(pages['glossary.html']).toContain('"@type":"DefinedTermSet"');
  });
  it('the pages written by hand have the same menu as the rest', () => {
    const links = (h: string) => [...(/<nav aria-label="Main"[^>]*>(.*?)<\/nav>/s.exec(h)?.[1] ?? '').matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => [m[1], m[2]]);
    for (const f of ['index', 'today', 'earth', 'live', 'question', 'daily', '2030', 'how-we-know']) expect(links(readFileSync(`${f}.html`, 'utf8')), f).toEqual(NAV_LINKS);
  });
  it('every page with controls says so if its script never comes, and pages that only read don’t', () => {
    for (const f of ['index', 'today', 'earth', 'live', 'question', 'daily', '2030']) expect(readFileSync(`${f}.html`, 'utf8'), f).toContain(LATE_HTML);
    const pages = answerPages(src);
    for (const f of ['read', 'planned', 'convert', 'quiz']) expect(pages[`${f}.html`], f).toContain(LATE_HTML);
    expect(pages['q/flight.html']).not.toContain(LATE_HTML);
  });
  it('the footer stays short, and /about lists every page there is, once', () => {
    expect((FOOTER_HTML.match(/<a /g) ?? []).length).toBeLessThanOrEqual(8);
    const listed = EVERYTHING.flatMap(([, l]) => l.map(([href]) => href));
    expect(new Set(listed).size).toBe(listed.length);
    const own = [...sitemapXml(src, JSON.parse(readFileSync('data/i18n/es.json', 'utf8'))).matchAll(/humearth\.org(\/[^<]*)</g)].map((m) => m[1]!).filter((u) => u !== '/' && u !== '/about' && !/^\/(q|topics|place|es\/q)\//.test(u));
    expect([...listed].sort()).toEqual(own.sort());
  });
  it('no link goes through a redirect: page addresses never end in .html', () => {
    for (const [f, html] of Object.entries(pages)) expect(html.match(/href="\/[^"]*\.html[^"]*"/g) ?? [], f).toEqual([]);
  });
  it('every generated page can be added to a home screen', () => {
    for (const html of Object.values(pages)) {
      expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
      expect(html).toContain('<link rel="apple-touch-icon" href="/og/apple-touch-icon.png" />');
    }
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as { short_name: string; icons: { src: string }[] };
    expect(m.short_name).toBe('Hum');
    expect(m.icons.map((i) => i.src)).toEqual(['/og/icon-192.png', '/og/icon-512.png', '/favicon.svg']);
  });
  it('search finds them, and still puts answers first', () => {
    const f = answersFile(src, 'x', 'now');
    const all: Findable[] = [...f.answers, ...f.pages];
    const top = (q: string) => { const m = matches(q, all)[0]; return m ? (m.href ?? m.slug) : null; };
    expect(top('fact check')).toBe('/claims');
    expect(top('debunked')).toBe('/claims');
    expect(top('myths')).toBe('google-search'); // the answers filed under myths still come first
    expect(top('check the maths')).toBe('/sums');
    expect(top('summary')).toBe('/in-brief');
    expect(top('bottle of water')).toBe('bottle-of-water');
    expect(top('is it true that AI uses water')).toBe('drinking-water'); // “true” is not a word to search by
    expect(top('true or false')).toBe('/claims');
  });
});

describe('a claims round of the quiz', () => {
  it('deals only checked claims, the same ten for the same link', () => {
    const pool = quizPool(src, 'claims');
    expect(pool).toEqual(checkedClaims(src).map((a) => a.slug));
    expect(pool.length).toBeGreaterThanOrEqual(QUIZ_SIZE);
    expect(quizPick(pool, 7)).toEqual(quizPick(pool, 7));
    expect(quizPool(src)).toEqual(src.today); // the everyday round is unchanged
  });
  it('keeps its kind in the link', () => {
    expect(quizHash(42, 'claims')).toBe('#claims=42');
    expect(quizHash(42)).toBe('#set=42');
    expect(quizFromHash('#claims=42')).toEqual({ seed: 42, kind: 'claims' });
    expect(quizFromHash('#set=42')).toEqual({ seed: 42, kind: 'mix' });
    expect(quizSeedFromHash('#claims=42')).toBe(42);
    for (const bad of ['', '#claims=0', '#claims=abc', '#claims=1234567', '#other=4']) expect(quizFromHash(bad)).toBeNull();
  });
  it('is offered on the page and shared as a claims round', () => {
    expect(quizBody(src)).toContain('id="quiz-claims" data-kind="claims"');
    const end = quizEndHtml([{ slug: 'netflix', q: 'q', result: 'r', right: true }], 42, 'claims');
    expect(end).toContain('data-share-url="https://humearth.org/quiz#claims=42"');
    expect(end).toContain('1 different claims');
    expect(quizShareText(7, 10, 'claims')).toContain('Same 10 claims:');
    expect(quizShareText(7, 10)).toContain('Same 10 questions:');
  });
});

describe('on every answer page', () => {
  const one = src.answers.find((a) => a.slug === 'one-question')!;
  it('says when it was added and when its quotes were checked', () => {
    const days = one.cites.map((k) => src.sources[k]!.retrieved).sort();
    expect(days[0]).not.toBe(days.at(-1));
    expect(datesLine({ ...one, news: undefined }, src)).toMatch(/^Added \d+ \w+ 2026\. Its quotes were checked on their pages between \d+ \w+ \d{4} and \d+ \w+ \d{4}\.$/);
    expect(datesLine({ ...one, news: '2026-12-27' }, src)).toMatch(/ Last checked for news on 27 Dec 2026\.$/);
    const sameDay = { ...one, cites: [one.cites[0]!] };
    expect(datesLine(sameDay, src)).toMatch(/checked on their pages on \d+ \w+ \d{4}\.$/);
    for (const a of src.answers) expect(answerPage(a, src)).toContain(`<p class="dates muted">${datesLine(a, src)}</p>`);
  });
  it('links the glossary words that point at it, and its whole topic', () => {
    const g = src.glossary!.find((t) => t.see?.length)!;
    const a = src.answers.find((x) => x.slug === g.see![0])!;
    expect(wordsLine(a, src)).toContain(`<a href="/glossary#${g.id}">`);
    const none = src.answers.find((x) => !src.glossary!.some((t) => t.see?.includes(x.slug)));
    if (none) expect(wordsLine(none, src)).toBe('');
    const n = src.answers.filter((x) => x.cat === one.cat).length;
    expect(answerPage(one, src)).toContain(`href="/topics/about-you">All ${n} answers about “About you”</a>`);
  });
});

describe('a page that is not there', () => {
  it('turns its address into words to search for', () => {
    expect(wordsFromPath('/q/water-use.html')).toBe('water use');
    expect(wordsFromPath('/topics/near_you')).toBe('near you');
    expect(wordsFromPath('/data%20centre/noise')).toBe('data centre noise');
    expect(wordsFromPath('/%E0%A4%A')).toBe('E0 A4 A'); // a broken escape is kept as it came, never thrown
    for (const nothing of ['/', '/404', '/404.html', '/2031', '']) expect(wordsFromPath(nothing)).toBe('');
    expect(wordsFromPath(`/${'word-'.repeat(40)}`).length).toBeLessThanOrEqual(60);
  });
  it('the 404 page has a place for the search offer', () => {
    expect(answerPages(src)['404.html']).toContain('<p id="try-search" hidden></p>');
  });
});

describe('searching the way people type', () => {
  const f = answersFile(src, 'x', 'now');
  const all: Findable[] = [...f.answers, ...f.pages];
  const top = (q: string) => { const m = matches(q, all)[0]; return m ? (m.href ?? m.slug) : null; };
  it('a question about AI as a whole finds the answer about AI as a whole', () => {
    for (const q of ['how much energy does ai use', 'How much electricity does AI use?', 'AI energy consumption', 'ai power usage', 'how much power does ai use', 'total ai electricity']) expect(top(q), q).toBe('ai-total');
    expect(top('how much electricity does chatgpt use')).toBe('one-question');
    expect(matches('does', all)).toEqual([]); // a small word on its own finds nothing
    expect(top('global warming')).toBe('should-i-stop');
    expect(top('does ai waste water')).toBe('bottle-of-water');
    expect(top('ai carbon footprint')).toBe('my-year');
  });
  it('knows the everyday words for what it covers, and stays empty for what it doesn’t', () => {
    const wanted: Record<string, string> = { datacenter: '/glossary#data-centre', co2: 'my-year', 'environmental impact of ai': 'should-i-stop', 'dall-e': 'pictures-and-video', midjourney: 'pictures-and-video', 'largest data center': 'big-data-centre', 'phone battery': 'one-question', 'how many people use chatgpt': 'my-year' };
    for (const [q, slug] of Object.entries(wanted)) expect(top(q), q).toBe(slug);
    for (const q of ['blackouts', 'will the grid fail', 'power outage', 'power cuts', 'rolling blackouts']) expect(top(q), q).toBe('blackouts');
    expect(matches('power bill', all).slice(0, 3).map((m) => m.slug)).not.toContain('blackouts');
    for (const q of ['banana bread', 'pizza recipe', 'run ai locally']) { expect(matches(q, all), q).toEqual([]); expect(withoutSlips(q, all), q).toBeNull(); }
  });
  it('puts a typing slip right only when nothing was found, and says what it looked for', () => {
    const fixed: Record<string, string> = { electrcity: 'electricity', enviroment: 'environment', chatgbt: 'chatgpt', 'teh water': 'the water', irland: 'ireland', nucler: 'nuclear' };
    for (const [q, to] of Object.entries(fixed)) { expect(matches(q, all), q).toEqual([]); expect(withoutSlips(q, all), q).toBe(to); expect(matches(to, all).length, to).toBeGreaterThan(0); }
  });
  it('never turns a real place into another one', () => {
    const name = new Intl.DisplayNames(['en'], { type: 'region' });
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const countries = letters.flatMap((x) => letters.map((y) => x + y)).map((c) => name.of(c)!).filter((n) => n.length > 2);
    expect(countries).toContain('Iceland');
    const states = 'Alabama Alaska Arkansas California Colorado Connecticut Delaware Florida Hawaii Idaho Indiana Iowa Kansas Kentucky Maine Massachusetts Minnesota Mississippi Missouri Montana Nebraska Nevada Oklahoma Tennessee Utah Vermont Wisconsin Wyoming'.split(' ');
    // The list the site loads, which also knows the Earth page's countries and cities.
    const live = JSON.parse(readFileSync('public/data/answers.json', 'utf8')) as { answers: Findable[]; pages: Findable[] };
    const items = [...live.answers, ...live.pages];
    const swapped = [...countries, ...states].filter((p) => !matches(p, items).length).map((p) => [p, withoutSlips(p, items)] as const).filter(([, to]) => to);
    expect(swapped).toEqual([]);
  });
});

describe('natural questions, from a first-time visitor who found nothing', () => {
  const live = JSON.parse(readFileSync('public/data/answers.json', 'utf8')) as { answers: Findable[]; pages: Findable[] };
  const items = [...live.answers, ...live.pages], first = (q: string) => { const m = matches(q, items)[0]; return m ? (m.slug ?? m.href) : null; };
  it('land on the answer that covers them', () => {
    const want: Record<string, string> = {
      'does ai use a lot of water': 'drinking-water', 'is my data center going to use all our water': 'drinking-water', 'how much co2 does ai make': 'ai-total', 'how much power does a data center use': 'big-data-centre',
      'will ai raise my electric bill': 'bills', 'is chatgpt killing the planet': 'should-i-stop', 'why are data centers so loud': 'data-centre-noise', 'does ai use more energy than google': 'google-search',
      'is ai worse than flying': 'flight', 'do data centers create jobs': 'jobs', 'why does ai need so much power': 'ai-total', 'should kids use chatgpt': 'homework',
    };
    for (const [q, slug] of Object.entries(want)) expect(first(q), q).toBe(slug);
  });
  it('a near miss gets the closest Hum has; something else entirely gets nothing', () => {
    expect(matches('tap water in reykjavik saunas', items)).toEqual([]);
    expect(closest('tap water in reykjavik saunas', items).map((m) => m.slug)).toContain('drinking-water');
    for (const q of ['pizza recipe', 'iceland', 'banana bread']) expect(closest(q, items), q).toEqual([]);
  });
});

describe('how much electricity AI uses', () => {
  const a = src.answers.find((x) => x.slug === 'ai-total')!;
  it('is given as a range that holds the ladder’s middle figure and the country it is compared with', () => {
    const low = src.calcs.ai_total_low!.result, high = src.calcs.ai_total_high!.result;
    const rung = src.ladder.find((r) => r.key === 'ai')!.wh / 1e12;
    expect(low).toBeLessThan(rung); expect(rung).toBeLessThan(high);
    const sweden = (JSON.parse(readFileSync('data/sources/countries.source.json', 'utf8')) as { countries: { name: string; demandTWh: number }[] }).countries.find((c) => c.name === 'Sweden')!.demandTWh;
    expect(low).toBeLessThan(sweden); expect(sweden).toBeLessThan(high);
    expect(a.answer).toContain(`${sweden.toFixed(1)} TWh`);
    expect(src.sources.ember_se!.quote).toContain(`${sweden.toFixed(1)} TWh`);
  });
  it('says plainly that it is an estimate', () => {
    expect(a.plain).toContain('These are estimates');
    expect(a.dontknow[0]).toContain('Where AI ends');
  });
});

describe('saying who does the work', () => {
  it('/about says an AI assistant helped build Hum and read most quotes, and no page claims a person re-reads them', () => {
    expect(answerPages(src)['about.html']).toContain('Hum is built with heavy use of an AI coding assistant, Claude, which also read most of the quotes.');
    for (const f of ['src/how/render.ts', 'src/how/sources.ts']) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\b(?:a|by a) person (?:re-)?read/i);
  });
});
