import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanAsk } from '../ask/clean';
import { lines, toWh } from './convert';
import { find } from './find';
import { aboutFor, factsFor, hasLocalFacts, letter, letterData, letterHash, placeFromHash, placeId, START_ABOUT, TOPICS } from './letter';
import { answerPages, answersFile, nearBody, sitemapXml } from './pages';
import { gapsOf, notChecked, placeBody, placeData, placePages, placesBody, sourceOf, type PlaceFiles } from './place';
import { claimsLike } from './read';
import { answersOf, askMissing, askToAdd, findPlaces, nextToWorld, PJM_STATES, PLACES, placesOf, REGIONS, shareOf, worldShare } from './places';
import { START_SIZE } from './planned';
import { homeFor, matches } from './pure';
import { sentencesOf } from './render';
import type { AnswersSource, Findable } from './types';

const json = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
const src = json('data/sources/answers.source.json') as AnswersSource;
const files = { countries: json('public/data/countries.json'), grids: json('public/data/grids.json') } as PlaceFiles;
const pages = placePages(src, files), data = placeData(src, files);
const bodies = PLACES.map((p) => [p, placeBody(p, src, files)] as const);
const text = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');
const nums = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,$/, ''));
const get = (slug: string) => src.answers.find((a) => a.slug === slug)!;
const items: Findable[] = (() => { const f = answersFile(src, 'x', 'now', files.countries.countries.map((c) => c.name)); return [...f.answers, ...f.pages]; })();

