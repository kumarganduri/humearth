// "Show me where": from a text with links in it (an AI's answer, an email, an article) to one link for each claim that opens
// the source at the words that should back it. Pure: no network, nothing kept.
//
//   text (markdown, footnotes, bare addresses; pasted links are turned into markdown first) ──> sentences with their links
//        ──> what to look for on the page: quoted words, else the numbers, else the names ──> address#:~:text=…
//
// Browsers do the finding (text fragments: Chrome, Edge, Safari 16.1, Firefox 131). Measured on 81 claims that Hum words in
// its own way: the number alone opens the page inside the very sentence that backs the claim 73 times in 100 (docs/sources/show-me-where.md).

export interface Claim { text: string; url: string; host: string; /** What the browser will look for, as shown to the reader. */ look: string[]; kind: 'quote' | 'number' | 'name' | 'none'; href: string; /** The claim's other numbers, each with a link of its own. */ also: { look: string; href: string }[] }

const URL_ = /https?:\/\/[^\s<>"'`\]]+/g;
/** An address without what was stuck to its end, and without the trackers AI tools add. Null for anything that isn't a public web page. */
export function cleanUrl(raw: string): string | null {
  if (raw.length > 4000) return null; // no page a reader is sent to has an address like that
  let s = raw.replace(/[.,;:!?*_~]+$/, ''); while (/\)$/.test(s) && (s.match(/\(/g) ?? []).length < (s.match(/\)/g) ?? []).length) s = s.slice(0, -1);
  try {
    const u = new URL(s.replace(/[.,;:!?]+$/, '')); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password) return null;
    for (const k of [...u.searchParams.keys()]) if (/^utm_/.test(k)) u.searchParams.delete(k);
    const f = u.hash.indexOf(':~:'); if (f >= 0) u.hash = u.hash.slice(0, f); // somebody else's highlight
    return u.href.replace(/#$/, '');
  } catch { return null; }
}

