import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { AnswersSource } from '../answers/types';
import { answerCardSvg } from '../answers/og';
import { answerPage } from '../answers/render';
import { ALPHABET, codeOf, near, shown, tidy, valid } from './code';
import { auditLots, heir, numbersOf, openLots, stands, stateOf, update, type Answers, type Lot } from './ledger';
import { badgeSvg, codeBody, lotBody, moved, recallsXml } from './page';
import { onRequestGet } from '../../functions/n/[code]';
import { routeFor } from './route';
import { look, sayLot, scan } from './scan';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource, real = JSON.parse(readFileSync('data/lots.json', 'utf8')) as Lot[];
const lot = (slug: string, open = true) => real.find((l) => l.slug === slug && !l.to === open)!;

describe('a code', () => {
  it('one wrong character is never another code: every one, in every place, of every lot', () => {
    for (const { code } of real) { expect(valid(code)).toBe(true); for (let i = 0; i < 6; i++) for (const c of ALPHABET) if (c !== code[i]) expect(valid(code.slice(0, i) + c + code.slice(i + 1)), `${code} ${i} ${c}`).toBe(false); }
  });
  it('nor are any two characters swapped, next to each other or not', () => {
    for (const { code } of real) for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { if (code[i] === code[j]) continue; const c = [...code]; [c[i], c[j]] = [c[j]!, c[i]!]; expect(valid(c.join('')), `${code} ${i} ${j}`).toBe(false); }
  });
  it('the weights are what makes that true: all different, and none is 1 or 0', () => { // proves it for all 33 million, not only these
    const w = [1, 2, 3, 4, 5].map((k) => codeOf('0'.repeat(7)).length && ALPHABET.indexOf([...ALPHABET].find((c) => valid(`${'0'.repeat(k - 1)}1${'0'.repeat(5 - k)}${c}`))!)); expect(new Set([...w, 1, 0]).size).toBe(7);
  });
  it('is read however people write it', () => {
    const c = lot('ireland').code; for (const t of [c, c.toLowerCase(), shown(c), ` ${c.slice(0, 3)} ${c.slice(3)} `, shown(c).replace('-', '–'), c.replaceAll('0', 'O').replaceAll('1', 'l')]) expect(tidy(t), t).toBe(c);
    for (const t of ['', '7K4', '7K4-9MQ1', '7K4_9MQ', 'éééééé', '<b>abc']) expect(tidy(t), t).toBeNull();
  });
  it('offers what a slip could have been', () => { const c = lot('ireland').code, slip = `${c.slice(0, 5)}${c[5] === 'Z' ? 'Y' : 'Z'}`; expect(near(slip, real.map((l) => l.code))).toContain(c); });
});

