// The freshness watch, pure parts (tested in freshness.test.ts): which quotes Hum relies on, how a quote is
// matched against a page's text, and what this week's results mean given past weeks.
//
//   data/sources/*.source.json ──collectQuotes──> [{key, url, quote}]
//   page text + quote ──matchQuote──> found | changed | missing          (the page loaded)
//   fetch failed / blocked ───────────> down
//   the source is an Internet Archive copy ──> saved   (fixed on the day it was captured, so not downloaded again)
//   results + last state ──decide──> {problems for the issue, summary, next state}
//     missing / changed  -> in the issue straight away
//     down               -> in the weekly summary; in the issue after DOWN_WEEKS weeks in a row, unless a person has
//                           read the quote on its page since it went down (some sites fail only for GitHub's servers)
//                           and that read is no more than HAND_DAYS old
//     down, because the site refuses the script (403, a bot or cookie page): nothing says the page changed, so
//                           its quotes are re-read by hand instead. Each joins the issue only once the day it was
//                           last read on its page (`retrieved`) is more than HAND_DAYS ago.

export type Status = 'found' | 'changed' | 'missing' | 'down' | 'saved';
export interface Quote { key: string; url: string; quote: string; where: string; /** The day a person last read it on its page (YYYY-MM-DD). */ retrieved?: string }
export interface Result extends Quote { status: Status; note?: string; /** The site refuses the script: read by hand instead. */ refused?: boolean }
export interface State { downWeeks: Record<string, number>; /** The run that first found each page down (YYYY-MM-DD). */ downSince?: Record<string, string>; lastRun?: string }

