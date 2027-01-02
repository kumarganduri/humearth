// Hum v4 answers: the shapes in data/sources/answers.source.json and public/data/answers.json.
import type { EuropeSource } from './europe';
import type { StatesSource } from './states';

export type Provenance = 'measured' | 'estimate' | 'company_claim' | 'forecast' | 'dataset' | 'rule' | 'report';
export const PROVENANCE: readonly Provenance[] = ['measured', 'estimate', 'company_claim', 'forecast', 'dataset', 'rule', 'report'];

export type Stamp = 'YES' | 'PARTLY' | 'NO' | 'NOBODY KNOWS';
export const STAMPS: readonly Stamp[] = ['YES', 'PARTLY', 'NO', 'NOBODY KNOWS'];

export const CATEGORIES = [
  'About you',
  'Comparisons and myths',
  'The world’s total',
  'Growth and the future',
  'Your bills and the grid',
  'Water',
  'Near you',
  'Power sources',
  'Company claims',
  'Other costs',
  'Policy and rules',
  'Hard to know',
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface AnswerSource {
  /** Who published it, with enough context to know what the figure counts. */
  publisher: string;
  /** Verbatim from the page (or, for kind "dataset", the data row as copied). */
  quote: string;
  url: string;
  retrieved: string;
  kind: Provenance;
  checked: 'page' | 'dataset';
}

/** One of Hum's sums. `text` is what readers see; the build evaluates `expr` and checks it against `result`. */
export interface Calc {
  text: string;
  expr: string;
  result: number;
  /** Numbers that are Hum's assumptions, not quotes (e.g. "15": "tap water starts at 15 °C"). Shown in text. */
  assume?: Record<string, string>;
}

export interface FigurePoint {
  value: number;
  label: string;
  how: string;
  source: string;
  /** The figure a claim relies on, drawn as a dashed outline. */
  claim?: boolean;
}

export interface Points {
  title: string;
  unit: string;
  items: FigurePoint[];
}

export interface Range {
  low: number;
  high: number;
  unit: string;
  what: string;
  source: string;
  claim: number;
  claimWhat: string;
}

/** Something search can find: a reviewed answer, or one of the site's own pages (The Earth, 2030, Who makes Hum). */
export interface Findable {
  q: string;
  cat?: string;
  slug?: string;
  /** A page that isn't an answer. */
  href?: string;
  /** Other words people use for this: places, synonyms. Never shown. */
  keys?: string;
  /** One line shown under the title in results. */
  sub?: string;
  /** Written in this language: found by searches in it, and only by them. */
  lang?: 'es';
}

/** An answer's quantity, in kWh = calc result x toKwh, compared with a typical home in the visitor's country. */
export interface Local {
  calc: string;
  toKwh: number;
  /** 'homes': as many homes as; 'share': what share of one home's year. */
  as: 'homes' | 'share';
  /** "Meta’s planned 5 GW campus, run flat out for a year" (its numbers must be in the calc's text). */
  what: string;
}

/** One country's typical home, for "a home's year" comparisons in the visitor's country. */
export interface Home {
  country: string;
  /** Browser language tags whose region is this country (en-GB, de-DE ...). */
  langs: string[];
  /** Electricity a typical home uses in a year, kWh. In its source's quote, or the result of `calc`. */
  kwh: number;
  /** The year the figure is for. */
  year: string;
  /** "a typical UK home" */
  label: string;
  source: string;
  calc?: string;
}

export interface Guess {
  prompt: string;
  options: string[];
  right: number;
}

export interface Answer {
  slug: string;
  /** The day the answer was added to Hum (YYYY-MM-DD). Orders What’s new and the feed. */
  added: string;
  /** The day somebody last looked for news that would change it (YYYY-MM-DD). The weekly check lists fast-moving answers
   *  that are overdue (scripts/lib/news.ts): a quote can still be on its page long after the story has moved on. */
  news?: string;
  /** The day Hum last searched for what this answer says is not published, or not known (YYYY-MM-DD). Shown on the page.
   *  A quote can be checked by a script; "nobody publishes this" can only be checked by looking again. */
  searched?: string;
  /** The answer in plain words: the verdict and one everyday comparison (phone charges, kettles, km), no energy units.
   *  Shown first on the answer page and on the front door's claim cards. */
  plain: string;
  /** Other words people search for (places, synonyms). Never shown. */
  keys?: string;
  /** Restate the answer's main quantity in the visitor's own country's homes (answer pages; scripts on). */
  local?: Local;
  q: string;
  cat: Category;
  type: 'claim' | 'how-much';
  /** Claim cards: what people say, and where it's heard. */
  heard?: string;
  heardFrom?: string;
  stamp?: Stamp;
  chips: string[];
  guess?: Guess;
  /** The answer in a few words ("About 2% of a phone charge"). */
  result: string;
  /** One sentence shown under the result after a guess. */
  reveal: string;
  answer: string;
  /** Small headings inside a long answer: how the first sentence under each begins, and the heading (heads.ts). */
  heads?: [start: string, words: string][];
  /** The bigger picture: the total, written for this card. */
  world: string;
  /** Shows "What this means for you" (answers about one person's use). */
  you: boolean;
  why?: string;
  dontknow: string[];
  next: { deeper: string; bigger: string; closer: string };
  share: string;
  points?: Points;
  range?: Range;
  /** Highlighted rung on the "How big is that?" ladder. */
  rung?: string;
  cites: string[];
  /** The one to three sources behind the result: what “Cite this” credits (lead.ts). */
  lead: string[];
  calcs: string[];
}

export interface Rung {
  key: string;
  wh: number;
  label: string;
  note: string;
  source: string;
  calc?: string;
}

/** Yardsticks for water, in litres, and what the sites of one company that publishes them took in (million US gallons a year). */
export interface WaterData {
  yardsticks: { key: 'pool' | 'family' | 'golf' | 'google'; l: number; label: string; note: string; source: string; calc: string }[];
  sites: { source: string; year: number; who: string; mgal: [site: string, million: number][] };
}
/** Yardsticks for CO₂, in tonnes. */
export interface Co2Data { yardsticks: { key: 'car' | 'person' | 'flight' | 'microsoft'; t: number; label: string; note: string; source: string; calc?: string }[] }
export interface AnswersSource {
  water: WaterData;
  co2: Co2Data;
  sources: Record<string, AnswerSource>;
  calcs: Record<string, Calc>;
  ladder: Rung[];
  answers: Answer[];
  /** The front door's card order (slugs): personal and big-picture cards alternate. */
  deck: string[];
  /** Today's rotation: the everyday cards, in order. Falls back to the deck. */
  today?: string[];
  /** A typical home's yearly electricity by country, so comparisons can use the visitor's own country. */
  homes?: Home[];
  /** Launch day (UTC) for Today's numbering. */
  launch: string;
  /** Not in the file: the code of each answer's number today, put in by the build from the ledger (src/lots/). */
  codes?: Record<string, string>;
  /** Things Hum got wrong and fixed, shown on /corrections (and on the answer, when it names one). */
  corrections?: Correction[];
  /** Words and units in plain words, shown on /glossary and found by search. */
  glossary?: GlossaryTerm[];
  /** Figures nobody publishes, and what happened when somebody asked: /missing. */
  promises?: PromiseEntry[];
  forecasts?: ForecastEntry[];
  states?: StatesSource;
  europe?: EuropeSource;
  traces?: TraceEntry[];
  missing?: { laws: Record<string, MissingLaw>; numbers: MissingNumber[] };
}

/** open: nobody has it yet. waiting: a request is out. The rest is what came back. */
export type MissingStatus = 'open' | 'waiting' | 'released' | 'partly' | 'refused' | 'not-held';
export const MISSING_STATUS: readonly MissingStatus[] = ['open', 'waiting', 'released', 'partly', 'refused', 'not-held'];

/** A law that lets people ask, and how long the office has to answer. */
export interface MissingLaw { name: string; deadline: string; cites: string[] }

/** A request, ready to change and send. Hum never sends it. */
export interface MissingAsk {
  law: string;
  /** Who may ask, in plain words. */
  who: string;
  fee?: string;
  /** The office's own page for requests, and a public request site that covers it. */
  page: string;
  site?: string;
  /** What is likely to be refused, and how to appeal. */
  refusal?: string;
  subject: string;
  letter: string;
  /** When the letter isn't in English: its language ("Spanish", "es"), and what it says. */
  language?: string;
  lang?: string;
  english?: string;
  /** What Hum couldn't check about it: a page that turned its check away, a language nobody has read over. */
  note?: string;
}

/** How a step of a trace is tied to the one before it: src/answers/traced.ts. */
export type TraceLink = 'start' | 'second' | 'proven' | 'likely' | 'unknown';
export const TRACE_LINKS: readonly TraceLink[] = ['start', 'second', 'proven', 'likely', 'unknown'];
export interface TraceStep { /** YYYY-MM-DD, YYYY-MM or YYYY. */ date: string; who: string; said: string; /** What is different from the step before. */ change?: string; link: TraceLink; /** The step it names (0 is the first), when that isn't the one just before it. */ from?: number; cites: string[] }
/** A number people repeat, followed back (/traced). */
export interface TraceEntry {
  id: string;
  /** As people say it, in quotation marks. */
  heard: string;
  short: string;
  steps: TraceStep[];
  /** The best there is today, and its quotes. */
  now: string;
  nowCites?: string[];
  calcs?: string[];
  /** The answer on Hum about the same thing. */
  slug: string;
}

/** One missing number. Every figure a reader sees in it is in a cited quote or sum (the letters carry only years and units). */
/** A forecast whose year has come (/forecasts), and what came. */
export interface ForecastEntry {
  id: string;
  who: string;
  place: string;
  /** YYYY, YYYY-MM or YYYY-MM-DD. */
  said: string;
  for: number;
  unit: 'TWh' | 'GWh' | 'MW' | '%';
  low?: number;
  mid?: number;
  high?: number;
  what: string;
  actual: { low?: number; value?: number; high?: number; /** Who measured or estimated it. */ by: string };
  /** What differs between the two. */
  scope?: string;
  /** The two differ too much to mark. */
  unfair?: boolean;
  /** They measure different things: the mark stands, but "3 times what came" would mislead. */
  noRatio?: boolean;
  /** When nobody gives a number for the year, but a source says outright which way it went: that way, and the key of the quote. */
  saidSo?: { mark: 'high' | 'low'; source: string };
  why?: string;
  cites: string[];
}
export type PromiseKind = 'promise' | 'goal' | 'rule' | 'order' | 'forecast';
export type PromiseStatus = 'open' | 'kept' | 'late' | 'missed' | 'changed' | 'dropped' | 'no-word';
/** One line of the docket (/promises): what somebody said would happen, by when, and what happened. */
export interface PromiseEntry {
  id: string;
  who: string;
  what: string;
  kind: PromiseKind;
  /** When they said it: YYYY-MM-DD, YYYY-MM or YYYY. */
  said: string;
  /** The day it is due; the last day when only a month, quarter or year was given. `dueWords` is how they put it. */
  due: string;
  dueWords: string;
  /** The exact day isn't certain: the list and the calendar say “about”. */
  about?: true;
  status: PromiseStatus;
  outcome?: string;
  outcomeDate?: string;
  slug: string;
  cites: string[];
  /** What to look for on the day, and where. */
  watch?: string;
  /** The entries that follow the new date, when this one moved. */
  then?: string[];
}
export interface MissingNumber {
  id: string;
  where: string;
  /** What is missing, as a question. */
  what: string;
  /** The office that has it, or should. */
  holder: string;
  status: MissingStatus;
  /** The day Hum last looked for the figure on the office’s own pages (YYYY-MM-DD), so nobody asks for what is on a website. */
  searched?: string;
  /** The best anyone can say today: the range the published figures leave. */
  known: string;
  /** What came back: the figure in big type, and what the office itself says about it. */
  figure?: string;
  happened?: string;
  /** The day it came back, or the day the open request was sent. */
  date?: string;
  /** While waiting: the public page of the request, and the last day the law gives. */
  url?: string;
  due?: string;
  ask?: MissingAsk;
  slug: string;
  cites: string[];
  calcs?: string[];
}

/** One glossary entry: the word, what it means in plain words, and the answers that use it. */
export interface GlossaryTerm {
  /** The anchor on /glossary (#pue). */
  id: string;
  term: string;
  plain: string;
  see?: string[];
}

/** One correction: the day it was fixed, what was wrong and what the site says now, and where it was. */
export interface Correction {
  date: string;
  text: string;
  /** The answer it was in ... */
  slug?: string;
  /** The answer’s short result was right when it was given, and the mistake was elsewhere on its page: its number code
   *  is closed as changed, not recalled. */
  numberStood?: true;
  /** ... or another page of the site ("/about"), with the name to show for it. */
  page?: string;
  pageName?: string;
}

/** public/data/answers.json: what the client needs for cards, search and Today (no source quotes). */
export interface AnswersFile {
  contentHash: string;
  builtAt: string;
  launch: string;
  deck: string[];
  /** Today's rotation: the everyday cards, in order. Falls back to the deck. */
  today?: string[];
  answers: Pick<Answer, 'slug' | 'q' | 'cat' | 'keys' | 'type' | 'heard' | 'heardFrom' | 'stamp' | 'guess' | 'result' | 'reveal' | 'world' | 'you' | 'share' | 'points' | 'range'>[];
  /** The site's own pages, so search can send "India" to The Earth and "who makes Hum" to About. */
  pages: Findable[];
}
