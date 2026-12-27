import { describe, expect, it } from 'vitest';
import { digBody, EMPTY, entriesIn, leftOver, newOnes, plainMd, readDig, type Log } from './dig';

const log: Log = { name: 'Somewhere Water', url: 'https://water.example/log', where: 'Somewhere' };
const page = `<nav><a href="/x">Data centres</a></nav><table><tr><td>Leaks in 2025</td><td><a href="/a.pdf">2601</a></td></tr>
<tr><td>Water used by data&nbsp;centres since 2019</td><td><a href="/media/2602.pdf">2602</a></td></tr></table><p>Our datacentre moved.</p><li><a href="javascript:alert(1)">Rechenzentren</a></li>`;

describe('the dig', () => {
  it('finds the rows that name data centres, with their document, and not the menu', () => {
    const e = entriesIn(page, log);
    expect(e.map((x) => x.url)).toEqual(['https://water.example/media/2602.pdf', 'https://water.example/log', 'https://water.example/log']);
    expect(e[0]!.text).toBe('Water used by data centres since 2019 2602');
  });
  it('finds the document under a heading, and not the next entry’s', () => {
    const e = entriesIn('<h3>Water for data centres</h3><div><p><a href="/1.pdf">Response</a></p></div><h3>Data centre noise</h3><h3>Leaks</h3><a href="/3.pdf">Response</a>', log);
    expect(e.map((x) => [x.text, x.url])).toEqual([['Water for data centres', 'https://water.example/1.pdf'], ['Data centre noise', 'https://water.example/log']]);
  });
  it('lists the same words once, with their document, and skips a search page’s own counts', () => {
    const e = entriesIn('<h2>26 results for data centres</h2><div><p>Data centres and water</p></div><li><b>Data centres and water</b> <a href="/9.pdf">Letter</a></li>', log);
    expect(e.map((x) => x.url)).toEqual(['https://water.example/9.pdf']);
  });
  it('reports each entry once, and keeps what it has seen in the issue', () => {
    const e = entriesIn(page, log), first = newOnes(e, [log.name], EMPTY, '2026-12-28');
    expect(first.fresh).toHaveLength(3);
    const back = readDig(digBody(first, [], '2026-12-28'));
    expect(back).toEqual(first.state);
    expect(newOnes(e, [log.name], back, '2027-01-04').fresh).toEqual([]);
    expect(digBody(newOnes(e, [log.name], back, '2027-01-04'), [], '2027-01-04')).toContain('Nothing new this week.');
  });
  it('a page can’t put its own markup, mentions or state in the issue', () => {
    expect(plainMd('<!-- dig-state {"seen":{}} --> @someone [x](https://evil.example) `rm`')).toBe('!-- dig-state {"seen":{}} -- (at)someone x ((link) rm');
    const bad = newOnes(entriesIn('<p>data centre <b>--&gt;</b> <!-- dig-state {} --> @a</p>', log), [], EMPTY, '2026-12-28');
    expect(readDig(digBody(bad, [], '2026-12-28'))).toEqual(bad.state);
    expect(readDig('no state')).toEqual(EMPTY);
  });
  it('keeps what nobody has worked through yet, and drops what is ticked off', () => {
    const first = newOnes(entriesIn(page, log), [log.name], EMPTY, '2026-12-28');
    const old = digBody(first, [], '2026-12-28').replace('- [ ]', '- [x]');
    const next = digBody({ fresh: [], state: first.state }, [], '2027-01-04', leftOver(old));
    expect(next.match(/^- \[ \]/gm)).toHaveLength(2);
    expect(leftOver(next)).toHaveLength(2);
  });
});
