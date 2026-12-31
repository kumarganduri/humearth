// The words and numbers in a spreadsheet (.xlsx), as text a quote can be looked for in: one line a row, cells in order,
// parted by a space. Public bodies often answer a request with one. A number with decimals is written the way Excel's
// usual format shows it (103,850.03), a whole number as it is. Only values are read: formulas, macros and links never are.
//
//   .xlsx = a zip ──> xl/sharedStrings.xml (the words) + xl/worksheets/*.xml (the cells) ──> rows ──> text

import { inflateRawSync } from 'node:zlib';

const MAX_PART = 30_000_000; // unpacked: a file made to blow up stops here

/** The files in a zip whose names `want` accepts. Throws on anything that isn't a plain zip. */
export function unzip(bytes: Uint8Array, want: (name: string) => boolean): Map<string, string> {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error('not a spreadsheet file');
  const out = new Map<string, string>();
  for (let i = 0, at = b.readUInt32LE(end + 16); i < b.readUInt16LE(end + 10); i++) {
    if (b.readUInt32LE(at) !== 0x02014b50) throw new Error('a damaged spreadsheet file');
    const how = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), n = b.readUInt16LE(at + 28), local = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + n);
    if (want(name)) {
      const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28), body = b.subarray(from, from + size);
      out.set(name, (how === 0 ? body : inflateRawSync(body, { maxOutputLength: MAX_PART })).toString('utf8'));
    }
    at += 46 + n + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  return out;
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) => xml.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, '').replace(/<[^>]+>/g, '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d, x, w) => (d ? String.fromCodePoint(Number(d)) : x ? String.fromCodePoint(parseInt(x, 16)) : (ENT[w as string] ?? m)));
const shown = (v: string) => { const n = Number(v); return Number.isFinite(n) && !Number.isInteger(n) ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v; };

export function sheetText(bytes: Uint8Array): string {
  const parts = unzip(bytes, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const words = [...(parts.get('xl/sharedStrings.xml') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => plain(m[1]!));
  const sheets = [...parts].filter(([n]) => n !== 'xl/sharedStrings.xml').sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  if (!sheets.length) throw new Error('no sheets in this file');
  return sheets.map(([, xml]) => [...xml.matchAll(/<row[\s>][\s\S]*?<\/row>/g)].map((r) => [...r[0].matchAll(/<c([^>]*?)>([\s\S]*?)<\/c>/g)].map(([, how, cell]) => {
    if (/t="inlineStr"/.test(how!)) return plain(cell!);
    const v = /<v>([\s\S]*?)<\/v>/.exec(cell!)?.[1]; if (v === undefined) return '';
    return /t="s"/.test(how!) ? (words[Number(v)] ?? '') : /t="(?:str|e|b)"/.test(how!) ? plain(v) : shown(v);
  }).filter(Boolean).join(' ')).filter(Boolean).join('\n')).join('\n');
}
