// A Merkle tree as in Certificate Transparency (RFC 6962, section 2.1). One root stands for every quote in a check:
// change a word, a date or a status anywhere and the root is a different number. A proof shows that one quote was in it
// with a dozen hashes, without the other thousand. Runs in Node and in the browser (WebCrypto).

const enc = new TextEncoder();
export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
const digest = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));
export const sha256 = async (text: string) => hex(await digest(enc.encode(text)));

// A leaf and a branch are hashed with different first bytes, so nobody can pass one off as the other.
const join = (tag: number, ...parts: Uint8Array[]) => { const out = new Uint8Array(1 + parts.reduce((n, p) => n + p.length, 0)); out[0] = tag; let at = 1; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
export const leafHash = (text: string) => digest(join(0, enc.encode(text)));
const branch = (l: Uint8Array, r: Uint8Array) => digest(join(1, l, r));

/** The largest power of two smaller than n: where RFC 6962 splits a list. */
const split = (n: number) => { let k = 1; while (k * 2 < n) k *= 2; return k; };

async function rootOf(h: Uint8Array[]): Promise<Uint8Array> {
  if (!h.length) return digest(new Uint8Array());
  if (h.length === 1) return h[0]!;
  const k = split(h.length);
  const [l, r] = await Promise.all([rootOf(h.slice(0, k)), rootOf(h.slice(k))]);
  return branch(l, r);
}
export const merkleRoot = async (leaves: string[]) => hex(await rootOf(await Promise.all(leaves.map(leafHash))));

/** The hashes next to a leaf's path, from the bottom up. */
export async function merkleProof(leaves: string[], i: number): Promise<string[]> {
  if (!(Number.isInteger(i) && i >= 0 && i < leaves.length)) throw new RangeError(`no leaf ${i} of ${leaves.length}`);
  const path = async (h: Uint8Array[], m: number): Promise<Uint8Array[]> => {
    if (h.length <= 1) return [];
    const k = split(h.length);
    return m < k ? [...(await path(h.slice(0, k), m)), await rootOf(h.slice(k))] : [...(await path(h.slice(k), m - k)), await rootOf(h.slice(0, k))];
  };
  return (await path(await Promise.all(leaves.map(leafHash)), i)).map(hex);
}

/** True when `text` was leaf `i` of `n` under `root`. Needs nothing but these: no download of the others. */
export async function inTree(text: string, i: number, n: number, proof: string[], root: string): Promise<boolean> {
  if (!(Number.isInteger(i) && i >= 0 && i < n) || proof.some((p) => !/^[0-9a-f]{64}$/.test(p))) return false;
  let at = i, last = n - 1, h = await leafHash(text);
  for (const p of proof) {
    if (last === 0) return false;
    if (at % 2 === 1 || at === last) {
      h = await branch(unhex(p), h);
      while (at % 2 === 0 && at !== 0) { at >>= 1; last >>= 1; }
    } else h = await branch(h, unhex(p));
    at >>= 1; last >>= 1;
  }
  return last === 0 && hex(h) === root;
}
