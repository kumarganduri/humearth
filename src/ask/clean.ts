// A question search couldn't answer, made safe to keep. Pure: the browser shows the visitor exactly this text
// before anything is sent, and functions/api/ask.ts runs it again on what arrives (never trusting the browser).
//
//   typed text ──► drop emails, web addresses, @handles and long digit runs (phone or card numbers)
//              ──► spaces evened out ──► at most ASK_MAX characters

export const ASK_MAX = 120;
/** Questions are kept this long, then Cloudflare deletes them. */
export const ASK_TTL_DAYS = 90;

export function cleanAsk(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const s = raw
    .normalize('NFKC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
    .replace(/\S+@\S+\.\S+/g, ' ') // emails
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, ' ') // web addresses
    .replace(/\b[\w-]+\.(?:com|org|net|io|ai|co|uk|de|fr|in|gov|edu)(?:\/\S*)?\b/gi, ' ') // bare domains
    .replace(/(^|\s)@\w+/g, ' ') // handles
    .replace(/\+?\d[\d\s().-]{5,}\d/g, (m) => ((m.match(/\d/g) ?? []).length >= 7 ? ' ' : m)) // 7+ digits: phone, card or ID numbers
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length <= ASK_MAX) return s.length >= 3 ? s : '';
  const cut = s.slice(0, ASK_MAX);
  return cut.slice(0, cut.lastIndexOf(' ') > ASK_MAX * 0.6 ? cut.lastIndexOf(' ') : ASK_MAX).trimEnd();
}
