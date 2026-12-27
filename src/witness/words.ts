// One quote's words, evened out before they are compared or fingerprinted. Used by the weekly check and by /witness in the browser.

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