describe('the ledger', () => {
  const a = (over: object = {}) => ({ slug: 'x', q: 'How much?', result: 'About 5%', plain: 'It is 5%, a twentieth.', ...over }), S = (answers: object[], corrections: object[] = []) => ({ answers, corrections }) as unknown as Answers;
  it('new words, same number: the same lot', async () => {
    const one = await update([], S([a()]), '2027-01-01'), two = await update(one, S([a({ plain: 'A twentieth: 5%.', result: 'Around 5%' })]), '2027-02-01');
    expect(two).toEqual(one);
  });
  it('a new number or a new verdict: a new lot, and the old one keeps its words', async () => {
    const one = await update([], S([a()]), '2027-01-01'), two = await update(one, S([a({ result: 'About 6%', plain: 'It is 6%.' })]), '2027-02-01');
    expect(two).toHaveLength(2); expect(two[0]).toMatchObject({ code: one[0]!.code, to: '2027-02-01', end: 'changed', result: 'About 5%' });
    expect(stateOf(two[0]!, two)).toBe('changed'); expect(heir(two[0]!, two)!.result).toBe('About 6%');
  });
  it('knows a recall from a change: only a correction published while the lot was open', async () => {
    const one = await update([], S([a()]), '2027-01-01'), next = a({ result: 'About 9%', plain: '9%.' });
    expect((await update(one, S([next], [{ slug: 'x', date: '2027-02-01', text: 'It said 5%.' }]), '2027-02-01'))[0]).toMatchObject({ end: 'wrong', note: 'It said 5%.' });
    // A mistake elsewhere on the page doesn’t recall a number that was right.
    const other = (await update(one, S([next], [{ slug: 'x', date: '2027-02-01', text: 'Another line was wrong.', numberStood: true }]), '2027-02-01'))[0]!; expect(other.end).toBe('changed'); expect(other.note).toBeUndefined();
    for (const c of [{ slug: 'x', date: '2026-12-01', text: 'old' }, { slug: 'y', date: '2027-02-01', text: 'another' }]) expect((await update(one, S([next], [c]), '2027-02-01'))[0]!.end, c.text).toBe('changed');
  });
  it('a number that only gained company still holds: no false alarm', async () => {
    const one = await update([], S([a()]), '2027-01-01'), two = await update(one, S([a({ plain: 'It is 5%, up from 3% in 2020.' })]), '2027-02-01');
    expect(two).toHaveLength(2); expect(stateOf(two[0]!, two)).toBe('holds');
  });
  it('a number that comes back gets a new code, and one that goes is taken down', async () => {
    let l = await update([], S([a()]), '2027-01-01'); l = await update(l, S([a({ result: '6%', plain: '6%' })]), '2027-02-01'); l = await update(l, S([a()]), '2027-03-01');
    expect(new Set(l.map((x) => x.code)).size).toBe(3);
    l = await update(l, S([]), '2027-04-01'); expect(stateOf(l[2]!, l)).toBe('gone'); expect(heir(l[2]!, l)).toBeNull();
  });
  it('gives the same ledger for the same input, and never touches the one it was given', async () => {
    const before = JSON.stringify(real); expect(await update(real, src, '2099-01-01')).toEqual(real); expect(JSON.stringify(real)).toBe(before);
  });
  it('stops a release that would lose a code people have, or change what it stands for', () => {
    expect(auditLots(real, src, real)).toEqual([]);
    const spoil = (f: (l: Lot[]) => void) => { const l = structuredClone(real); f(l); return auditLots(l, src, real).join(); };
    expect(spoil((l) => { l.splice(3, 1); })).toContain('published, and missing here');
    expect(spoil((l) => { const x = l.find((y) => y.to)!; x.result = 'About 99%'; })).toContain('no longer stands for');
    expect(spoil((l) => { delete l.find((y) => y.end === 'wrong')!.end; })).toContain('without a reason');
    expect(spoil((l) => { l.find((y) => y.end === 'wrong')!.end = 'changed'; })).toContain('was closed on'); // hushing up a recall
    expect(spoil((l) => { l.push({ ...l[0]! }); })).toContain('given out twice');
    expect(auditLots(real, { ...src, answers: [...src.answers, { ...src.answers[0]!, slug: 'new-one' }] }).join()).toContain('has no lot');
    expect(auditLots(real, { ...src, answers: src.answers.map((x, i) => (i ? x : { ...x, result: 'About 123456' })) }).join()).toContain('its lot didn’t');
  });
  it('starts with real history: over 100 lots, and Hum’s own mistakes among them', () => {
    expect(real.length).toBeGreaterThan(100); expect(real.filter((l) => l.end === 'wrong').length).toBeGreaterThanOrEqual(5);
    for (const l of real) if (l.end === 'wrong') expect(l.note, l.code).toBeTruthy();
    expect(openLots(real).size).toBe(src.answers.length);
  });
});

describe('a whole text', () => {
  const ie = lot('ireland'), es = lot('spain', false), S = (t: string) => scan(t, real);
  it('finds every code however it is written, and says what each is today', () => {
    const r = S(`Ireland’s data centres use 23% (Hum ${shown(ie.code)}). In Spain it is 2.4%: humearth.org/n/${es.code.toLowerCase()}.`);
    expect(r.map((s) => s.kind === 'lot' && s.state)).toEqual(['holds', 'wrong']);
  });
  it('sees a false number wearing a real code', () => {
    for (const t of [`They use 40% of the power, says Hum ${shown(ie.code)}.`, `They use 40% of the power. (Hum ${shown(ie.code)})`, `(Hum ${shown(ie.code)}) They use 23%? No, it’s 23. But 40% [humearth.org/n/${ie.code}]`]) expect(S(t).some((s) => s.kind === 'lot' && s.odd?.includes('40')), t).toBe(true);
  });
  it('doesn’t cry wolf: the right number, a rounded word, a year, or no number at all', () => {
    for (const t of [`About 23% in 2025 (Hum ${shown(ie.code)})`, `Up from 5% in 2015. Hum ${shown(ie.code)}`, `In 2027 we looked again (Hum ${shown(ie.code)})`, `Read more: Hum ${shown(ie.code)}`, `Costs rose 80%. Data centres use 23% (Hum ${shown(ie.code)}). Then 7 more came.`]) { const s = S(t)[0]!; expect(s.kind === 'lot' && s.odd, t).toBeUndefined(); }
  });
  it('leaves other people’s codes and ordinary words alone', () => { for (const t of ['The hum should stop at COP-26 on a 747-400.', 'We hum people-things all day. Hum lot of noise.', 'Order 5AM-07D today', '']) expect(S(t), t).toEqual([]); });
  it('says a slip is a slip, and a made-up code is made up', () => {
    const slip = `${ie.code.slice(0, 5)}${ie.code[5] === 'Z' ? 'Y' : 'Z'}`; expect(S(`23% (Hum ${slip})`)[0]).toMatchObject({ kind: 'slip' });
    let free = ''; for (let i = 1; !free || real.some((l) => l.code === free); i++) free = codeOf(i.toString(16).padStart(7, '0')); expect(look(free, real)).toMatchObject({ kind: 'unknown' });
  });
  it('stays quick on a text made to be slow', () => { const t = performance.now(); scan('Hum 7K4 9MQ '.repeat(3000), real); scan(`${'a. '.repeat(13000)}Hum ${ie.code}`, real); expect(performance.now() - t).toBeLessThan(1500); });
  it('speaks plainly', () => expect(sayLot(es, 'wrong', heir(es, real))).toMatch(/^XRPM57|^XRP-M57 stands for: .* RECALLED: Hum was wrong\. From /));
});

