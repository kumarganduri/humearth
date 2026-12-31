import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { matchQuote } from './freshness';
import { sheetText } from './sheet';

/** A small real zip, made here so no spreadsheet has to be kept in the repository. */
function zip(files: Record<string, string>, packed = true): Uint8Array {
  const locals: Buffer[] = [], dir: Buffer[] = []; let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), body = packed ? deflateRawSync(raw) : raw, n = Buffer.from(name), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(packed ? 8 : 0, 8); l.writeUInt32LE(body.length, 18); l.writeUInt32LE(raw.length, 22); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(packed ? 8 : 0, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    locals.push(l, n, body); dir.push(c, n); at += 30 + n.length + body.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(Object.keys(files).length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...locals, d, e]));
}
const FILE = {
  'xl/sharedStrings.xml': '<sst><si><t>Total Water Consumption (m3):</t></si><si><r><t>Data Centre 25 </t></r><r><t>&amp; car park</t></r></si></sst>',
  'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>101476.13398</v></c><c r="C1"><f>SUM(C2:C9)</f><v>103850.03095</v></c><c r="D1" s="2"/></row></sheetData></worksheet>',
  'xl/worksheets/sheet2.xml': '<worksheet><sheetData><row r="1"><c t="s"><v>1</v></c><c t="inlineStr"><is><t>Manchester</t></is></c><c><v>2026</v></c><c><v>0</v></c></row></sheetData></worksheet>',
};

describe('the words and numbers in a spreadsheet', () => {
  it('one line a row, numbers as Excel shows them, whole numbers as they are', () => {
    for (const packed of [true, false]) expect(sheetText(zip(FILE, packed))).toBe('Total Water Consumption (m3): 101,476.13 103,850.03\nData Centre 25 & car park Manchester 2026 0');
  });
  it('the weekly check finds a quoted row, and sees when its figure changed', () => {
    const t = sheetText(zip(FILE));
    expect(matchQuote(t, 'Total Water Consumption (m3): 101,476.13 103,850.03')).toBe('found');
    expect(matchQuote(t, 'Total Water Consumption (m3): 101,476.13 146,073.67')).not.toBe('found');
  });
  it('something that isn’t a spreadsheet says so', () => {
    expect(() => sheetText(new TextEncoder().encode('<html>Not here</html>'))).toThrow('not a spreadsheet');
    expect(() => sheetText(zip({ 'word/document.xml': '<w/>' }))).toThrow('no sheets');
  });
});
