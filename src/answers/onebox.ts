// The front door's one box takes three things, and says which it thinks it has (no DOM):
//
//   a few words, a claim       -> the lookup, as you type
//   a story, a post, an email  -> /read, which marks the claims Hum has checked
//   an answer with links in it -> /where, which opens each source at the words
//
// The text goes to those pages after the # of the address, as the browser button's does: browsers never send that part,
// and both pages take it out of the address before anything else.

export type Pasted = 'words' | 'link' | 'story' | 'links' | 'post';

/** Longer than this is a text, not a search. The longest claim Hum has checked is half as long. */
export const WORDS_MAX = 220;
const LINK = /(?:https?:\/\/|\bwww\.(?=[a-z\d-]+\.[a-z]))[^\s<>"')\]]+/gi;

export function kindOf(text: string): Pasted {
  const t = text.trim(), links = t.match(LINK) ?? [], rest = t.replace(LINK, ' ').replace(/[[\]()\s]+/g, ' ').trim();
  const said = rest.split(' ').filter((w) => /\p{L}{2}/u.test(w)).length;
  // A post: a few words and one bare link at the end (in brackets it is a source). Its words are the claim; the link is where it was seen.
  if (links.length === 1 && said >= 4 && said <= 60 && !/\]\(|[(\[]\s*(?:https?:|www\.)/i.test(t) && t.replace(/[\s.)\]]+$/, '').endsWith(links[0]!.replace(/[.)\]]+$/, ''))) return 'post';
  if (links.length) return said >= 4 ? 'links' : 'link';
  return t.length > WORDS_MAX || t.split(/\n+/).filter((l) => l.trim()).length > 2 ? 'story' : 'words';
}

export interface Offer { say: string; go: { label: string; path: '/read' | '/where' } | null; or: { label: string; path: '/read' | '/where' } | null }
/** What the box says under itself when it holds more than a few words. */
export function offerFor(text: string): Offer | null {
  const k = kindOf(text), n = text.trim().split(/\s+/).length, words = `${n.toLocaleString('en-US')} words`;
  if (k === 'words') return null;
  if (k === 'link') return { say: 'Hum can’t open a link: it never goes anywhere for you. Copy the text of the page and paste that instead.', go: null, or: null };
  const read = { label: 'Mark what Hum has checked', path: '/read' as const };
  if (k === 'story') return { say: `That’s a whole text: ${words}. Hum can mark the claims it has checked, put the sizes in everyday terms and explain the jargon.`, go: read, or: null };
  const where = { label: 'Show me where it says that', path: '/where' as const };
  if (k === 'post') return { say: 'That has a few words and a link. Hum can check the words against what it knows, or open the link at the words.', go: read, or: where };
  const links = new Set(text.match(LINK)).size;
  return { say: `That has ${links === 1 ? 'a link' : `${links} links`} in it. Hum can open each source at the words that should back it up.`, go: where, or: read };
}
/** The page that takes it, with the text after the #. */
export const carry = (path: '/read' | '/where', text: string, max: number): string => `${path}#t=${encodeURIComponent(text.trim().slice(0, max))}`;