describe('every place', () => {
  it('has one page, one address, a region and at least one answer', () => {
    const slugs = PLACES.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(Object.keys(pages).sort()).toEqual(['place.html', ...slugs.map((s) => `place/${s}.html`)].sort());
    for (const p of PLACES) {
      expect(p.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(REGIONS).toContain(p.region);
      for (const s of answersOf(p)) expect(get(s), `${p.slug}: ${s}`).toBeTruthy();
      for (const s of p.see ?? []) expect(slugs, p.slug).toContain(s);
    }
    for (const r of REGIONS) expect(PLACES.some((p) => p.region === r), r).toBe(true);
  });
  it('leaves out no answer about a place that has a name in its question', () => {
    const about = /Ireland|UK|Britain|India|Singapore|Virginia|Germany|Texas|Oregon|Canada|Australia|Spain|Brazil|Nigeria|UAE|Phoenix|Georgia|Querétaro|Loudoun|\bUS\b/;
    for (const a of src.answers.filter((x) => about.test(x.q))) expect(placesOf(a.slug).length, a.slug).toBeGreaterThan(0);
  });
  it('opens with an answer’s plain line, and names a source of that answer', () => {
    for (const [p, html] of bodies) {
      const a = get(p.main);
      expect(text(html), p.slug).toContain(a.plain);
      expect(a.cites).toContain(p.source ?? a.cites[0]);
      expect(html).toContain(`href="${sourceOf(p, src).url.replace(/&/g, '&amp;')}"`);
      expect(html).toContain(`href="/q/${p.main}"`);
    }
  });
  it('has no number that isn’t in an answer, a data file or the converter’s sum', () => {
    for (const [p, html] of bodies) {
      const used = [...new Set([...answersOf(p), ...p.rows.map((r) => r[1]), ...(p.gaps ?? []).map((g) => g[0]), 'world-share'])].map(get);
      const country = files.countries.countries.find((c) => c.name === p.country), home = src.homes!.find((h) => h.country === p.country);
      const grids = files.grids.grids.filter((g) => g.key === p.grid || g.key === 'world');
      const own = lines(toWh(START_SIZE), src.ladder, home ? { ...home, by: '' } : null).find((l) => l.key === 'home')!.big;
      const world = src.ladder.find((r) => r.key === 'all')!.wh / 1e12;
      const known = new Set(nums([
        ...used.flatMap((a) => [a.q, a.plain, a.answer, a.world, a.why ?? '', ...a.dontknow]), src.sources.bd_pjm_states!.quote,
        own, `${START_SIZE.n}`, home ? `${home.kwh.toLocaleString('en-US')} ${home.year}` : (src.ladder.find((r) => r.key === 'homeyear')!.wh / 1000).toLocaleString('en-US'),
        ...grids.map((g) => `${g.gCO2PerKWh} ${g.year}`), country ? nextToWorld({ name: '', twh: country.demandTWh }, world, files.countries.year) : '',
        '1 1,000 billion', // the units' own note
      ].join(' ')));
      const dates = /checked \d+ \w{3} \d{4}/g, counts = /all \d+ sources|draws on \d+ of/g;
      expect(nums(text(html).replace(dates, '').replace(counts, '')).filter((n) => !known.has(n)), p.slug).toEqual([]);
    }
  });
  it('quotes whole sentences of the answers, word for word', () => {
    for (const p of PLACES) for (const [, from, ...starts] of p.rows) {
      const a = get(from), all = [a.plain, a.answer, a.world, a.why ?? '', ...a.dontknow].flatMap(sentencesOf);
      for (const s of starts) expect(all.filter((x) => x.startsWith(s)).length, `${p.slug}: ${s}`).toBe(1);
    }
  });
  it('shows a share only where its answer gives one, with the world’s beside it', () => {
    expect(worldShare(src)).toEqual({ pct: 1.5, text: '1.5%', year: '2024' });
    expect(src.sources.iea_15!.quote).toContain('1.5%');
    for (const [p, html] of bodies) {
      const s = shareOf(p, src);
      expect(html.includes('pc-fig'), p.slug).toBe(!!s);
      if (!s) { const says = text(html).includes('Hum has no figure for data centres’ share of the electricity'); expect(says, p.slug).toBe(p.slug !== 'africa' && p.lead !== 'Electricity'); continue; } // a page that opens with a figure must not say there is none
      expect(s.pct).toBeGreaterThan(0);
      expect(s.pct).toBeLessThan(100);
      expect(html).toContain(`<rect class="pc-dc" width="${s.pct}"`);
      expect(html).toContain(`<b class="num">${s.text}</b>`);
    }
    const of = (slug: string) => shareOf(PLACES.find((p) => p.slug === slug)!, src);
    expect(of('ireland')).toMatchObject({ pct: 23, year: '2025' });
    expect(of('india')).toMatchObject({ pct: 0.84, year: '2024' });
    expect(of('new-mexico')).toMatchObject({ pct: 3, year: '2024' });
  });
  it('says what is missing: gaps from the answers, and what Hum hasn’t checked', () => {
    for (const [p, html] of bodies) {
      const gaps = gapsOf(p, src), known = src.answers.flatMap((a) => a.dontknow);
      expect(gaps.length, p.slug).toBeGreaterThan(0);
      for (const g of gaps) expect(known).toContain(g);
      expect(text(html).includes('Hum hasn’t checked it yet'), p.slug).toBe(notChecked(p, src).length > 0); // no heading over nothing
    }
    const by = (slug: string) => notChecked(PLACES.find((p) => p.slug === slug)!, src);
    expect(by('ireland')).toEqual(['water', 'cuts', 'noise', 'plants', 'clean']);
    expect(by('united-states')).toEqual([]);
    expect(by('spain')).not.toContain('water'); // Hum looked, and says it found nothing
    expect(by('uae')).toContain('water');
  });
  it('is written like the rest, with nothing undefined and nothing the CSP would block', () => {
    for (const [name, html] of Object.entries(pages)) {
      const t = text(html.slice(html.indexOf('<main'), html.indexOf('</main>')));
      expect(html, name).not.toMatch(/undefined|NaN|\[object|\sstyle=|\son[a-z]+="/);
      expect(t, name).not.toMatch(/[A-Za-z]'[A-Za-z]|"|—|CO2|center\b/);
      expect(t, name).toContain(name === 'place.html' ? 'Find your place' : 'neither for nor against');
      expect(html, name).toMatch(/<a href="https:\/\/[^"]+" rel="noopener noreferrer">/);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(ids).size, name).toBe(ids.length);
    }
  });
  it('has its own title, a description that isn’t cut, and its own card', () => {
    const seen = new Set(Object.values(answerPages(src)).map((h) => /<title>([^<]*)</.exec(h)![1]!));
    for (const [name, html] of Object.entries(pages)) {
      const title = /<title>([^<]*)</.exec(html)![1]!, d = /name="description" content="([^"]*)"/.exec(html)![1]!.replace(/&[^;]+;/g, "'");
      expect(seen.has(title), title).toBe(false);
      seen.add(title);
      expect(d.length, `${name}: ${d}`).toBeLessThanOrEqual(160);
      expect(d.length, `${name}: ${d}`).toBeGreaterThan(40);
      expect(d).toMatch(/[.?!]$/);
      expect(html).toContain(`content="https://humearth.org/og/${name.replace('.html', '')}.png"`);
    }
  });
  it('names the states the grid’s own source names', () => {
    const q = src.sources.bd_pjm_states!.quote;
    expect(q.slice(q.indexOf('parts of ') + 9).split(/, | and the /)).toEqual(PJM_STATES);
  });
});

describe('the way in', () => {
  it('is linked from its answers, the neighbours’ page, the sitemap and About', () => {
    const all = answerPages(src), map = sitemapXml(src);
    for (const p of PLACES) {
      for (const s of answersOf(p)) expect(all[`q/${s}.html`], s).toContain(`href="/place/${p.slug}"`);
      expect(nearBody(src)).toContain(`href="/place/${p.slug}"`);
      expect(map).toContain(`<loc>https://humearth.org/place/${p.slug}</loc>`);
      expect(placesBody(src, files)).toContain(`href="/place/${p.slug}"`);
    }
    expect(all['q/flight.html']).not.toContain('href="/place/');
    expect(all['about.html']).toContain('href="/place"');
    expect(map).toContain('<loc>https://humearth.org/place</loc>');
  });
  it('search puts the answer first, then the place’s page', () => {
    for (const [q, slug, page] of [['Germany', 'germany', 'germany'], ['Singapore', 'singapore', 'singapore'], ['Texas', 'texas', 'texas'], ['Brazil', 'brazil', 'brazil'], ['Canada', 'canada', 'canada']] as const) {
      const hits = matches(q, items).map((h) => h.slug ?? h.href);
      expect(hits[0], q).toBe(slug);
      expect(hits.find((h) => h!.startsWith('/')), q).toBe(`/place/${page}`);
    }
    expect(matches('data centres in Germany', items)[0]?.slug).toBe('germany');
    expect(matches('my country', items)[0]?.href).toBe('/place');
  });
});

describe('the filter', () => {
  const f = (q: string) => findPlaces(q, data);
  it('shows everything for nothing typed, and finds places by the names people use', () => {
    expect(f('').slugs).toHaveLength(PLACES.length);
    const want: Record<string, string[]> = {
      ire: ['ireland'], India: ['india'], india: ['india'], indiana: ['indiana', 'pjm'], Dublin: ['ireland'], uk: ['great-britain'], 'the UK': ['great-britain'], Deutschland: ['germany'], espana: ['spain'], Ohio: ['ohio', 'pjm'], 'north carolina': ['north-carolina', 'pjm'], 'New Jersey': ['pjm'], 'W. Virginia': ['pjm'],
      Virginia: ['virginia', 'loudoun-county', 'pjm'], 'northern virginia': ['virginia', 'loudoun-county'], queretaro: ['queretaro'], USA: ['united-states'], dubai: ['uae'], Lagos: ['africa'], Georgia: ['georgia'], Arizona: ['phoenix'], DC: ['pjm'],
    };
    for (const [q, slugs] of Object.entries(want)) expect(f(q).slugs, q).toEqual(slugs);
  });
  it('says when a place is only inside a bigger one', () => {
    for (const [q, name, slug] of [['Kenya', 'Kenya', 'africa'], ['colorado', 'Colorado', 'united-states'], ['Northern Ireland', 'Northern Ireland', 'great-britain'], ['Qatar', 'Qatar', 'uae'], ['Niger', 'Niger', 'africa'], ['Nevada', 'Nevada', 'united-states']]) expect(f(q!), q).toMatchObject({ slugs: [slug], within: name });
  });
  it('knows a country Hum has no answer for, with its electricity from the data', () => {
    expect(data.countries.map((c) => c.name).sort()).toEqual(['Mexico', 'Russia']);
    for (const c of files.countries.countries) expect(f(c.name).country?.twh ?? null, c.name).toBe(data.countries.some((x) => x.name === c.name) ? c.demandTWh : null);
    expect(f('russia')).toMatchObject({ slugs: [], within: null, country: { name: 'Russia' } });
    expect(f('Mexico').slugs).toEqual(['queretaro']);
    expect(f('Mexico').country?.name).toBe('Mexico');
    expect(f('ru').country).toBeNull();
    for (const q of ['Portugal', 'xyz', '???', '<img src=x>']) expect(f(q), q).toEqual({ slugs: [], within: null, country: null });
  });
  it('sets a country next to the world’s data centres', () => {
    expect(nextToWorld({ name: 'France', twh: 480.572 }, 485, 2025)).toBe('All the world’s data centres together use about as much as France uses for everything: 485 TWh, next to 481 TWh (2025).');
    expect(nextToWorld({ name: 'Netherlands', twh: 120.997 }, 485, 2025)).toContain('about 4 times as much as the Netherlands uses');
    expect(nextToWorld({ name: 'Japan', twh: 1027.353 }, 485, 2025)).toContain('about 47% of what Japan uses');
  });
  it('puts the visitor’s own country first, from the browser’s language', () => {
    for (const [langs, slug] of [[['en-IE'], 'ireland'], [['en', 'hi-IN'], 'india'], [['en-NG'], 'africa'], [['es-MX'], 'queretaro'], [['fr-FR', 'en-US'], 'france'], [['pt-PT', 'en-US'], 'united-states'], [['pt-PT'], undefined], [['de'], undefined]] as const) expect(homeFor(data.places, langs)?.slug).toBe(slug);
    const all = data.places.flatMap((p) => p.langs);
    expect(new Set(all).size).toBe(all.length);
  });
  it('opens the front page’s question box: a search that finds no answer, whole enough to send', () => {
    for (const n of [...data.countries.map((c) => c.name), 'Portugal', 'Kenya', 'California', 'Northern Ireland', 'Austria']) {
      const r = find(askToAdd(n), items, [], claimsLike(askToAdd(n)));
      expect(r.near || !r.hits.length, n).toBe(true);
      expect(cleanAsk(askToAdd(n))).toBe(askToAdd(n));
    }
    for (const p of PLACES) { const r = find(askMissing(p.name), items); expect(r.near || !r.hits.length, p.slug).toBe(true); }
  });
});

describe('a letter that starts with a place', () => {
  const d = letterData(src);
  it('takes the place from after the #, and nothing that isn’t a name', () => {
    for (const p of PLACES) if (p.letter) expect(placeFromHash(letterHash(p.letter))).toBe(p.letter);
    expect(placeFromHash('#place=Quer%C3%A9taro%2C+Mexico')).toBe('Querétaro, Mexico');
    for (const bad of ['', '#place=', '#n=3', '#place=%', '#place=<b>x</b>', '#place=https%3A%2F%2Fevil.example', '#place=5%20Main%20Street']) expect(placeFromHash(bad), bad).toBe('');
    expect(placeFromHash(`#place=${'a'.repeat(300)}`).length).toBeLessThanOrEqual(80);
  });
  it('ticks what Hum has a fact on there, and always at least two things', () => {
    expect(aboutFor('council', 'Ireland', d)).toEqual(['electricity', 'bills']);
    expect(aboutFor('council', 'Germany', d)).toEqual(['electricity', 'water']);
    expect(aboutFor('council', 'Phoenix, Arizona', d)).toEqual(['water', 'noise']);
    expect(aboutFor('power', 'Ireland', d)).toEqual(['bills', 'grid']);
    expect(aboutFor('council', 'Springfield', d)).toEqual(START_ABOUT.council);
    for (const p of PLACES) for (const to of ['council', 'power'] as const) for (const k of aboutFor(to, p.letter ?? '', d)) expect(TOPICS[to].some((t) => t.key === k)).toBe(true);
  });
  it('keeps the page’s promise: facts about the place are in the letter', () => {
    for (const p of PLACES) {
      const local = !!p.letter && hasLocalFacts(p.letter, d), html = placeBody(p, src, files);
      expect(html.includes('and facts about'), p.slug).toBe(local);
      if (!local) continue;
      const about = aboutFor('council', p.letter!, d);
      expect(factsFor({ to: 'council', about, place: p.letter }, d).some((f) => placesOf(f.url.split('/q/')[1]!).length > 0), p.slug).toBe(true);
      expect(letter({ to: 'council', about, place: p.letter }, d).subject).toBe(`Questions about the data centre planned in ${p.letter}`);
    }
    expect(placeId('Tbilisi, Georgia')).toBe(''); // a country too
    expect(placeId('Atlanta, Georgia, USA')).toBe('georgia');
  });
});
