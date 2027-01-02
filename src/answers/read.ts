// /read ("Read it with Hum"): paste an article, and Hum reads it with you. Pure (no DOM); src/read.ts runs it in the
// browser, where the text stays: nothing is stored or sent. A story from the Hum button (/anywhere) arrives in the
// address after the #, which is never sent to a server, and src/read.ts takes it out at once.
//
//   text -> paragraphs -> sentences ─┬─ like a claim Hum has checked  -> its verdict, in plain words, and the sources
//                                    ├─ a size ("1.2 GW", "90 kilowatt-hours") -> homes, phone charges, a share
//                                    ├─ a unit slip ("50 megawatts per hour")  -> why it can't be right as written
//                                    └─ a word worth knowing (PUE, load shedding) -> the glossary
//
// It matches words; it does not understand the article. So a note says "Hum has checked a claim like this", never
// that the article is wrong, and a sentence that doesn't clearly match gets no note at all.

import { about, ENERGY_UNITS, energyText, HOURS_A_YEAR, isPower, lines, POWER_UNITS, typedNumber, type Unit } from './convert';
import { READ_MAX, READ_MIN, READ_PATH, type LocalHome } from './pure';
import { esc, homesData, SITE } from './bits';
import { replyLink } from './reply';
import type { AnswersSource, Co2Data, GlossaryTerm, Rung, Stamp, WaterData } from './types';
import { co2Data, co2In, foundCo2Words } from './co2';
import { foundWords, waterData, waterIn } from './water';

export { READ_MAX, READ_MIN, READ_PATH };

export { textFromHash } from './read-hash';

/* ---------- claims: every pattern in a rule must be in the sentence ---------- */

const AI = /\bA\.?I\.?\b|artificial intelligence|chat ?gpt|chatbots?|generative|language models?|\bLLMs?\b|openai|gemini|copilot/i;
const DC = /data[ -]?cent(?:er|re)s?|server farms?|hyperscal/i;
const EITHER = /data[ -]?cent|\bA\.?I\b/i;
/** What the story is about: these may be anywhere in it. */
const ABOUT = new Set([AI, DC, EITHER]);
const POWERISH = /electric|energy|power|watt/i;
const PCT = /\d(?:\.\d+)?\s?(?:%|percent|per cent)/i;
const TECH = /\b(?:google|microsoft|meta|amazon|big tech|tech (?:giants?|companies|firms))\b/i;