/** Sentence ends, but not after "U.S.", "No.", "3." at a line's start, or inside a number. */
function sentences(line: string): string[] {
  const out: string[] = []; let from = 0;
  for (const m of line.matchAll(/[.!?]["”’)\]*]*(?:\s*\u0001\d+\u0002)*\s+(?=[\p{Lu}\d“"‘([*¿¡])/gu)) {
    // Only the few characters before the stop are looked at: the whole line each time made a long one slow.
    if (/\b(?:[A-Z]|No|Nos|vs|approx|ca|Dr|Mr|Ms|Mrs|St|Inc|Ltd|Co|Fig|p|pp|e\.g|i\.e|etc)$/.test(line.slice(Math.max(from, m.index - 12), m.index)) || (m.index - from < 40 && /^\s*\d+$/.test(line.slice(from, m.index)))) continue;
    out.push(line.slice(from, m.index + m[0].length)); from = m.index + m[0].length;
  }
  out.push(line.slice(from)); return out;
}

const SMALL = new Set('the a an and or of in on at to for from by with as is are was were be been it its this that these those they their there than then also more most less least about around roughly nearly over under up down according report reports study studies found says said new one two three first last year years each every all some many much not no yes if when while which who whose will would could should may might can has have had do does did'.split(' '));
const esc = (s: string) => encodeURIComponent(s).replace(/-/g, '%2D'); // a bare "-" means something in a fragment

const LONG: Record<string, string> = { Wh: 'watt-hour', kWh: 'kilowatt-hour', MWh: 'megawatt-hour', GWh: 'gigawatt-hour', TWh: 'terawatt-hour', kW: 'kilowatt', MW: 'megawatt', GW: 'gigawatt', km: 'kilometre', kg: 'kilogram' };
const PCT = /^\s?(?:%|per ?cent\b|por ciento\b|por cento\b|per cento\b|pour cent\b|Prozent\b|procent\b)/i;
/** "Million" and "billion" in the languages answers come in. Spanish "billones" is a trillion, so it stays out. */
const MANY = /^\s?(?:(millions?\b|mill(?:ones|ón)(?![\p{L}])|Millionen\b|miljoen\b|milh(?:ões|ão)(?![\p{L}]))|(billions?\b|mil millones\b|mil milhões(?![\p{L}])|milliards?\b|Milliarden?\b|miljard\b|bilh(?:ões|ão)(?![\p{L}]))|(trillion|thousand)\b)/iu;
const many = (after: string) => { const m = MANY.exec(after); return m ? { en: m[1] ? 'million' : m[2] ? 'billion' : m[3]!.toLowerCase(), said: m[0].trim() } : null; };
/** A number as an English page writes it: "0,34" is 0.34 and, in a text in such a language, "1.287" is 1,287. */
export function inEnglish(n: string, foreign = false): string {
  const t = n.replace(/[ \u00a0\u202f]/g, '');
  if (t !== n) return Number(t.replace(',', '.')).toLocaleString('en-US', { maximumFractionDigits: 6 });
  if (foreign && /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(t) && !/^0/.test(t)) return t.replace(/\./g, '\u0000').replace(',', '.').replace(/\u0000/g, ',');
  return /^(?:\d+,\d{1,2}|0,\d+)$/.test(t) ? t.replace(',', '.') : t;
}
/** A sentence in a language that writes decimals with a comma: two of its little words, and none of English's. */
const LITTLE = new Set('el la los las del un una por que en der die das und ist ein eine von le les des du est het een van op os um uma em il di per'.split(' ')), ENGLISH = new Set(['the', 'of', 'and', 'by', 'were', 'was']);
export function isForeign(s: string): boolean { const w = s.toLowerCase().split(/[^\p{L}]+/u); return !w.some((x) => ENGLISH.has(x)) && w.filter((x) => LITTLE.has(x)).length >= 2; }
/** The ways a page may write the same number. */
export function spellings(n: string, after: string, said = n): string[] {
  const pct = PCT.test(after), lot = many(after), big = lot?.en, unit = /^\s?([kMGT]?Wh|[kMG]W|km|kg|°C|litres?|liters?|gallons?|tonnes?|tons?|people|homes|jobs)\b/.exec(after)?.[1];
  const forms = new Set<string>([n, said]), plain = n.replace(/,/g, ''); if (/^\d{4,}$/.test(plain)) forms.add(Number(plain).toLocaleString('en-US'));
  const all = [...forms];
  if (pct) return all.flatMap((x) => [`${x}%`, `${x} percent`, `${x} per cent`, `${x} %`]);
  if (big) return [...new Set(all.flatMap((x) => [`${x} ${big}`, ...(/^(?:million|billion|trillion|thousand)$/i.test(lot!.said) ? [] : [`${x} ${lot!.said}`]), `${x}${big[0]}n`, `${x}${big[0]!.toUpperCase()}`]))];
  if (unit) return [...all.flatMap((x) => [`${x} ${unit}`, `${x}${unit}`, ...(LONG[unit] ? [`${x} ${LONG[unit]}`, `${x} ${LONG[unit]}s`] : [])]), ...(n.length > 2 ? all : [])];
  return all;
}
/** What to look for, best first. */
interface Num { n: string; said: string; after: string }
function numbersIn(sentence: string): Num[] {
  const foreign = isForeign(sentence);
  // "GPT-3", "COP-30": the number of a name is not a figure.
  return [...sentence.matchAll(foreign ? /(^|[^\p{L}\d.,])(\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)(?:,\d+)?|\d+(?:[.,]\d+)*)(?![\d\p{L}]*\p{L}{3})/gu : /(^|[^\p{L}\d.,])(\d+(?:,\d{3})*(?:\.\d+|,\d{1,2}(?!\d))?)(?![\d\p{L}]*\p{L}{3})/gu)]
    .filter((m) => !(/[-‑–]/.test(m[1]!) && /\p{L}$/u.test(sentence.slice(Math.max(0, m.index - 1), m.index))))
    .map((m) => { const end = m.index + m[0].length; return { n: inEnglish(m[2]!, foreign), said: m[2]!, after: sentence.slice(end, end + 16) }; });
}
const shownAs = (x: Num) => (PCT.test(x.after) ? `${x.said}%` : many(x.after) ? `${x.said} ${many(x.after)!.said}` : /^\s?(?:[kMGT]?Wh|[kMG]W)\b/i.test(x.after) ? `${x.said} ${x.after.trim().split(/[\s,.;:)]/)[0]}` : x.said);
// A year alone is on every page. A number with a unit says more than a bare one, and a long one more than a short one.
const worth = (x: Num) => (PCT.test(x.after) || many(x.after) || /^\s?(?:[kMGT]?Wh|[kMG]W)/i.test(x.after) ? 3 : 0) + (/[.,]/.test(x.n) ? 2 : 0) + Math.min(2, x.n.length - 1);
const isYear = (x: Num) => /^(?:1[89]|20)\d\d$/.test(x.n) && worth(x) < 3;
export function lookFor(sentence: string): Pick<Claim, 'look' | 'kind'> & { terms: string[] } {
  const quotes = [...sentence.matchAll(/[“"]([^“”"]{12,300})[”"]/g)].map((m) => m[1]!.replace(/[.,;…]+$/, '').trim()).filter((q) => q.split(/\s+/).length >= 3);
  if (quotes.length) return { kind: 'quote', look: quotes.slice(0, 2), terms: quotes.slice(0, 2) };
  const nums = numbersIn(sentence);
  const good = nums.filter((x) => !isYear(x) && worth(x) > 0).sort((a, b) => worth(b) - worth(a));
  // Only the strongest: a weak second term ("12") lights up somewhere on any page, opens it in the wrong place, and
  // spoils the warning of a page where nothing lights up.
  good.splice(good.length > 1 && worth(good[1]!) >= 2 ? 2 : 1);
  if (good.length) return { kind: 'number', look: good.map(shownAs), terms: good.flatMap((x) => spellings(x.n, x.after, x.said)) };
  // No number: a name of two words or more, else the rarest-looking words.
  const names = [...sentence.replace(/^\W*\p{L}+/u, '').matchAll(/(?:\p{Lu}[\p{L}’'-]+)(?:\s+(?:of|the|and|de|von)?\s*\p{Lu}[\p{L}’'-]+)+/gu)].map((m) => m[0]).slice(0, 2);
  if (names.length) return { kind: 'name', look: names, terms: names };
  const words = [...new Set(sentence.match(/[\p{L}’-]{6,}/gu) ?? [])].filter((w) => !SMALL.has(w.toLowerCase())).sort((a, b) => b.length - a.length).slice(0, 2);
  return words.length ? { kind: 'name', look: words, terms: words } : { kind: 'none', look: [], terms: [] };
}
/** How pages in other languages write what a claim in English says: "50 Prozent", "2,4 %". By the end of the site's name. */
const PERCENT: Record<string, string> = { de: 'Prozent', at: 'Prozent', ch: 'Prozent', es: 'por ciento', mx: 'por ciento', cl: 'por ciento', ar: 'por ciento', fr: 'pour cent', nl: 'procent', se: 'procent', dk: 'procent', no: 'prosent', it: 'per cento', pt: 'por cento', br: 'por cento', pl: 'procent', fi: 'prosenttia' };
export function abroad(url: string, terms: string[]): string[] {
  const word = PERCENT[new URL(url).hostname.split('.').at(-1)!]; if (!word) return terms;
  const own = terms.map((t) => t.replace(/(\d),(?=\d{3}(?!\d))/g, '$1.').replace(/^(\d+)\.(\d{1,2})(?!\d)/, '$1,$2').replace(/(?: percent| per cent)$/, ` ${word}`));
  return [...new Set([...own, ...terms])];
}
/** The source's address with what to look for. A PDF gets its viewer's own search. */
export function sourceLink(url: string, terms: string[]): string {
  if (!terms.length) return url;
  const [base, hash = ''] = url.split('#') as [string, string?];
  if (/\.pdf(?:$|\?)/i.test(base)) return `${base}#search=${encodeURIComponent(terms[0]!)}`;
  const t = abroad(url, terms).slice(0, 8).map((x) => { const w = x.split(/\s+/); return `text=${w.length > 8 ? `${esc(w.slice(0, 4).join(' '))},${esc(w.slice(-4).join(' '))}` : esc(x)}`; });
  return `${base}#${hash}:~:${t.join('&')}`;
}

/** Links pasted from a web page keep their addresses only in the HTML: write them out as markdown. `body` is a parsed, detached document. */
export function markdownOf(body: { childNodes: ArrayLike<unknown> }): string {
  let out = '';
  const walk = (n: { nodeType: number; nodeName: string; textContent: string | null; childNodes: ArrayLike<unknown>; getAttribute?: (k: string) => string | null }): void => {
    if (n.nodeType === 3) { out += (n.textContent ?? '').replace(/\s+/g, ' '); return; }
    if (n.nodeType !== 1 || /^(?:SCRIPT|STYLE|NOSCRIPT|SVG|BUTTON)$/i.test(n.nodeName)) return;
    const href = n.nodeName === 'A' ? n.getAttribute?.('href') : null, block = /^(?:P|DIV|LI|H[1-6]|BR|TR|BLOCKQUOTE|UL|OL|TABLE|SECTION)$/.test(n.nodeName);
    if (block) out += '\n';
    if (href && /^https?:/.test(href)) { out += `[${(n.textContent ?? '').replace(/\s+/g, ' ').replace(/[[\]]/g, '').trim() || 'source'}](${href})`; return; }
    for (const c of Array.from(n.childNodes)) walk(c as never);
    if (block) out += '\n';
  };
  for (const c of Array.from(body.childNodes)) walk(c as never);
  return out.replace(/\n{3,}/g, '\n\n').trim();
}

export const MAX_TEXT = 60_000, MAX_CLAIMS = 60;
/** `bare`: sentences that state a figure with no link beside them. `broken`: what looks like an address and isn't one. `of`: claims there were before the cap. */
export interface Pasted { claims: Claim[]; of: number; bare: string[]; broken: string[] }
export const claimsIn = (input: string): Claim[] => readPasted(input).claims;
/** An address written without its https://: "www.energy.gov/x", "energy.gov/articles/x". Never an email address or "and/or". */
const SHORT = /\u0003[^\u0004]{0,700}\u0004|(^|[\s(<[])((?:www\.(?:[a-z\d-]+\.)+[a-z]{2,}|(?:[a-z\d-]+\.)+(?:com|org|gov|net|edu|int|io|eu|uk|ie|de|es|fr|nl|ca|au|mx|cl|br|in))(?:\/[^\s<>"'`\]]*)?)(?![\w@])/gi;
const WRONG = /(^|[\s(<[])((?:ht{1,3}ps?|ttps?|hhttps?)(?::\/{0,3}|\/\/)[^\s<>"'`\])]{3,300})/gi;
export function readPasted(input: string): Pasted {
  const broken: string[] = []; let of = 0;
  let text = input.slice(0, MAX_TEXT).replace(/\r/g, '').replace(/[\u0001\u0002]/g, '').replace(/[^\S\n]{2,}/g, ' ');
  // Every "anything up to a bracket" below has a limit, so text made of nothing but brackets can’t freeze the page.
  const urls: string[] = [], keep = (raw: string) => { const u = cleanUrl(raw); if (!u) { if (/^https?:/.test(raw) && !broken.includes(raw)) broken.push(raw); return ' '; } let i = urls.indexOf(u); if (i < 0) i = urls.push(u) - 1; return `\u0001${i}\u0002`; };
  text = text.replace(/\]\(\s*www\./gi, '](https://www.').replace(WRONG, (all, a: string, u: string) => { if (/^https?:\/\/[^/]/i.test(u)) return all; if (!broken.includes(u)) broken.push(u); return `${a} `; });
  // Footnotes at the end: "[1]: https://…", "[1] Title https://…", "1. Title: https://…"
  const notes = new Map<string, string[]>();
  text = text.split('\n').map((l) => { const m = /^\s*(?:\[\^?(\d{1,3})\]:?|(\d{1,3})[.)])\s+(.*)$/.exec(l), found = m && [...m[3]!.matchAll(URL_)].map((x) => cleanUrl(x[0])).filter((x): x is string => !!x); if (!m || !found?.length || m[3]!.replace(URL_, '').replace(/\[[^\]]{0,300}\]\(\s*\)/g, '').trim().split(/\s+/).length > 25) return l; notes.set((m[1] ?? m[2])!, found); return ''; }).join('\n');
  text = text.replace(/[\u0003\u0004]/g, '').replace(/!\[[^\]]{0,600}\]\([^)]{0,4000}\)/g, ' ')
    .replace(/\[((?:[^[\]]|\[[^\]]{0,300}\]){0,600})\]\(\s*<?(https?:\/\/(?:[^\s()<>]|\([^\s()<>]*\))+)>?(?:\s+"[^"]*")?\s*\)/g, (_, label: string, u: string) => `\u0003${label.replace(/[\u0003\u0004]/g, '')}\u0004${keep(u)}`)
    .replace(URL_, (u) => { const tail = /[).,;:!?]+$/.exec(u.slice(-40))?.[0] ?? ''; return `${keep(u)}${cleanUrl(u) && u.endsWith(tail) && !/\)$/.test(cleanUrl(u)!) ? tail : ''}`; })
    .replace(SHORT, (all, a: string | undefined, u: string | undefined) => { if (!u || (!/^www\./i.test(u) && !u.includes('/'))) return all; const tail = /[).,;:!?]+$/.exec(u)?.[0] ?? '', at = keep(`https://${u.slice(0, u.length - tail.length)}`); return at === ' ' ? all : `${a}${at}${tail}`; })
    .replace(/\[\^?(\d{1,3}(?:\s*[,–-]\s*\d{1,3})*)\]|【(\d{1,3})[^】]{0,80}】/g, (all, a: string, b: string) => { const ks = (a ?? b).split(/\s*[,–-]\s*/).filter((k) => notes.has(k)); return ks.length ? ks.flatMap((k) => notes.get(k)!).map(keep).join('') : all; });
  // A link's words: part of the sentence ("the [new report](…) says"), or only the name of the source ("… of its power [CSO](…).")?
  // Only a name when it is short, stands before a stop, another link or a new sentence, and nothing before it leads into it ("by the …").
  const LEADS = /(?:^|[\s(])(?:the|a|an|by|to|from|of|in|on|at|per|with|and|or|see|via|says?|is|was|are|were|for|this|that|its|their)\s*$/i;
  text = text.replace(/\u0003([^\u0003\u0004]*)\u0004(\u0001\d+\u0002)/g, (_, label: string, link: string, at: number, whole: string) => {
    const before = whole.slice(Math.max(0, at - 40), at).replace(/\u0001\d+\u0002|\u0003[^\u0003\u0004]*\u0004/g, ''), after = whole.slice(at + label.length + 2 + link.length, at + label.length + 60), short = label.trim().split(/\s+/).length <= 5;
    const marker = /^(?:\W*\d{1,3}\W*|source|sources?|link|here|[\w-]+(?:\.[\w-]+)+(?:\/\S*)?)$/i.test(label.trim());
    const stops = /^\s*(?:$|\n|[.,;:!?)\]]|\u0003|\u0001|\p{Lu})/u.test(after), begins = /(?:^|\n)\W*$/.test(before);
    return marker || (short && stops && !begins && !LEADS.test(before) && !/\d/.test(label)) ? link : `${label}${link}`;
  }).replace(/[\u0003\u0004]/g, '');
  const out: Claim[] = [], seen = new Set<string>(), bare: string[] = [];
  for (const line of text.split('\n')) {
    let last = '';
    for (const s of sentences(line)) {
      const links = [...s.matchAll(/\u0001(\d+)\u0002/g)].map((m) => urls[Number(m[1])]!), own = s.replace(/\s*\u0001\d+\u0002/g, '').replace(/[*_`#>]+/g, '').replace(/\(\s*[,;]?\s*\)|\[\s*\]/g, '').replace(/^\s*(?:[-•–]|\d{1,2}[.)])\s+/, '').replace(/\s+([.,;:!?])/g, '$1').replace(/\s+/g, ' ').trim();
      const said = (own.match(/[\p{L}\d]+/gu) ?? []).length >= 3 && /\p{L}{2}/u.test(own) ? own : ''; if (said) last = said;
      if (links.length && !said) { const i = bare.lastIndexOf(last); if (i >= 0) bare.splice(i, 1); }
      else if (said && !links.length && numbersIn(said).some((x) => !isYear(x) && worth(x) >= 2) && !bare.includes(said)) bare.push(said);
      const claim = said || last; if (!claim) continue; // a link after the full stop belongs to the sentence before it
      for (const url of new Set(links)) {
        const k = `${claim}\n${url}`; if (seen.has(k)) continue; seen.add(k); of++; if (out.length >= MAX_CLAIMS) continue;
        const { look, kind, terms } = lookFor(claim);
        const also = numbersIn(claim).filter((x, i, l) => l.findIndex((y) => y.n === x.n) === i && !/^(?:1[89]|20)\d\d$/.test(x.n) && !look.includes(shownAs(x))).slice(0, 5).map((x) => ({ look: shownAs(x), href: sourceLink(url, spellings(x.n, x.after, x.said)) }));
        out.push({ text: claim, url, host: new URL(url).hostname.replace(/^www\./, ''), look, kind, href: sourceLink(url, terms), also: kind === 'none' ? [] : also });
      }
    }
  }
  return { claims: out, of, bare, broken };
}
