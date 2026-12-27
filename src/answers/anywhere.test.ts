import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { anywhereBody, buttonAddress, buttonSource, BUTTON_NAME, DEMO, demoHref } from './anywhere';
import { browserOf } from './pure';
import { read, readData, READ_MAX, READ_MIN, textFromHash } from './read';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;

/* A page small enough to write by hand: just what the button's code looks at. e2e/anywhere.spec.ts runs it on real ones. */
type N = { nodeType: number; data?: string; localName?: string; display?: string; role?: string; childNodes: N[]; matches(sel: string): boolean };
const INLINE = ['a', 'b', 'em', 'span'];
const el = (name: string, kids: (N | string)[] = [], o: { display?: string; role?: string } = {}): N => ({
  nodeType: 1, localName: name, display: o.display ?? (INLINE.includes(name) ? 'inline' : 'block'), role: o.role,
  childNodes: kids.map((k) => (typeof k === 'string' ? { nodeType: 3, data: k, childNodes: [], matches: () => false } : k)),
  matches: (sel) => sel.split(',').some((s) => s === name || s === `[role=${o.role}]`),
});
const all = (n: N): N[] => [n, ...n.childNodes.flatMap(all)];

/** Presses the bookmark on a page, and says what address it opened, where, and what it told the visitor. */
function press(body: N, o: { selected?: string; noTabs?: boolean; code?: string } = {}) {
  const links: { href: string; rel: string; in: string }[] = [], alert = vi.fn();
  const page = (name: string) => ({ body, querySelectorAll: (sel: string) => all(body).filter((n) => n.matches(sel)), createElement: () => { const a = { href: '', rel: '', click: () => links.push({ href: a.href, rel: a.rel, in: name }) }; return a; } });
  const code = o.code ?? decodeURIComponent(buttonAddress().slice('javascript:'.length));
  new Function('document', 'getSelection', 'getComputedStyle', 'open', 'alert', code)(page('news page'), () => o.selected ?? '', (n: N) => ({ display: n.display, visibility: 'visible' }), () => (o.noTabs ? null : { document: page('new tab') }), alert);
  const at = links[0]?.href;
  return { links, alert, sent: at ? textFromHash(at.slice(at.indexOf('#'))) : null };
}
const long = 'The council will vote on the plan next week, and residents say they want more time to read it. '.repeat(3).trim();

describe('the Hum button', () => {
  it('sends the story without the menus, forms and hidden parts around it', () => {
    const page = el('body', [el('nav', ['Home News Sport']), el('article', [el('header', [el('h1', ['A big ', el('em', ['data centre'])])]), el('p', [long]), el('aside', ['Read this too']), el('p', ['It will draw', '\n   300 MW', el('span', [', they say']), '.']), el('p', ['Secret'], { display: 'none' }), el('form', ['Your email']), el('script', ['track()']), el('div', ['One', el('br'), el('br'), 'Two'])]), el('footer', ['Contact us'])]);
    expect(press(page).sent).toEqual({ text: ['A big data centre', long, 'It will draw 300 MW, they say.', 'One', 'Two'].join('\n\n'), cut: false });
  });
  it('takes the longest article, then the main part, then the whole page', () => {
    expect(press(el('body', [el('article', ['A short card about something else']), el('article', [long])])).sent!.text).toBe(long);
    expect(press(el('body', [el('article', ['A short card']), el('div', [el('p', [long])], { role: 'main' })])).sent!.text).toBe(long);
    expect(press(el('body', [el('nav', ['Menu']), el('div', [long]), el('footer', ['Contact'])])).sent!.text).toBe(long);
  });
  it('takes the selection instead, if it is a sentence or more', () => {
    const page = el('body', [el('article', [long])]);
    expect(press(page, { selected: 'AI will use  all the water.\nSo they say.' }).sent!.text).toBe('AI will use all the water.\n\nSo they say.');
    expect(press(page, { selected: 'council' }).sent!.text).toBe(long); // a word left selected by accident
  });
  it('goes to Hum from inside the empty tab, or from this one if no tab may open, and never says which site it was', () => {
    const page = el('body', [el('article', [long])]);
    expect(press(page).links).toEqual([{ href: `https://humearth.org/read#t=${encodeURIComponent(long)}`, rel: 'noreferrer', in: 'new tab' }]);
    expect(press(page, { noTabs: true }).links[0]!.in).toBe('news page');
  });
  it('says so when there is nothing to read', () => {
    const r = press(el('body', [el('nav', ['Home'])]));
    expect(r.links).toEqual([]);
    expect(r.alert).toHaveBeenCalledWith(expect.stringContaining('Select the text'));
  });
  it('cuts a very long story at the end of a sentence, and says it did', () => {
    const { sent } = press(el('body', [el('article', ['It costs $1.5 bn. “Too much!” they said. '.repeat(2000)])]));
    expect(sent!.cut).toBe(true);
    expect(sent!.text.length).toBeLessThanOrEqual(READ_MAX);
    expect(sent!.text.length).toBeGreaterThan(READ_MAX - 60);
    expect(sent!.text).toMatch(/( bn\.|said\.|much!”)$/);
  });
  it('cuts at a word if there are no sentences, and never in the middle of a letter', () => {
    expect(press(el('body', [el('article', ['megawatt '.repeat(9000)])])).sent!.text).toMatch(/ megawatt$/);
    const { sent } = press(el('body', [el('article', [`a${'🌍'.repeat(READ_MAX)}`])]));
    expect(sent!.text).not.toMatch(/\p{Cs}|\ufffd/u);
  });
});