/* One use of AI, and a bottle's worth of water. "One bottle for every 20 to 50 questions" is what the study said, so it gets no note. */
const BOTTLE = /\b(?:(?:bottles?|bottlefuls?|half[ -](?:an? )?lit(?:er|re)|500[ -]?(?:ml|millilit(?:er|re)s?)|16(?:\.9)?[ -]?(?:fl\.? ?)?(?:oz|ounces?)|glass(?:es)?|cups?|pints?)(?:[’']s?)?(?: worth)?(?: of)?(?: (?:clean|fresh|drinking|tap|cooling))? water|water bottles?[’']s? worth)\b/i;
const ASKS = 'questions?|quer(?:y|ies)|prompts?|answers?|messages?|e-?mails?|repl(?:y|ies)|responses?|requests?|conversations?';
const ONE_ASK = new RegExp(`\\b(?:every|each|per|one|single|an?)\\s+(?:[\\w’'-]+\\s+){0,3}(?:${ASKS})\\b`, 'i');
const SWALLOWS = /\bpour|\btip(?:s|ping)? (?:out|away)|drink|drank|guzzl|consum|\bus(?:e|es|ed|ing)\b|\bcosts?\b|\bneed|requir|\bwast|swallow|gulp|evaporat|equivalent|worth|\bwater,? (?:for|per|every|each|with)\b/i;
const NOT_A_PERSON = /^(?!.*[$£€]\d)(?!.*\b(?:he|she|they|we|I|staff|volunteers?|visitors?|students?|guests?|residents?|workers?|speakers?|attendees)\s+(?:\w+\s+)?(?:drinks?|drank|sips?|sipped)\b)/i;
const NOT_MANY_ASKS = new RegExp(`^(?!.*\\b(?:\\d{2,}|ten|dozens?|twenty|thirty|forty|fifty|hundreds?)(?: (?:to|or|and|of) \\w+)? (?:\\w+ ){0,2}(?:questions|queries|prompts|answers|messages|e-?mails|replies|responses|requests|conversations)\\b)`, 'i');

/* "3% of the world's electricity": a share, not a rise, and not one that belongs to a country, a fuel or another trade. */
const WORLD_SHARE = /\d\s?(?:%|percent|per cent) of (?:(?:all|total|the) ){0,3}(?:(?:global|worldwide|world(?:[’']s)?) (?:(?:total|entire|annual|overall) )?(?:electricity|energy|power)(?! (?:engineers|market|chips?|bills?|workers|compan|sector|industry))|(?:electricity|energy|power) (?:[a-z]+ ){0,2}(?:worldwide|globally|(?:in|around|across) the world))/i;
const NOT_ANOTHERS_SHARE = /^(?:(?!.*(?:solar|\bwind\b|nuclear|\bcoal\b|\bgas\b|hydro|renewable|clean|carbon-free|generat|produc|\bits (?:global|worldwide)\b|china|india\b|europe|air[ -]condition|steel|cement|alumini|crypto|bitcoin|shipping|farming|industry))|.*(?:data[ -]?cent(?:er|re)s?|server farms?|\bA\.?I\b)(?: [a-z]+){0,6} \d[\d.]*\s?(?:%|percent|per cent) of)/i;

/* Homes as a yardstick for what a site uses. What a solar farm makes, or homes that lost power, is something else. */
const AS_HOMES = /(?:as much (?:electricity|power|energy)(?: [\w’'-]+){0,4} as|(?:the same (?:amount of )?|more )(?:electricity|power|energy) (?:as|than)|enough (?:electricity |power |energy )?(?:to (?:power|supply|run|light)|for)|equivalent (?:electricity|power|energy) (?:to|of)|(?:equal|equivalent) (?:to|of)(?: (?:the )?(?:electricity|power|energy|demand|needs|use|consumption) (?:use )?(?:of|for|used by))?)(?: (?!homes)[a-z’'-]+){0,4}(?: \d[\d,.]{0,12}(?: (?:thousand|million))?| (?:thousand|million)s? of| (?:a |half a )?million)(?: [\w.-]+){0,3} (?:homes|households|houses)\b/i;
const NOT_A_SUPPLY = /^(?!.*(?:to be built|new homes|solar|\bwind\b|turbine|reactor|nuclear|\bdam\b|batter|generat|produc|power (?:plant|station)|gas plant|smelter|steel|factory|hospital|crypto|bitcoin|mining|outage|storm|\bsav(?:e|es|ed|ing)\b))/i;

/* "Our bills will go up" in a data-centre story. Other kinds of bill, and the kind parliaments pass, get no note. */
const WHOSE_BILLS = "(?:our|my|your|their|people[’']s|everyone[’']s|(?:residents|customers|families|households|neighbou?rs)[’']|monthly|household)(?: monthly| home| household)? bills?";
const BILLS_UP = new RegExp(`\\b${WHOSE_BILLS}(?:,?\\s+(?!and\\b|but\\b)[\\w’',-]+){0,5}\\s+(?:go(?:es|ing)? up|went up|gone up|ris(?:e|es|en|ing)|rose|increas\\w*|soar\\w*|jump\\w*|doubl\\w*|climb\\w*|surg\\w*|spik\\w*|higher)\\b|\\b(?:rais\\w*|increas\\w*|push(?:es|ed|ing)? up|driv(?:e|es|ing) up|drove up|doubl\\w*|hik\\w*|higher)(?:\\s+(?!pay\\b|cover\\b|meet\\b|settle\\b)[a-z]+){0,2}\\s+${WHOSE_BILLS}\\b`, 'i');
const NOT_OTHER_BILLS = /^(?!.*(?:\bwater\b|\btax|medical|hospital|doctor|health|grocer|food|restaurant|phone|insurance|\brent\b|legal|lawyer|senat|lawmaker|legislat|congress|parliament|sponsor|committee|\bveto|\bMPs?\b|\bvot(?:e|es|ed|ing)\b|(?:won[’']t|will not|not|never) (?:go up|rise|increase|raise|push)))/i;

/* "The site uses no water." The sentence has to name the site: a recipe or a car wash can do without water too. */
const NO_WATER = /\b(?:us(?:e|es|ing)|need(?:s|ing)?|consum(?:e|es|ing)|draws?|tak(?:e|es|ing)|requir(?:e|es|ing))\s+(?:(?:almost|virtually|practically|next to|essentially|absolutely)\s+)?(?:no|zero)\s+(?:(?:drinking|fresh|potable|tap|extra|additional|local|any)\s+)?water\b(?![ -](?:pressure|heater|bottle|feature|slide|meter|rights)| from\b)|\b(?:won[’']t|will not|does not|doesn[’']t|do not|don[’']t) (?:use|need|consume|draw|take|require) (?:any )?(?:drinking |fresh |potable |tap |local )?water\b(?![ -](?:pressure|heater|bottle|feature|slide|meter|rights)| from\b)|\bwithout using (?:any )?(?:drinking |fresh )?water\b/i;
const THE_SITE = /\b(?:site|campus|complex|data[ -]?cent(?:er|re)s?|server farms?|developers?|cooling)\b/i;

/** Claims about the same thing: a sentence gets one note from each group, so two notes on it say two things. */
const SAME_THING: string[][] = [['google-search', 'netflix', 'one-question'], ['ai-total', 'world-share', 'is-ai-the-reason'], ['big-tech-emissions', 'can-ai-cut-emissions', 'flight', 'should-i-stop', 'everyday-things'], ['bottle-of-water', 'drinking-water'], ['bottle-of-water', 'one-question']];

/** In order of how surely each is meant; a sentence gets two at most. Each is tested against the claim as people say it.
 *  What the story is about may be said anywhere in it ("The data centre is huge." … "It will bring jobs."); the rest must be in the sentence. */
export const RULES: [slug: string, ...all: RegExp[]][] = [
  ['please-thank-you', /\bplease\b/i, /\bthank(?:s| you)\b/i, /million|cost|energy|electric|water|power/i],
  ['delete-emails', /\b(?:delet|clear)\w*/i, /\b(?:e-?mails?|photos?|pictures?|inbox)\b/i, /water|energy|electric|data/i],
  ['bottle-of-water', AI, BOTTLE, ONE_ASK, SWALLOWS, NOT_A_PERSON, NOT_MANY_ASKS],
  ['bottle-of-water', AI, BOTTLE, /(?:\bA\.?I\b|chat ?gpt|chatbots?|gemini|copilot|language models?)\W+(?:\w+\W+){0,3}(?:drink|guzzl|consum|swallow|us(?:e|es|ing)\b)/i, NOT_MANY_ASKS],
  ['everyday-things', AI, /\b(?:(?:ham|cheese|beef)?burgers?|beef|steaks?|(?:hot|long|a|one|daily|your) showers?|showering|t-?shirts?|(?:cups?|mugs?) of (?:black )?coffee|lattes?)\b/i, /carbon|emission|emit|climate|co2|co₂|footprint|planet|pollut/i, /\b(?:worse|better|more|less|fewer|bigger|smaller|higher|lower|larger|dwarfs?|equals?|equivalent|same|as (?:much|bad|many|little)|than|compared)\b/i],
  ['heat-island', DC, /\bheat[ -]islands?\b|\b(?:rais\w*|increas\w*|boost\w*|push\w*|driv\w*)\b.{0,40}\btemperatures?\b|\b(?:warm|heat)(?:s|ing|ed)?(?: up)?\b.{0,40}\b(?:neighbou?rhoods?|surrounding|nearby|streets|local (?:area|air)|air around|communit(?:y|ies)|land around)\b|\b(?:neighbou?rhoods?|streets|air|communit(?:y|ies)|areas?)\b.{0,60}\b(?:hotter|warmer)\b/i, /^(?!.*(?:global (?:warming|temperature|average)|\brivers?\b|\blakes?\b|\bwater temperature|server (?:room|hall)|inside the|\b(?:waste|district)[ -]heat(?:ing)?\b.{0,40}\b(?:homes|houses|pool)|heat(?:s|ing|ed)? (?:[\w,.]+ ){0,3}(?:homes|houses|pools?|swimming)))/i],
  ['google-search', AI, /\bsearch(?:es)?\b/i, /\b(?:ten|\d+)[ -]?(?:x|times|fold)\b|tenfold/i],
  ['netflix', AI, /^(?!.*\b(?:agents?|agentic|coding|AI videos?|video clips?)\b)/i, /\b(?:netflix|streaming|youtube)\b/i, /electric|energy|power|watt|emission|carbon/i],
  ['flight', AI, /\b(?:flights?|flying|aviation|airlines?|air travel)\b/i, /carbon|emission|climate|co2|co₂|footprint/i],
  ['world-share', DC, WORLD_SHARE, NOT_ANOTHERS_SHARE],
  ['nuclear-restarts', /three mile island|crane clean energy|\bnuclear\b/i, /restart|reopen|reviv|bring(?:ing)? back/i],
  ['coal-kept-open', /\bcoal\b/i, EITHER, /open|delay|retire|clos|extend|keep|kept|shut/i],
  ['air-pollution', DC, /^(?!.*\b(?:water|rivers?|noise|light)\b).*(?:pollut|\bsmog\b|\bfumes\b|particulate|\bair quality\b)/is, /\b(?:kill\w*|deaths?|die|dies|died|dying|deadly|premature\w*|asthma|lungs?|cancer|sick\w*|health)\b/i],
  ['home-values', DC, /\b(?:homes?|houses?|propert(?:y|ies))\b.{0,60}\b(?:los(?:e|es|t|ing)|drop\w*|fall\w*|fell|gain\w*)\b.{0,30}\bvalue\b/i],
  ['home-values', DC, /\b(?:home|house|housing|property|real estate)(?:['’]?s)? (?:values?|prices?)\b|\bvalue of (?:[\w’']+ ){0,3}(?:homes?|houses?|propert(?:y|ies))\b/i, /\b(?:lower|drop|fall|fell|hurt|harm|reduc|declin|decreas|los(?:e|t|s|ing)|rais|ris(?:e|ing)|increas|plung|sink|tank|affect|impact|wip)\w*/i],
  ['new-gas-plants', /\b(?:natural gas|gas[ -]fired|gas (?:power )?(?:plants?|turbines?))\b/i, EITHER],
  ['blackouts', EITHER, /\b(?:blackouts?|brownouts?|power (?:cuts?|outages?)|outages|(?:power|electricity) shortages?|short of (?:power|electricity)|load[ -]shed\w*|grid (?:failures?|collapse))\b/i],
  ['bills', EITHER, /\b(?:(?:electric(?:ity)?|power|energy|utility|household) (?:bills?|rates?|prices?|costs?)|ratepayers?)\b/i, /rais|ris|high|increas|push|driv|surg|soar|jump|pay|climb|doubl|tripl|hik|spik|up\b/i],
  ['renewable-claims', TECH, /100 ?(?:%|percent|per cent)|entirely|matched/i, /renewable|clean (?:energy|power)|green (?:energy|power)/i],
  ['renewable-claims', EITHER, /100 ?(?:%|percent|per cent)|entirely|matched/i, /renewable|clean (?:energy|power)|green (?:energy|power)/i],
  ['big-tech-emissions', TECH, /emissions|carbon footprint/i, /ris|rose|increas|grow|grew|jump|climb|surg|higher|\bup\b/i],
  ['heat-reuse', DC, /waste heat|district heat|heat(?:ing)? (?:homes|houses|reuse)|\bheat\b.{0,60}\b(?:homes|houses)\b|warm(?:ing)? (?:\w+ )?(?:homes|houses)/i],
  ['can-ai-cut-emissions', AI, /\b(?:cut|reduc|lower|offset|sav)\w*/i, /emissions|carbon/i, /more\b.{0,40}\bthan|outweigh|offset|\bnet\b/i],
  ['backup-generators', DC, /\b(?:diesel|back[ -]?up|emergency|standby)[ -](?:[\w-]+ ){0,2}generators?\b/i],
  ['data-centre-noise', DC, /\b(?:noise|noisy|hum|humming|loud|decibels?)\b/i],
  ['golf-courses', DC, /\bgolf(?:ing)?\b/i, /\bwater\w*|\bgallons?\b|\blit(?:re|er)s?\b|irrigat/i, /\b(?:less|more|fewer|than|same|as (?:much|little)|compared|dwarfs?|times)\b/i],
  ['water-pollution', DC, /\b(?:pollut|contaminat|poison|toxic|dirty|muddy|brown|sediment|nitrates?|bacteri)\w*/i, /\b(?:waters?|wells?|aquifers?|rivers?|groundwater)\b/i],
  // Not every amount of water: “cooled with reclaimed wastewater, 2 million gallons a day” got this note until 1 January 2027.
  ['drinking-water', DC, /\b(?:drinking|potable|tap|mains|municipal|fresh)[ -]?(?:[a-z]+ )?water\b/i, /^(?!.*(?:waste ?water|sewage|reclaimed|recycled|non-potable))/i],
  ['bills', DC, BILLS_UP, NOT_OTHER_BILLS],
  ['drinking-water', DC, NO_WATER, THE_SITE],
  ['big-data-centre', DC, AS_HOMES, POWERISH, NOT_A_SUPPLY],
  ['jobs', DC, /\bjobs?\b(?! (?:Act|Bill)\b)/i, /creat|bring|permanent|construction|full[- ]time|promis|hundreds|thousands|local|hire|\d/i],
  ['reasoning', /\b(?:reasoning|thinking) (?:models?|modes?)\b|deep research/i, POWERISH],
  ['pictures-and-video', AI, /\b(?:images?|pictures?|videos?)\b/i, /generat|creat|mak(?:e|ing)/i, /electric|energy|power|watt|charg(?:e|ing)\b/i],
  ['training-vs-using', /\btrain(?:ing|ed)?\b/i, /\bmodels?\b|\bGPT\b|\bA\.?I\b/i, POWERISH],
  ['one-question', AI, /\b(?:one|single|each|every|average|per|a)\s+(?:[\w-]+\s+){0,2}(?:query|question|prompt|request|message|response|answer)\b/i, POWERISH],
  ['us-share', DC, PCT, /\bU\.?S\.?\b|United States|America|\bnational\b/, POWERISH],
  ['ai-total', AI, /^(?:(?!.*data[ -]?cent)|.*\bA\.?I\b)/is, /\bas much (?:[\w-]+ ){0,4}as\b|\bmore (?:[\w-]+ ){0,3}than\b/i, /\b(?:countr(?:y|ies)|nations?|Sweden|Netherlands|Argentina|Ireland|Japan|France|Belgium|Austria)\b/i, POWERISH],
  ['efficiency-rebound', /efficien/i, /\bchips?\b|\bmodels?\b|hardware/i, /\bAI\b|data[ -]?cent/i, POWERISH],
  ['is-ai-the-reason', AI, DC, /\bwhy\b|\breasons?\b|because|driv|fuell?|behind|thanks to/i, /(?:electric|power|energy)\w* (?:demand|use|consumption|growth|needs)|more (?:electric|power|energy)/i],
  ['should-i-stop', AI, /bad for|destroy|killing|harm|terrible|wreck|ruin/i, /planet|environment|climate|\bEarth\b/i],
];

/** Which answers a few typed words are about, by the same rules. What people type here is about AI or data centres, so those
 *  need not be said. In the rules' order, one for each thing. */
export function claimsLike(text: string): string[] {
  const out: string[] = [], t = text.replace(/\bHum\b/g, ' ').trim(); if (t.length < 12) return out; // this site, not a noise
  for (const [slug, ...all] of RULES) if (!out.includes(slug) && !SAME_THING.some((g) => g.includes(slug) && out.some((o) => g.includes(o))) && all.every((re) => ABOUT.has(re) || re.test(t))) out.push(slug);
  return out.slice(0, 2);
}

/** Places Hum has a page on, offered once at the end when the text is about data centres. */
export const PLACES: [slug: string, name: RegExp][] = [
  ['loudoun', /\bLoudoun\b|\bAshburn\b/], ['virginia', /\bVirginia\b/], ['texas', /\bTexas\b|\bERCOT\b/], ['oregon', /\bOregon\b/], ['georgia-bills', /\bGeorgia\b/], ['phoenix-water', /\bArizona\b|\bPhoenix\b/],
  ['ohio', /\bOhio\b/], ['michigan', /\bMichigan\b(?! (?:City|State|Avenue|Ave))/], ['indiana', /\bIndiana\b(?! (?:University|Jones))|\bIndianapolis\b/], ['new-york', /\bNew York\b(?! (?:Times|Post|Magazine|Stock|University|\())/], ['new-mexico', /\bNew Mexico\b/], ['north-carolina', /\bNorth Carolina\b/], ['iowa', /\bIowa\b(?! City\b)|\bDes Moines\b/], ['nebraska', /\bNebraska\b|\bOmaha\b(?! Beach)/], ['nevada', /\bNevada\b(?!, (?:Iowa|Missouri))|\bLas Vegas\b|\bLake Tahoe\b/], ['illinois', /\bIllinois\b(?! Tool)|\bChicago\b(?! Tribune| Sun)/], ['pennsylvania', /\bPennsylvania\b(?! Avenue)|\bPhiladelphia\b(?! Inquirer)/], ['california', /\bCalifornia\b/], ['louisiana', /\bLouisiana\b/], ['memphis', /\bMemphis\b|\bSouthaven\b/],
  ['ireland', /\bIreland\b|\bDublin\b/], ['uk', /\bU\.?K\.?\b|\bBritain\b|\bEngland\b|\bScotland\b|\bWales\b/], ['germany', /\bGermany\b|\bFrankfurt\b/], ['spain', /\bSpain\b|\bAragon\b/], ['india', /\bIndia\b/], ['singapore', /\bSingapore\b/],
  ['canada', /\bCanada\b|\bAlberta\b|\bQuebec\b/], ['australia', /\bAustralia\b/], ['brazil', /\bBrazil\b/], ['queretaro', /\bQuer[ée]taro\b/], ['uae', /\bUAE\b|\bAbu Dhabi\b|\bDubai\b|\bEmirates\b/], ['south-africa', /\bSouth Africa\b|\bEskom\b/], ['africa', /\bNigeria\b|\bKenya\b/],
  ['france', /\bFrance\b/], ['netherlands', /\bNetherlands\b|\bAmsterdam\b/], ['sweden', /\bSweden\b/], ['norway', /\bNorway\b/], ['denmark', /\bDenmark\b|\bCopenhagen\b/], ['finland', /\bFinland\b|\bHelsinki\b/], ['italy', /\bItaly\b|\bMilan\b|\bLombardy\b/], ['poland', /\bPoland\b|\bWarsaw\b/], ['belgium', /\bBelgium\b|\bWallonia\b/], ['south-korea', /\bSouth Korea\b|\bSeoul\b/], ['thailand', /\bThailand\b|\bBangkok\b/], ['china', /\bChina\b/], ['japan', /\bJapan\b/], ['johor-water', /\bJohor\b/], ['malaysia', /\bMalaysia\b/], ['chile', /\bChile\b/],
];

/** Famous figures Hum has followed back (`traces`), as news stories repeat them. Each needs the figure itself in the
 *  sentence, so a story about something else that happens to be tenfold gets no note. */
export const TRACED: [id: string, ...all: RegExp[]][] = [
  ['ten-google-searches', AI, /\bsearch(?:es)?\b/i, /\b(?:10|ten)[ -]?(?:x|times|fold)\b|\btenfold\b|\b2\.9 ?(?:Wh|watt[ -]?hours?)\b/i, /electric|energy|power|watt|\bWh\b/i],
  ['bottle-every-question', AI, BOTTLE, ONE_ASK, SWALLOWS, NOT_A_PERSON, NOT_MANY_ASKS],
  ['five-cars', /\bA\.?I\b|\bmodels?\b|\btrain(?:ing|ed)?\b/i, /\b(?:five|5)(?: \w+){0,2} (?:cars?|automobiles?)\b|\b626,?[01]\d\d (?:pounds|lbs?)\b|\b28[34] (?:metric )?ton(?:ne)?s\b/i, /carbon|emi(?:t|ssion)|co2|co₂|lifetime/i],
  ['picture-phone-charge', AI, /\b(?:images?|pictures?)\b/i, /\bcharg(?:e|es|ing)(?: of)?(?: [\w’']+){0,3} (?:smart)?phones?\b|\b(?:smart)?phones?(?:[’']s)?(?: battery)? charges?\b/i],
  ['five-million-gallons', DC, /\b(?:5|five) million gallons\b/i, /\b(?:a|per|each|every) day\b|\bdaily\b/i],
  ['seventeen-thousand-homes', AI, /\b(?:17,?\d00|17,000|17 thousand|seventeen thousand)\b(?: \w+){0,3} (?:homes|households)\b/i],
  ['as-much-as-ireland', /\bA\.?I\b|artificial intelligence|\bgoogle\b/i, /\b(?:as much|the same|same amount|equal|equivalent|rival\w*|match\w*|comparable)\b.{0,80}\bIreland\b/i, POWERISH],
  ['italy-3-9-twh', /\bItal(?:y|ian)\b/, /\b3[.,]9\d? ?TWh\b/i],
];

/** Words from the glossary worth a note, at their first use. */
export const WORDS: [id: string, word: RegExp][] = [
  ['pue', /\bPUE\b|power usage effectiveness/i], ['hyperscaler', /\bhyperscalers?\b/i], ['behind-the-meter', /\bbehind[ -]the[ -]meter\b/i], ['ppa', /\bpower purchase agreements?\b|\bPPAs?\b/],
  ['load-shedding', /\bload[ -]shed(?:ding)?\b|\brolling blackouts?\b/i], ['inference', /\binference\b/i], ['scopes', /\bscope [123]\b/i], ['certificate', /\brenewable energy (?:certificates?|credits?)\b|\bRECs\b/],
  ['market-based', /\b(?:market|location)-based\b/i], ['carbon-intensity', /\bcarbon intensity\b/i], ['ratepayer', /\bratepayers?\b/i], ['rebound', /\bJevons\b|\brebound effect\b/i], ['district-heating', /\bdistrict heating\b/i],
];

/* ---------- sizes ---------- */

const MULT: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
const UNIT_WORD = '(?:[kMGT]Wh|Wh|[kMGT]W|(?:kilo|mega|giga|tera)?watt[ -]?hours?|(?:kilo|mega|giga|tera)watts?|(?:Kilo|Mega|Giga|Tera)watt[ -]?hours?|(?:Kilo|Mega|Giga|Tera)watts?)';
/** The digits are capped, and a match can't start inside a longer number, so a page of digits is read once and not over and over. */
const SIZE = new RegExp(`(^|[^\\d.,]|\\D,)(\\d[\\d,]{0,14}(?:\\.\\d{1,9})?)[ -]?(?:(thousand|million|billion|trillion)[ -])?(${UNIT_WORD})\\b`, 'g');
/** A size said per hour. Not "20 MW an hour ago" or "a 500 MW hourly average", which say when, or what kind of figure. */
const PER_HOUR = /^\s?(?:\/ ?h\b|per hour\b|an hour\b(?! (?:ago|later|earlier|before|after|away|from|into)\b)|each hour\b|hourly\b(?=\s*(?:[.,;:!?)”"]|$)))/i;
/** A size said per year: as wrong as per hour, unless it is what somebody adds or builds each year. */
const PER_YEAR = /^\s?(?:of (?:electricity|power|energy) )?(?:\/ ?(?:yr|year)\b|(?:a|per|each|every) year\b|annually\b)/i;
const ADDS = /\b(?:add|build|built|install|deploy|grow|grew|expan|contract|sign|connect|order|buy|bought|sell|sold|approv|new)\w*\b[^.]{0,60}$/i;
/** What makes or stores electricity isn't what a data centre uses, and a kettle isn't a site: no homes for those. */
const NOT_A_USE_AFTER = /^\s?(?:of )?(?:[\w-]+ ){0,2}(?:solar|wind|batter(?:y|ies)|gas|nuclear|turbines?|reactors?|coal|hydro\w*|renewables?|storage)\b/i;
const NOT_A_USE_BEFORE = /\b(?:solar|wind|batter(?:y|ies)|gas plant|power (?:plant|station)|reactors?|turbines?|kettles?|ovens?|laptops?|heaters?|hair ?dryers?|microwaves?|cars?|chargers?)\b[^.;]{0,30}$/i;
const A_PLANT = /\b(?:plant|station|(?:solar|wind) farm|capacity|generators?)\s+(?:of|is|with)\s+(?:(?:about|around|up to|nearly)\s+)?$/i;
/** "A query uses 3 watts", "9 cents per kW": an amount was meant. */
const ASK_WATTS = /\b(?:quer(?:y|ies)|questions?|prompts?|searche?s?)\b[^.]{0,60}?(\d[\d,]{0,6}(?:\.\d{1,4})?[ -]?(?:watts?|W))\b(?![ -]?h(?:ou)?rs?\b|h)/;
const PRICE_PER_KW = /\d(?:[\d.]{0,6}) ?(?:cents?|¢|pence|p)(?: |\/)?(?:per |a |an |\/ ?)?(?:kW|kilowatts?)\b(?![ -]?h)/;
/** "1 200 MW": twelve hundred, or something numbered 1 and then 200 MW? Nobody can tell from the words, so no note. */
const splitNumber = (digits: string, before: string) => /^\d{3}(?!\d)/.test(digits) && /(?:^|[^\d.,])\d{1,3}(?: \d{3})* $/.test(before);
/** "MW", "megawatt-hours", "gigawatts" -> the converter's unit. */
export function unitOf(w: string): Unit | null {
  if (w in ENERGY_UNITS || w in POWER_UNITS) return w as Unit;
  const m = /^(kilo|mega|giga|tera)?watt([ -]?hours?)?s?$/i.exec(w);
  if (!m) return null;
  const p = { kilo: 'k', mega: 'M', giga: 'G', tera: 'T' }[(m[1] ?? '').toLowerCase()] ?? '';
  const u = `${p}W${m[2] ? 'h' : ''}`;
  return u in ENERGY_UNITS || u in POWER_UNITS ? (u as Unit) : null;
}

export interface ReadData {
  answers: { slug: string; q: string; stamp?: Stamp; /** The claim the stamp is about, as people say it. */ heard?: string; plain: string }[];
  glossary: Pick<GlossaryTerm, 'id' | 'term' | 'plain'>[];
  ladder: Rung[];
  water: WaterData;
  co2: Co2Data;
  /** The figures Hum has followed back to where they began. */
  traces?: { id: string; slug: string; heard: string; short: string }[];
}
export const readData = (src: AnswersSource): ReadData => ({
  answers: src.answers.map((a) => ({ slug: a.slug, q: a.q, ...(a.stamp ? { stamp: a.stamp, heard: a.heard! } : {}), plain: a.plain })),
  glossary: (src.glossary ?? []).map(({ id, term, plain }) => ({ id, term, plain })),
  ladder: src.ladder,
  water: waterData(src),
  co2: co2Data(src),
  ...(src.traces ? { traces: src.traces.map(({ id, slug, heard, short }) => ({ id, slug, heard, short })) } : {}),
});

export type Kind = 'claim' | 'trace' | 'size' | 'slip' | 'word';
/** These two are about a whole sentence; the others mark their own few letters. */
const whole = (k: Kind) => k === 'claim' || k === 'trace';
export interface Note { n: number; kind: Kind; start: number; end: number; quote: string; slug?: string; id?: string; /** The chain on /traced for a figure in this sentence. */ traced?: string; text: string; /** The sentence says “no” or “not”: Hum’s verdict would be about the opposite, so none is shown. */ turned?: true }

/** A size in everyday words: two comparisons at most. */
export function sizeWords(wh: number, power: boolean, ladder: Rung[], home?: LocalHome | null): string {
  const l = new Map(lines(wh, ladder, home).map((x) => [x.key, x]));
  const say = (k: string) => { const x = l.get(k); return x ? `${x.big.replace(/^The same$/, 'the same')} ${x.rest}` : null; };
  const small = wh < ladder.find((r) => r.key === 'home')!.wh;
  const share = l.get('all'), big = share && wh >= 0.001 * ladder.find((r) => r.key === 'all')!.wh;
  const parts = small ? [say('phone') ?? say('question')] : [say('home'), big ? say('all') : null];
  const said = parts.filter(Boolean).join(', or ');
  if (!said) return '';
  if (!power) return `About ${said}.`;
  const site = wh / HOURS_A_YEAR <= 10 * POWER_UNITS.GW && wh / HOURS_A_YEAR >= POWER_UNITS.MW; // bigger than any one site: a region or a whole grid; smaller: a rack or a room
  return `At that rate all year, about ${said}.${site ? ' A real site runs below its full size.' : ''}`;
}

/** The word that may turn a sentence round, or null. “The campus uses almost no water” must never carry the verdict on
 *  “Data centres use drinking water”: until 1 January 2027 it did, and a press release got a stamp that wasn’t about it. */
export function turnedBy(sentence: string): string | null {
  const s = sentence.replace(/\bnot (?:only|just|merely)\b|\bno (?:doubt|wonder|surprise|(?:longer|more|later|fewer|less|earlier|higher|bigger|larger) than)\b/gi, ' ');
  return /\b(?:no|not|never|none|nobody|nothing|without|hardly|barely|neither|nor|cannot|zero|myth|untrue|debunked|false(?:ly)?)\b|\b(?:ca|wo|do|does|did|is|are|was|were|has|have|had|would|could|should)n[’']t\b/i.exec(s)?.[0] ?? null;
}

/** A “not” that only gives the reason or the time (“… because the grid cannot connect it before 2031”) doesn't turn the
 *  sentence, as long as that part says nothing of the claim itself. */
function turnedFor(sentence: string, all: RegExp[]): string | null {
  const parts = sentence.split(/,?\s(?=(?:because|since|until|before|unless|after)\b)/i);
  return turnedBy(parts.filter((x, i) => i === 0 || all.some((re) => re.test(x))).join(' '));
}

/** In a story about Britain, Ireland or Georgia, a claim about bills gets the page about bills there, not the one with Ohio's dollars. */
const BILLS_THERE: [slug: string, place: RegExp][] = [['uk-bills', /\bU\.?K\.?\b|\bBritain\b|\bEngland\b|\bScotland\b|\bWales\b|\bOfgem\b/], ['ireland-bills', /\bIreland\b|\bDublin\b/], ['georgia-bills', /\bGeorgia Power\b|\bAtlanta\b/]];

interface Rule { slug: string; plain: string; heard?: string; all: RegExp[] }
/** The rules that can match in this story: what it is about is worked out once, not again for every sentence. */
function rulesFor(story: string, d: ReadData): Rule[] {
  const by = new Map(d.answers.map((a) => [a.slug, a])), about = new Map([...ABOUT].map((re) => [re, re.test(story)]));
  const there = BILLS_THERE.filter(([, re]) => re.test(story)), bills = there.length === 1 && !/\bPJM\b|\bOhio\b|\bVirginia\b/.test(story) ? there[0]![0] : 'bills';
  return RULES.flatMap(([rule, ...all]) => {
    const slug = rule === 'bills' ? bills : rule, a = by.get(slug);
    return a && all.every((re) => about.get(re) ?? true) ? [{ slug, plain: a.plain, heard: a.heard, all: all.filter((re) => !ABOUT.has(re)) }] : [];
  });
}

/** Everything Hum has to say about one paragraph, in reading order. `seen` spans the article: one note a claim, one a word. */
function readParagraph(p: string, rules: Rule[], d: ReadData, seen: Set<string>, home?: LocalHome | null): Omit<Note, 'n'>[] {
  const out: Omit<Note, 'n'>[] = [];
  // Sentences: a full stop inside "U.S." or "1.2" doesn't end one.
  for (const m of p.matchAll(/(?:\b[A-Z][.](?=[A-Z ])|[.](?=\d)|[^.!?])+[.!?]*["”’)]*/g)) {
    const s = m[0], at = m.index + (s.length - s.trimStart().length), text = s.trim();
    if (text.length < 12 || text.length > 700) continue; // a "sentence" this long is a page's menus, not prose
    const taken: string[] = []; // a claim noted earlier in the story takes no place, but still speaks for its group
    let added = 0;
    for (const { slug, plain, heard, all } of rules) {
      if (added === 2) break;
      if (taken.includes(slug) || SAME_THING.some((g) => g.includes(slug) && taken.some((t) => g.includes(t)))) continue;
      if (!all.every((re) => re.test(text))) continue;
      taken.push(slug);
      const no = turnedFor(text, all), turned = !!no && !!heard && !turnedBy(heard), key = turned ? `turned:${slug}` : slug;
      if (seen.has(key)) continue;
      seen.add(key);
      added++;
      out.push({ kind: 'claim', start: at, end: at + text.length, quote: text, slug, ...(turned
        ? { turned: true as const, text: `This sentence has a “${no!.toLowerCase()}” in it, so it may say the opposite of the claim Hum has checked: ${heard} Hum’s verdict is about that claim, not this sentence.` }
        : { text: plain }) });
    }
    for (const [id, ...all] of TRACED) {
      const t = d.traces?.find((x) => x.id === id);
      if (!t || seen.has(`trace:${id}`) || !all.every((re) => re.test(text))) continue;
      seen.add(`trace:${id}`);
      const same = out.find((x) => x.kind === 'claim' && x.start === at && x.slug === t.slug && !x.turned);
      if (same) same.traced = id; // one thing, one note
      else out.push({ kind: 'trace', start: at, end: at + text.length, quote: text, traced: id, text: t.short });
    }
  }
  for (const m of p.matchAll(SIZE)) {
    const [all, before, digits, many, word] = m as unknown as [string, string, string, string | undefined, string];
    const unit = unitOf(word), n = typedNumber(digits) * (many ? MULT[many]! : 1), start = m.index + before.length;
    const at = m.index + all.length, tail = p.slice(at, at + 40), head = p.slice(Math.max(0, start - 90), start).replace(/^.*[.!?] /, '');
    const slip = (to: number, text: string) => out.push({ kind: 'slip', start, end: to, quote: p.slice(start, to), text });
    const yearly = /^(?:[kMGT]W|(?:kilo|mega|giga|tera)watts?)$/i.test(word) && PER_YEAR.exec(tail);
    if (yearly && !ADDS.test(head)) { slip(at + yearly[0].length, `“${word}” says how fast electricity is used, not how much in a year. Usually the writer means ${/^.W$/.test(word) ? `${word}h` : `${word.replace(/s$/, '')}-hours`} a year.`); continue; }
    if (!unit || !Number.isFinite(n) || n <= 0 || splitNumber(digits, p.slice(Math.max(0, start - 16), start))) continue;
    const power = isPower(unit), end = m.index + all.length, rest = p.slice(end, end + 24);
    const hour = power && PER_HOUR.exec(rest);
    if (hour) {
      out.push({ kind: 'slip', start, end: end + hour[0].length, quote: p.slice(start, end + hour[0].length), text: `“${word}” already says how fast electricity is used, so “${hour[0].trim()}” doesn’t belong after it. Usually the writer means ${digits}${many ? ` ${many}` : ''} ${word}, or an amount in ${unit}h.` });
      continue;
    }
    if (power && /\bstor(?:e|es|ed|ing)\s+(?:(?:about|around|up to|nearly)\s+)?$/i.test(head)) { slip(end, `What a battery holds is counted in ${unit}h. “${word}” only says how fast it can be filled or emptied.`); continue; }
    if (!power && A_PLANT.test(head) && !/^\s?(?:a|per|each|every) (?:day|year|month)/i.test(tail)) { slip(end, `“${word}” counts an amount of electricity. The size of a plant is given in ${unit.replace(/h$/, '')}, so one of the two is probably a slip.`); continue; }
    if (NOT_A_USE_AFTER.test(tail) || NOT_A_USE_BEFORE.test(head)) continue;
    const wh = n * (power ? POWER_UNITS[unit as keyof typeof POWER_UNITS] * HOURS_A_YEAR : ENERGY_UNITS[unit as keyof typeof ENERGY_UNITS]);
    const key = `size:${energyText(wh)}`;
    if (seen.has(key)) continue;
    const world = d.ladder.find((r) => r.key === 'all')!.wh;
    if (power && wh > 1.5 * world && DC.test(`${head} ${tail}`)) { seen.add(key); slip(end, `At that rate all year, it would be about ${about(wh / world)} times what all the world’s data centres use. ${unit}h or TWh may be meant.`); continue; }
    const said = sizeWords(wh, power, d.ladder, home);
    if (said) { seen.add(key); out.push({ kind: 'size', start, end, quote: p.slice(start, end), text: said }); }
  }
  const ask = seen.has('about') ? ASK_WATTS.exec(p) : null, price = PRICE_PER_KW.exec(p);
  if (ask) { const start = ask.index + ask[0].length - ask[1]!.length; out.push({ kind: 'slip', start, end: start + ask[1]!.length, quote: ask[1]!, text: 'Watts say how fast electricity is used. What one question takes is an amount, in watt-hours (Wh), so that is probably what the writer means.' }); }
  if (price) out.push({ kind: 'slip', start: price.index, end: price.index + price[0].length, quote: price[0], text: 'Electricity is sold by the kilowatt-hour (kWh), an amount. A kilowatt (kW) says how fast it is used, so “kWh” is probably meant.' });
  // Water, in a story about data centres or AI. What leaks out of a town's pipes isn't a site's use.
  if (seen.has('about')) for (const f of waterIn(p)) {
    if (/\bleak/i.test(p.slice(Math.max(0, f.start - 60), f.end + 40))) continue;
    const key = `water:${Math.round(f.litres)}:${f.per}`, said = seen.has(key) ? '' : foundWords(f, d.water);
    if (said) { seen.add(key); out.push({ kind: 'size', start: f.start, end: f.end, quote: f.quote, text: said }); }
  }
  if (seen.has('about')) for (const f of co2In(p)) {
    const key = `co2:${f.t}`, said = seen.has(key) ? '' : foundCo2Words(f, d.co2);
    if (said) { seen.add(key); out.push({ kind: 'size', start: f.start, end: f.end, quote: f.quote, text: said }); }
  }
  for (const [id, re] of WORDS) {
    const g = d.glossary.find((x) => x.id === id), m = re.exec(p);
    if (!g || !m || seen.has(`word:${id}`)) continue;
    if (out.some((x) => x.kind !== 'claim' && m.index < x.end && m.index + m[0].length > x.start)) continue;
    seen.add(`word:${id}`);
    out.push({ kind: 'word', start: m.index, end: m.index + m[0].length, quote: m[0], id, text: g.plain });
  }
  // By where it is marked: a claim's number sits at the end of its sentence.
  return out.sort((a, b) => a.end - b.end || a.start - b.start);
}

export interface Reading { paragraphs: { text: string; notes: Note[] }[]; places: string[]; count: Record<Kind, number>; about: boolean }

/** An AI's answer comes with markdown and long addresses: only the words are read and shown. */
const plainOf = (t: string) => t.replace(/!?\[([^\[\]\n]{0,300})\]\(\s*<?https?:[^)\s]{1,2000}>?\s*\)/g, '$1').replace(/https?:\/\/(?:www\.)?([a-z\d.-]{3,80})(?:\/[^\s<>"')\]]*)?/gi, '$1').replace(/\*\*|__/g, '').replace(/^#{1,6} +/gm, '');

export function read(input: string, d: ReadData, home?: LocalHome | null): Reading {
  const text = plainOf(input.slice(0, READ_MAX).replace(/\r/g, '').replace(/\u00a0/g, ' '));
  const seen = new Set<string>(), count: Record<Kind, number> = { claim: 0, trace: 0, size: 0, slip: 0, word: 0 };
  let n = 0;
  const rules = rulesFor(text, d); if (DC.test(text) || AI.test(text)) seen.add('about');
  const paragraphs = text.split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).map((p) => {
    const notes = readParagraph(p, rules, d, seen, home).map((x) => ({ ...x, n: ++n }));
    for (const x of notes) count[x.kind]++;
    return { text: p, notes };
  });
  const about = DC.test(text) || AI.test(text);
  const has = new Set(d.answers.map((a) => a.slug));
  const places = DC.test(text) ? PLACES.filter(([slug, re]) => has.has(slug) && !seen.has(slug) && re.test(text)).map(([s]) => s).slice(0, 4) : [];
  return { paragraphs, places, count, about };
}

/** For /where: which of these claims is one Hum has checked? `all` is the whole answer, which says what it is about. */
export function checkedAmong(claims: string[], all: string, d: ReadData): (Note | null)[] {
  const about = `${AI.test(all) ? 'AI ' : ''}${DC.test(all) ? 'data centres ' : ''}`;
  return claims.map((c) => read(`${c.replace(/\s+/g, ' ').replace(/([^.!?])$/, '$1.')}${about ? `\n${about}` : ''}`, d).paragraphs[0]?.notes.find((n) => n.kind === 'claim') ?? null);
}

/* ---------- on the page ---------- */

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** "6 notes: 2 claims Hum has looked into, 3 sizes and 1 word." */
export function summary(r: Reading): string {
  const c = r.count, total = c.claim + c.trace + c.slip + c.size + c.word;
  if (!total) return r.about ? 'Hum has no notes on this one.' : 'This doesn’t seem to be about AI or data centres.';
  const parts = [c.claim && many(c.claim, 'claim Hum has looked into', 'claims Hum has looked into'), c.trace && many(c.trace, 'number Hum has followed back', 'numbers Hum has followed back'), c.slip && many(c.slip, 'unit that looks wrong', 'units that look wrong'), c.size && many(c.size, 'size', 'sizes'), c.word && many(c.word, 'word', 'words')].filter(Boolean) as string[];
  return `${many(total, 'note', 'notes')}: ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]}.`;
}

/** The paragraph with its marks. Claims wrap their sentence; sizes, slips and words mark their own few letters. */
export function markedHtml(p: string, notes: Note[]): string {
  const open = new Map<number, string>(), close = new Map<number, string>();
  const add = (m: Map<number, string>, i: number, s: string, front = false) => m.set(i, front ? s + (m.get(i) ?? '') : (m.get(i) ?? '') + s);
  const ref = (x: Note) => `<a class="rd-n" href="#n${x.n}" id="r${x.n}" aria-label="Note ${x.n}">${x.n}</a>`;
  for (const x of notes) {
    // Two notes on one sentence share its underline.
    const again = whole(x.kind) && notes.some((y) => whole(y.kind) && y.start === x.start && y.n < x.n);
    if (again) add(close, x.end, ref(x));
    else if (whole(x.kind)) { add(open, x.start, '<span class="rd-said">', true); add(close, x.end, `</span>${ref(x)}`); }
    else { add(open, x.start, `<mark class="rd-${x.kind}">`); add(close, x.end, `</mark>${ref(x)}`, true); }
  }
  let out = '';
  for (let i = 0; i <= p.length; i++) out += (close.get(i) ?? '') + (open.get(i) ?? '') + (i < p.length ? esc(p[i]!) : '');
  return out;
}

const LEAD: Record<Kind, string> = { claim: 'Hum has checked a claim like this', trace: 'Where this number comes from', size: 'How big that is', slip: 'Check this unit', word: 'What that means' };
export function noteHtml(x: Note, d: ReadData): string {
  const a = x.slug ? d.answers.find((y) => y.slug === x.slug) : undefined;
  const g = x.id ? d.glossary.find((y) => y.id === x.id) : undefined;
  const lead = x.kind === 'claim' && (!a?.stamp || x.turned) ? 'Hum has a page on this' : g ? g.term : LEAD[x.kind];
  const t = x.traced ? d.traces?.find((y) => y.id === x.traced) : undefined, back = t ? `<a href="/traced#${t.id}">${x.kind === 'trace' ? 'Follow it back, step by step' : 'Where that number comes from'}</a>` : '';
  if (x.kind === 'trace') return `<li id="n${x.n}" class="rd-note k-trace"><p class="rd-lead"><a href="#r${x.n}" class="rd-back num" aria-label="Back to the text, note ${x.n}">${x.n}</a> ${esc(lead)}</p><p class="rd-heard">${esc(t!.heard)}</p><p>${esc(x.text)} ${back}</p></li>`;
  const more = a ? `<a href="/q/${a.slug}">See the sources</a>` : x.kind === 'size' ? '<a href="/convert">Convert another</a>' : g ? `<a href="/glossary#${g.id}">Glossary</a>` : '';
  const stamp = x.turned ? undefined : a?.stamp;
  const reply = stamp ? `<p class="rd-links">${more}${back}${replyLink(a!.slug, `this, note ${x.n}`)}</p>` : '';
  return `<li id="n${x.n}" class="rd-note k-${x.kind}"><p class="rd-lead"><a href="#r${x.n}" class="rd-back num" aria-label="Back to the text, note ${x.n}">${x.n}</a> ${esc(lead)}</p>${stamp ? `<p class="rd-heard">${esc(a!.heard ?? a!.q)} <span class="rd-stamp s-${stamp === 'NOBODY KNOWS' ? 'nobody' : stamp.toLowerCase()}">${esc(stamp)}</span></p>` : a && !x.turned ? `<p class="rd-heard">${esc(a.q)}</p>` : ''}<p>${esc(x.text)}${reply ? '' : ` ${more}${back ? ` ${back}` : ''}`}</p>${reply}</li>`;
}

export function readingHtml(r: Reading, d: ReadData): string {
  const by = new Map(d.answers.map((a) => [a.slug, a]));
  return `<h1 id="rd-sum" tabindex="-1">${esc(summary(r))}</h1>
<p class="rd-care muted">Hum matches words, it doesn’t judge the article. No note means Hum found no match, not that a sentence is right.</p>
<div class="rd-text">${r.paragraphs.map((p) => `<div class="rd-row"><p class="rd-p">${markedHtml(p.text, p.notes)}</p>${p.notes.length ? `<ol class="rd-notes">${p.notes.map((x) => noteHtml(x, d)).join('')}</ol>` : ''}</div>`).join('')}</div>
${r.places.length ? `<h2 class="rd-h">Places in this story</h2><ul class="rows">${r.places.map((s) => `<li><a href="/q/${s}"><span>${esc(by.get(s)!.q)}</span><span></span><span class="sub">${esc(by.get(s)!.plain)}</span></a></li>`).join('')}</ul>` : ''}
<p class="rd-do"><button type="button" class="btn" id="rd-copy">Copy Hum’s notes</button><button type="button" class="btn" id="rd-again">Read another</button><span class="muted" id="rd-done" aria-live="polite"></span></p>`;
}

/** The notes as plain text, each with the words it is about and a link. */
export function notesText(r: Reading, d: ReadData): string {
  const by = new Map(d.answers.map((a) => [a.slug, a]));
  const cut = (s: string) => (s.length > 140 ? `${s.slice(0, 137).trimEnd()}…` : s);
  return `${r.paragraphs.flatMap((p) => p.notes).map((x) => { const a = x.slug ? by.get(x.slug) : undefined; return `“${cut(x.quote)}”\n${a?.stamp && !x.turned ? `The claim Hum checked: ${a.heard} ${a.stamp}. ` : a && !x.turned ? `${a.q} ` : ''}${x.kind === 'trace' ? 'Where this number comes from: ' : ''}${x.text}${a ? ` ${SITE}/q/${a.slug}` : ''}${x.traced ? ` ${SITE}/traced#${x.traced}` : ''}`; }).join('\n\n')}\n\nRead with Hum: ${SITE}${READ_PATH}`;
}

/** Made up by Hum from things people say, and the page says so. */
export const EXAMPLE = `A developer wants to build a 1.2 GW AI data centre outside a small town. Supporters say it will bring hundreds of jobs. Opponents say data centres are already pushing up electricity bills for everyone.

“It will draw 1,200 megawatts per hour,” one resident told the meeting. Another warned that ChatGPT drinks a bottle of water for every email it writes, and that asking it a question takes 10 times the energy of a Google search.

The company, a hyperscaler, promised a PUE of 1.2 and said it would sign a power purchase agreement for new solar farms. Campaigners fear blackouts if more data centres arrive before new power lines do.`;

export function readBody(src: AnswersSource): string {
  const d = readData(src);
  return `<section class="rd" id="rd" aria-labelledby="rd-h">
<script type="application/json" id="read-data">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>${homesData(src)}
<div id="rd-in"><h1 id="rd-h">Read it with Hum</h1>
<p class="lede">Paste a news story about AI and energy. Hum marks what it has checked, puts the numbers in everyday terms and explains the jargon.</p>
<div class="js-only"><label for="rd-t">The story</label><textarea id="rd-t" rows="8" placeholder="Paste the text here" aria-describedby="rd-private"></textarea>
<p class="rd-do"><button type="button" class="btn solid" id="rd-go">Read it</button><button type="button" class="btn" id="rd-paste">Paste and read</button><button type="button" class="btn" id="rd-ex">Try an example</button><span class="muted" id="rd-msg" aria-live="polite"></span></p></div>
<p class="muted" id="rd-private">The text stays in your browser. Nothing is sent, stored or put in a link.</p>
<p>Reading news often? <a href="/anywhere">Add a Hum button to your browser</a>, and skip the copying.</p>
<noscript><p>This page needs scripts to read the text. Without them, <a href="/claims">every claim Hum has checked</a> and <a href="/glossary">the words explained</a> are here.</p></noscript></div>
<div id="rd-out" hidden></div></section>`;
}