export const DOWN_WEEKS = 3;
/** A quote on a site that refuses the script is due a re-read by hand when it was last read more than this many days ago. */
export const HAND_DAYS = 90;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Text inside curly or straight double quotes in a source label: `IEA (2025): "Data centres accounted…"`. */
export function quotesInLabel(label: string): string[] {
  const out: string[] = [];
  for (const m of label.matchAll(/[“"]([^“”"]{12,})[”"]/g)) out.push(m[1]!.trim());
  return out;
}

/** Every quote Hum relies on, from every source file, one entry per (url, quote). Data-row sources are skipped:
 *  check:countries already re-downloads the dataset and compares every row. */
export function collectQuotes(files: Record<string, unknown>): Quote[] {
  const out = new Map<string, Quote>();
  const add = (where: string, url: unknown, quote: string, retrieved: unknown) => {
    if (typeof url !== 'string' || !/^https:\/\//.test(url) || quote.length < 12) return;
    const k = `${url}\n${quote}`;
    if (!out.has(k)) out.set(k, { key: where, url, quote, where, ...(typeof retrieved === 'string' ? { retrieved } : {}) });
  };
  const walk = (file: string, x: unknown, path: string) => {
    if (Array.isArray(x)) return x.forEach((v, i) => walk(file, v, `${path}[${i}]`));
    if (!isObj(x)) return;
    if (typeof x.url === 'string' && x.checked === 'page') {
      if (typeof x.quote === 'string') add(`${file}:${path}`, x.url, x.quote, x.retrieved);
      else if (typeof x.label === 'string') quotesInLabel(x.label).forEach((q, i) => add(`${file}:${path}#${i}`, x.url, q, x.retrieved));
    }
    for (const [k, v] of Object.entries(x)) walk(file, v, path ? `${path}.${k}` : k);
  };
  for (const [file, data] of Object.entries(files)) walk(file, data, '');
  return [...out.values()];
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

/** Visible text of an HTML page (scripts, styles and tags removed, entities decoded). */
export function htmlText(html: string): string {
  const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…', times: '×', minus: '−', deg: '°', middot: '·', bull: '•', euro: '€', pound: '£', thinsp: ' ', ensp: ' ', emsp: ' ', shy: '' };
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ') // <noscript> is kept: some pages (Blogger) put the article in it
    .replace(/<annotation[\s\S]*?<\/annotation>/gi, ' ') // MathML's LaTeX copy ("∼ \\sim 90 Wh")
    .replace(/<sub>\s*([^<]*?)\s*<\/sub>/gi, '$1') // CO<sub>2</sub> reads CO2
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}

/** A PDF's text with its running headers and footers removed: any line that recurs on 3 or more pages (page numbers
 *  ignored) is page furniture, and it can land in the middle of a sentence that crosses a page break. */
export function dropRunningHeaders(pages: string[][]): string {
  const key = (l: string) => l.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  const seen = new Map<string, number>();
  for (const lines of pages) for (const k of new Set(lines.map(key).filter((k) => k.length > 3))) seen.set(k, (seen.get(k) ?? 0) + 1);
  const furniture = new Set([...seen].filter(([, n]) => n >= 3 && pages.length >= 3).map(([k]) => k));
  // A bare page number at the top or bottom of a page (court opinions, reports) would split a sentence across pages.
  const ends = (lines: string[]) => { const at = lines.flatMap((l, i) => (l.trim() ? [i] : [])); return [at[0], at[at.length - 1]]; };
  const pageNumber = (lines: string[], i: number) => pages.length >= 3 && /^\s*\d{1,4}\s*$/.test(lines[i]!) && ends(lines).includes(i);
  return pages
    .map((lines) => lines.filter((l, i) => !furniture.has(key(l)) && !pageNumber(lines, i)).join('\n'))
    .join('\n')
    .replace(/DocuSign Envelope ID: [0-9A-F-]{20,}/gi, ' '); // e-signature stamp on every page of signed documents
}

/** Words of four letters or more, used for the "changed" test. */
const words = (s: string) => s.split(/[^a-z0-9.%$]+/).filter((w) => w.length >= 4);

/** Every number in a text, with thousands separators read through. */
const numbers = (s: string) => (s.replace(/(\d),(?=\d{3}\b)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? []);
/** Spaces carry no meaning for a match: HTML and PDFs scatter them ("CO 2", "( table 4 )", "m 3 ;"). */
const tight = (s: string) => s.replace(/ /g, '');

/**
 * found: the quote is on the page, comparing characters with spaces ignored; a quote that skips words with "…"
 *        or "..." is found when every part is, in order.
 * changed: not word for word, but a person should look before calling it gone: at least 85% of its longer
 *          words appear close together (a rewording, a footnote marker, a page break), or every number in it is
 *          still on the page (a PDF table whose text comes out in another order).
 * missing: neither.
 */
export function matchQuote(pageText: string, quote: string): Exclude<Status, 'down' | 'saved'> {
  const page = normalise(pageText);
  const q = normalise(quote);
  const tp = tight(page);
  // A quote cut mid-sentence may end in a full stop the page doesn't have ("…without:" on the page).
  const parts = q.split(/\s*(?:\.\.\.|…)\s*/).map((p) => tight(p).replace(/[.,;:]+$/, '')).filter(Boolean);
  let at = 0;
  if (parts.every((p) => { const i = tp.indexOf(p, at); if (i < 0) return false; at = i + p.length; return true; })) return 'found';
  const nums = numbers(q);
  if (nums.length >= 2 && nums.every((n) => tp.includes(n))) return 'changed';
  const qw = words(q);
  if (qw.length === 0) return 'missing';
  const pw = page.split(/[^a-z0-9.%$]+/);
  const span = Math.max(qw.length * 3, 12);
  const want = new Set(qw);
  let best = 0;
  for (let i = 0; i < pw.length; i++) {
    if (!want.has(pw[i]!)) continue;
    const seen = new Set(pw.slice(i, i + span).filter((w) => want.has(w)));
    if (seen.size > best) best = seen.size;
    if (best === want.size) break;
  }
  return best / want.size >= 0.85 ? 'changed' : 'missing';
}

/** True when a page plainly isn't the article: under a third of the quote's longer words appear anywhere on it.
 *  Sites send cloud servers a consent or bot page with status 200 (Nature, the European Parliament), and that
 *  must read as "couldn't read the page", not as "the quote vanished". */
export function lacksArticle(pageText: string, quote: string): boolean {
  const qw = [...new Set(words(normalise(quote)))];
  if (qw.length < 3) return false;
  const pw = new Set(normalise(pageText).split(/[^a-z0-9.%$]+/));
  return qw.filter((w) => pw.has(w)).length / qw.length < 1 / 3;
}

/** The Internet Archive's most recent copy is used when a page blocks us, if it is no older than this. */
export const ARCHIVE_MAX_DAYS = 183;

/** A cited Internet Archive copy: one capture from a fixed moment, so there is nothing new to check on it. */
export const isSavedCopy = (url: string) => /^https:\/\/web\.archive\.org\/web\/\d{14}(?:id_)?\//.test(url);

/** Added to a page's note when its Archive copy couldn't stand in because the Archive refused the script. */
export const ARCHIVE_REFUSED = 'the Internet Archive isn’t letting the check in';

/** "20260918123456" (a Wayback timestamp) -> days before `today` ("2026-10-25"). */
export function archiveAgeDays(timestamp: string, today: string): number {
  const d = Date.UTC(+timestamp.slice(0, 4), +timestamp.slice(4, 6) - 1, +timestamp.slice(6, 8));
  return Math.floor((Date.parse(`${today}T00:00:00Z`) - d) / 864e5);
}

/** A response we can't read the page from: blocked, rate-limited or a bot challenge. */
export function looksBlocked(status: number, body: string): boolean {
  if (status >= 400) return true;
  // 202 with nothing in it is a bot challenge too (EUR-Lex); so is any page with no text to speak of.
  if (status === 202 || body.replace(/<[^>]*>/g, '').trim().length < 200) return true;
  return /just a moment\.\.\.|cf-chl|enable javascript and cookies to continue|access denied|captcha/i.test(body.slice(0, 5000)) && body.length < 60_000;
}

/** True when the check's note says the site turned the script away (HTTP 401, 403 or 429, or a bot or cookie
 *  page in place of the article). Not a 404, an error or a timeout: those say something about the page. */
export function refusesScript(note = ''): boolean {
  const first = note.split('; ')[0]!;
  return /bot check|consent or bot page/.test(first) || /HTTP (?:401|403|429)\b/.test(first);
}

/** Whole days from one YYYY-MM-DD to another. */
export const daysBetween = (from: string, to: string) => Math.floor((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

/** A quote the script can't reach is due a re-read by hand when nobody dated its last one, or it was more than HAND_DAYS ago. */
export const handDue = (retrieved: string | undefined, today: string) => !retrieved || !(daysBetween(retrieved, today) <= HAND_DAYS);

export interface Decision { problems: Result[]; downNotYet: Result[]; /** The script can't reach these, but a person read them on their page within HAND_DAYS: nothing to do. */ byHand: Result[]; state: State; counts: Record<Status, number> }

export function decide(results: Result[], previous: State, today: string): Decision {
  const downWeeks: Record<string, number> = {};
  const counts: Record<Status, number> = { found: 0, changed: 0, missing: 0, down: 0, saved: 0 };
  const problems: Result[] = [];
  const downNotYet: Result[] = [];
  const byHand: Result[] = [];
  const downSince: Record<string, string> = {};
  for (const r of results) {
    counts[r.status]++;
    if (r.status === 'down') {
      // A second run on the same day (a manual re-run) doesn't add a week.
      const before = previous.downWeeks[r.url] ?? 0;
      const weeks = previous.lastRun === today ? Math.max(before, 1) : before + 1;
      downWeeks[r.url] = weeks;
      // States saved before downSince existed: count back from the weeks.
      const since = weeks === 1 ? today : previous.downSince?.[r.url] ?? new Date(Date.parse(`${today}T00:00:00Z`) - (weeks - 1) * 7 * 864e5).toISOString().slice(0, 10);
      downSince[r.url] = since;
      if (refusesScript(r.note)) {
        const read = r.retrieved ? `last read by hand ${r.retrieved}` : 'no date for its last read by hand';
        const due = handDue(r.retrieved, today);
        (due ? problems : byHand).push({ ...r, refused: true, note: `${read}${due && r.retrieved ? `, ${daysBetween(r.retrieved, today)} days ago` : ''}; the site refuses the script (${r.note})` });
      } else {
        const why = `down ${weeks} weeks in a row${r.note ? `: ${r.note}` : ''}`;
        const readSince = !!r.retrieved && r.retrieved >= since && !handDue(r.retrieved, today);
        if (weeks < DOWN_WEEKS) downNotYet.push({ ...r, note: why });
        else if (readSince) byHand.push({ ...r, note: `last read by hand ${r.retrieved}, since it went down; ${why}` });
        else problems.push({ ...r, note: why });
      }
    } else if (r.status !== 'found' && r.status !== 'saved') problems.push(r);
  }
  return { problems, downNotYet, byHand, state: { downWeeks, downSince, lastRun: today }, counts };
}

const STATE_RE = /<!-- freshness-state (\{[\s\S]*?\}) -->/;
export const readState = (issueBody: string | null | undefined): State => {
  const m = issueBody?.match(STATE_RE);
  try { return m ? (JSON.parse(m[1]!) as State) : { downWeeks: {} }; } catch { return { downWeeks: {} }; }
};

const LABEL: Record<Status, string> = { found: 'Found', changed: 'Wording changed', missing: 'Quote not on the page', down: 'Page down or blocked', saved: 'Saved copy' };

/** The one issue's body: what needs a person, then the hidden state the next run reads. */
export function issueBody(d: Decision, today: string): string {
  const rows = d.problems
    .map((r) => `| ${r.refused ? 'Re-read by hand' : LABEL[r.status]} | \`${r.where}\` | [${new URL(r.url).hostname}](${r.url}) | ${r.quote.slice(0, 90).replace(/\|/g, '\\|')}${r.quote.length > 90 ? '…' : ''} | ${r.note ?? ''} |`)
    .join('\n');
  const head = d.problems.length
    ? `The weekly check (${today}) found ${d.problems.length} quote${d.problems.length === 1 ? '' : 's'} that need a person to look. For each one, re-read the page: if the source changed its figure, update \`data/sources\` (the build will flag every answer that uses it); if it only moved, update the URL or quote. “Re-read by hand” is a site that refuses the script: open the page in a browser, find the quote, and set its \`retrieved\` date; it then stays off this list for ${HAND_DAYS} days. The same goes for a page that is down for the script but opens in a browser.\n\n| What | Where in data/sources | Page | Quote | Note |\n|---|---|---|---|---|\n${rows}`
    : `The weekly check (${today}) found nothing that needs a person to look.`;
  return `${head}\n\nThis week: ${d.counts.found} found, ${d.counts.changed} changed, ${d.counts.missing} missing, ${d.counts.saved} saved copies (not downloaded again), ${d.counts.down} down. Of those, ${d.byHand.length} were read by hand on their pages in the last ${HAND_DAYS} days, so they are not listed; other pages down fewer than ${DOWN_WEEKS} weeks in a row are listed only in the run summary.\n\n<!-- freshness-state ${JSON.stringify(d.state)} -->\n`;
}

/** The run's own summary (GitHub's job summary page): everything, including pages that are down for now. */
export function summaryMarkdown(d: Decision, today: string): string {
  const line = (r: Result) => `- ${LABEL[r.status]}: \`${r.where}\` ${r.url}${r.note ? ` (${r.note})` : ''}`;
  return `## Freshness watch, ${today}\n\n${d.counts.found} found · ${d.counts.changed} changed · ${d.counts.missing} missing · ${d.counts.saved} saved copies · ${d.counts.down} down\n\n${d.problems.length ? `### In the issue\n${d.problems.map(line).join('\n')}\n\n` : ''}${d.downNotYet.length ? `### Down this week (not yet ${DOWN_WEEKS} weeks)\n${d.downNotYet.map(line).join('\n')}\n\n` : ''}${d.byHand.length ? `### Out of the script’s reach; read by hand in the last ${HAND_DAYS} days (${d.byHand.length})\n${d.byHand.map(line).join('\n')}\n` : ''}`;
}

/** data/freshness.json: this week's result for every quote, for the site's /sources page (the weekly Action
 *  commits it). No quote text: that stays in data/sources, so the two can't disagree. */
export interface FreshnessFile {
  checkedOn: string;
  counts: Record<Status, number>;
  results: { where: string; url: string; status: Status; note?: string }[];
}
export function freshnessFile(results: Result[], today: string): FreshnessFile {
  const counts: Record<Status, number> = { found: 0, changed: 0, missing: 0, down: 0, saved: 0 };
  for (const r of results) counts[r.status]++;
  return {
    checkedOn: today,
    counts,
    results: results
      .map((r) => ({ where: r.where, url: r.url, status: r.status, ...(r.note ? { note: r.note } : {}) }))
      .sort((a, b) => (a.where < b.where ? -1 : a.where > b.where ? 1 : a.url < b.url ? -1 : 1)),
  };
}