describe('the code people can check', () => {
  const address = buttonAddress();
  it('is what the bookmark runs: only comments and line breaks are gone', () => {
    const lines = buttonSource().split('\n').map((l) => l.trim());
    expect(decodeURIComponent(address.replace(/^javascript:/, ''))).toBe(lines.filter((l) => l && !l.startsWith('//')).join(' '));
    for (const l of lines) expect(l.startsWith('//') || !/(^|[^:'])\/\/ /.test(l), l).toBe(true); // a comment after code would swallow the rest
    const page = el('body', [el('article', [long])]);
    expect(press(page, { code: buttonSource() }).links).toEqual(press(page).links);
  });
  it('loads and stores nothing, and leaves no placeholder', () => {
    const code = buttonSource();
    expect(code).not.toMatch(/fetch|XMLHttp|sendBeacon|import|eval|Function|innerHTML|\.src|cookie|Storage|postMessage|createElement\('(?!a')|\{(READ|MAX|MIN)\}|\(\?<[=!]/);
    expect(code).toContain(`READ = 'https://humearth.org/read', MAX = ${READ_MAX}, ENOUGH = ${READ_MIN};`);
    expect(address).not.toMatch(/[\s"<>#]/);
    expect(buttonSource('http://127.0.0.1:4196')).toContain("READ = 'http://127.0.0.1:4196/read'");
  });
});

describe('/anywhere', () => {
  const html = anywhereBody();
  it('reads with scripts off, and keeps to the site’s rules', () => {
    for (const b of ['chrome', 'firefox', 'safari', 'iphone', 'android']) expect(html).toContain(`<details id="how-${b}">`);
    expect(html).toContain(`>${BUTTON_NAME}</a>`);
    expect(html).not.toMatch(/\sstyle=|\son[a-z]+=|<script|undefined|—/);
  });
  it('the made-up story gets a note for each thing it shows', () => {
    const d = readData(src), r = read(textFromHash(demoHref().slice('/read'.length))!.text, d);
    expect(r.paragraphs.map((p) => p.text)).toEqual(DEMO);
    expect(r.count.claim).toBeGreaterThanOrEqual(2);
    expect(r.count.size).toBe(1);
  });
  it('knows which instructions to open first', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';
    expect(browserOf(mac)).toBe('safari');
    expect(browserOf(mac, 5)).toBe('iphone'); // an iPad
    expect(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1', 5)).toBe('iphone');
    expect(browserOf('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', 5)).toBe('android');
    expect(browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0')).toBe('firefox');
    for (const more of ['', ' Edg/143.0.0.0']) expect(browserOf(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36${more}`)).toBe('chrome');
  });
});