describe('what goes out', () => {
  const coded = { ...src, codes: Object.fromEntries([...openLots(real)].map(([s, l]) => [s, l.code])) }, a = src.answers.find((x) => x.slug === 'ireland')!, c = lot('ireland').code;
  it('every copy of an answer carries its code: page, link, citation, picture', () => {
    const h = answerPage(a, coded); expect(h).toContain(`data-lot="${c}"`); expect(h).toContain(`/q/ireland#n-${c.toLowerCase()}"`); expect(h).toContain(`number code Hum ${shown(c)}`);
    for (const x of src.answers) expect(answerCardSvg(x, coded.codes[x.slug])).toContain(`Hum ${shown(coded.codes[x.slug]!)}`);
  });
  it('the picture shows the number itself, needs nothing from outside, and turns when the number does', () => {
    for (const l of real) { const s = badgeSvg(l, real); expect(s).not.toMatch(/<script|<style|href=|url\(|<image/); expect(s).toContain(shown(l.code)); }
    expect(badgeSvg(lot('spain', false), real)).toContain('Recalled'); expect(badgeSvg(lot('ireland'), real)).toContain('23%');
  });
  it('a code’s page starts with what it stands for, and warns about a different number beside it', () => { const h = lotBody(lot('spain', false), real); expect(h.indexOf('stands for')).toBeLessThan(h.indexOf('The number now')); expect(h).toContain('isn’t Hum’s, whatever the code says'); });
  it('the feed has every recall', () => { const x = recallsXml(real); for (const l of moved(real)) expect(x).toContain(`/n/${l.code.toLowerCase()}`); expect(codeBody(real)).toContain(`Recalled (${real.filter((l) => l.end === 'wrong').length})`); });
  it('sends every way of typing an address to one page', () => {
    const p = c.toLowerCase(); expect(routeFor(p)).toBeNull(); expect(routeFor(`${p}.svg`)).toBeNull();
    for (const t of [c, shown(c), `${shown(c)}.html`, `%20${c}`]) expect(routeFor(t), t).toBe(`/n/${p}`);
    expect(routeFor(`${c}.svg`)).toBe(`/n/${p}.svg`); expect(routeFor('nonsense')).toBe('/code'); expect(routeFor('%E0%A4%A')).toBe('/code');
    expect(routeFor(`${c.slice(0, 5)}${c[5] === 'Z' ? 'Y' : 'Z'}`)).toMatch(/^\/code#/); expect(routeFor('//evil.example')).toBe('/code');
  });
  it('the server does it too, and leaves real pages alone', async () => {
    const ask = async (code: string) => onRequestGet({ request: new Request(`https://humearth.org/n/${encodeURIComponent(code)}`), params: { code }, next: async () => new Response('the page') });
    const r = await ask(shown(c)); expect(r.status).toBe(302); expect(r.headers.get('location')).toBe(`https://humearth.org/n/${c.toLowerCase()}`);
    expect(await (await ask(c.toLowerCase())).text()).toBe('the page');
    for (const odd of ['//evil.example', 'https://evil.example', '..%2f..', '']) expect(new URL((await ask(odd)).headers.get('location')!).host, odd).toBe('humearth.org');
  });
  it('two codes in one text: the digits of one are never read as numbers beside the other', () => {
    const l = lot('ireland'), r = scan(`Data centres used 23% of Ireland’s electricity (Hum ${shown(l.code)}), Spain’s was recalled, Hum ${shown(lot('spain', false).code)}.`, real);
    expect(r).toHaveLength(2); expect(r[0]).not.toHaveProperty('odd');
  });
  it('no source file is hidden from git by a rule meant for built pages', () => {
    const hidden = execFileSync('git', ['ls-files', '--others', '--ignored', '--exclude-standard', '--', 'functions', 'src', 'scripts', 'e2e', 'docs', 'data'], { encoding: 'utf8' }).split('\n').filter((f) => f && !/\.generated\.html$|\.DS_Store$/.test(f));
    expect(hidden).toEqual([]);
  });
  it('numbers are read as people write them', () => { expect(numbersOf('1,200 MW, 0.3% and 1\u00a0200')).toEqual(['0.3', '1200']); expect(stands({ slug: 'a', result: '1,200', plain: '' })).toBe(stands({ slug: 'a', result: '1200', plain: '' })); });
});
