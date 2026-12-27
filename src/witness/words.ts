// A quote's words, in two strengths. The weekly check looks for them with `normalise`, which forgives a lot: it asks
// whether the words are still there. The record keeps the fingerprint of `exact`, where every letter, capital and digit counts.

/** The words as published, with only their shape evened out: curly or straight quotes, long or short dashes, and spaces. */
export function exact(s: string): string {
  return s.normalize('NFKC').replace(/[‘’‛′`´]/g, "'").replace(/[“”„″]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
}

/** Text as a reader sees it: quotes, dashes, spaces, ligatures and case evened out. */
export function normalise(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[‘’‛′`´]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/­/g, '')
    .replace(/(\w)-\s+(\w)/g, '$1$2') // words broken across PDF lines
    .replace(/[\s   ]+/g, ' ')
    .toLowerCase()
    .trim();
}
