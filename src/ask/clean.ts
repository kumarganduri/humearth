// A question search couldn't answer, made safe to keep. Pure: the browser shows the visitor exactly this text
// before anything is sent, and functions/api/ask.ts runs it again on what arrives (never trusting the browser).
//
//   typed text ──► cut to RAW_MAX ──► drop words that are emails, @handles or web addresses
//              ──► drop runs of 7+ digits (phone, card or ID numbers) ──► at most ASK_MAX characters
//
// It tries; it can't catch everything (a name is just words), and the site says so. Every pattern here takes
// the text in one pass: one that starts again at each character let 4,000 "@" freeze a tab for 19 seconds.

export const ASK_MAX = 120;
/** Questions are kept this long, then Cloudflare deletes them. */
export const ASK_TTL_DAYS = 90;
/** Nothing past this is even looked at. */
const RAW_MAX = 300;

/** At most `max` characters, ending on a whole word where there is one. */
function cut(s: string, max: number): string {
  if (s.length <= max) return s;
  const t = s.slice(0, max);
  const space = t.lastIndexOf(' ');
  return t.slice(0, space > max * 0.6 ? space : max);
}

const KNOWN_ENDING = /^(?:com|org|net|io|ai|co|uk|de|fr|in|gov|edu|xyz|app|dev|info|biz|eu)$/i;

/** "example.com", or any "name.ending" with a path after it. Not "1.5", "U.S." or "St.Louis/Missouri". */
function isHost(name: string, next: string): boolean {
  const labels = name.split('.').filter(Boolean);
  const ending = labels[labels.length - 1] ?? '';
  if (ending === 'In') return false; // "energy.In 2030": a missing space, not India's web ending
  return labels.length > 1 && (KNOWN_ENDING.test(ending) || (next === '/' && /^[a-z]{2,24}$/.test(ending)));
}

/** One word without the address in it, if it has one. */
function withoutAddress(word: string): string {
  if (word.length > 1 && word.includes('@')) return ''; // an email or a handle
  const start = word.search(/\bhttps?:\/\/|\bwww\./i);
  if (start >= 0) return word.slice(0, start);
  if (word.includes('://')) return '';
  for (const m of word.matchAll(/[A-Za-z0-9_\u00c0-\u024f.-]+/g)) {
    if (isHost(m[0], word.charAt(m.index + m[0].length))) return word.slice(0, m.index);
  }
  return word;
}

/** Two years ("2025/2026", "2024-2030"), in our digits or Arabic ones: eight digits, but not a phone number. */
function isYears(run: string): boolean {
  const ascii = run.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 15));
  return /^\D*(?:19|20)\d\d ?[/-] ?(?:19|20)\d\d\D*$/.test(ascii);
}

/** "1,000,000,000" or India's "1,00,00,000". Card and phone numbers joined by commas don't group like that. */
const isGrouped = (run: string) => /^(?:\p{Nd}{1,3}(?:,\p{Nd}{3})+|\p{Nd}{1,2}(?:,\p{Nd}{2})*,\p{Nd}{3})$/u.test(run);

export function cleanAsk(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const text = cut(cut(raw, RAW_MAX).normalize('NFKC'), RAW_MAX) // one character can become 18 here, so cut again
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ');
  const s = text
    .split(/\s+/)
    .map(withoutAddress)
    .filter(Boolean)
    .join(' ')
    .replace(/[\p{Nd} ()+./-]+/gu, (run) => ((run.match(/\p{Nd}/gu) ?? []).length >= 7 && !isYears(run) ? ' ' : run))
    .replace(/\p{Nd}+(?:[,_]\p{Nd}+)+/gu, (run) => ((run.match(/\p{Nd}/gu) ?? []).length >= 7 && !isGrouped(run) ? ' ' : run))
    .replace(/ +/g, ' ')
    .trim();
  return s.length >= 3 ? cut(s, ASK_MAX).trimEnd() : '';
}
