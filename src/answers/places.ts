// The places Hum has an answer on, for /place and /place/{slug} (src/answers/place.ts). Pure: no DOM, no files.
//
// No figure is typed here. A row names an answer and, when only part of it is about the place, how the sentences to
// show begin; the build stops when an answer no longer has that sentence. Names are only for finding a place.

import type { Answer, AnswersSource } from './types';

export const PLACE_PATH = '/place';
export const placeUrl = (slug: string) => `${PLACE_PATH}/${slug}`;

export const REGIONS = ['Europe', 'Asia and the Middle East', 'Africa', 'Oceania', 'The Americas', 'Inside the United States'] as const;

/** What people ask about any place. The page says which of these Hum hasn't checked there. */
export const ASKED = { bills: 'Electricity bills', water: 'Water', cuts: 'Power cuts', noise: 'Noise', plants: 'Gas or coal plants', clean: 'How clean the electricity is' } as const;
export type Asked = keyof typeof ASKED;
const isAsked = (k: string): k is Asked => Object.hasOwn(ASKED, k);
/** "plants|New gas plants" is about gas or coal plants, under a label of its own. */
export const aboutOf = (k: string) => k.split('|')[0]!;
export const labelOf = (k: string) => k.split('|')[1] ?? (isAsked(k) ? ASKED[k] : k);

/** [what it is about, the answer, how its sentences begin]. With no sentences it is the answer's plain line. */
export type Row = [about: Asked | (string & {}), from: string, ...starts: string[]];

export interface Place {
  slug: string;
  name: string;
  /** "in Ireland", "around Phoenix" */
  where: string;
  region: (typeof REGIONS)[number];
  /** The answer the page opens with, and the others that are about this place. */
  main: string;
  also?: string[];
  /** The source of its headline figure, when that isn't the first one the answer cites. */
  source?: string;
  /** What the opening answer is about, when it isn't data centres' share of the electricity. */
  lead?: string;
  /** Finds that share and its year in the opening answer. */
  share?: RegExp;
  /** What the share is of, when it isn't all the electricity used there. */
  of?: string;
  rows: Row[];
  /** Gaps noted in answers about something else: [the answer, how the line begins]. */
  gaps?: [from: string, start: string][];
  /** Only those, when the answers' own gaps are about something else. */
  gapsOnly?: true;
  /** Its name in countries.source.json and in `homes`. */
  country?: string;
  /** Its key in grids.source.json. */
  grid?: string;
  /** What to write as the place in the letter. */
  letter?: string;
  /** Other places on Hum that are part of it, or that it is part of. */
  see?: string[];
  /** What people type to find it. */
  names: string[];
  /** Places Hum has nothing on alone, for which this page is the closest. */
  near?: string[];
  /** The regions in a browser's language tags ("IE" in en-IE). */
  regions?: string[];
}

const PLAIN_SHARE = /^About (?<pct>[\d.]+)%.*? in (?<year>\d{4}(?:-\d\d)?)/;
const EPRI_SHARE = /used (?<pct>[\d.]+)% of the electricity consumed in \w+ in (?<year>\d{4})/;

export const PJM_STATES = ['Delaware', 'Illinois', 'Indiana', 'Kentucky', 'Maryland', 'Michigan', 'New Jersey', 'North Carolina', 'Ohio', 'Pennsylvania', 'Tennessee', 'Virginia', 'West Virginia', 'District of Columbia'];

export const PLACES: Place[] = [
  { slug: 'ireland', name: 'Ireland', where: 'in Ireland', region: 'Europe', main: 'ireland', also: ['ireland-bills'], share: PLAIN_SHARE, country: 'Ireland', letter: 'Ireland',
    rows: [['bills', 'ireland-bills'], ['What is expected next', 'ireland', 'The grid operator, EirGrid', 'Almost all the extra demand'], ['Rules for new data centres', 'ireland', 'Since December 2025 the energy regulator', 'It must also match']],
    names: ['Ireland', 'Republic of Ireland', 'Dublin', 'Cork', 'Eire'], regions: ['IE'] },
  { slug: 'great-britain', name: 'Great Britain', where: 'in Great Britain', region: 'Europe', main: 'uk', also: ['uk-bills'], share: PLAIN_SHARE, country: 'United Kingdom', letter: 'Great Britain',
    rows: [['bills', 'uk-bills'], ['What is planned', 'uk', 'The queue is far bigger', 'Requests to connect data centres', 'NESO had expected about 5.2 GW'], ['What is expected next', 'uk', 'The grid operator, NESO', 'The meters showed', 'NESO’s forecast was', 'In 2026 it lowered'], ['Having your say', 'what-can-i-do', 'In England, for example']],
    gaps: [['delete-emails', 'How much water all UK data centres use']],
    names: ['Great Britain', 'United Kingdom', 'UK', 'Britain', 'England', 'Scotland', 'Wales', 'London', 'Slough'], near: ['Northern Ireland'], regions: ['GB'] },
  { slug: 'germany', name: 'Germany', where: 'in Germany', region: 'Europe', main: 'germany', share: PLAIN_SHARE, country: 'Germany', letter: 'Germany',
    rows: [['Rules for data centres', 'germany', 'Under its Energy Efficiency Act', 'It was to be 100% from 2027', 'A law published at the end of December 2026', 'Data centres that open from July 2026', 'That rises to'], ['What is expected next', 'germany', 'A study for the economy ministry', 'The grid regulator plans']],
    names: ['Germany', 'Deutschland', 'Frankfurt', 'Berlin'], regions: ['DE'] },
  { slug: 'france', name: 'France', where: 'in France', region: 'Europe', main: 'france', source: 'se_cbs_21', share: /has a figure inside that range: (?<pct>[\d.]+)% of France’s electricity in (?<year>\d{4})/, country: 'France', letter: 'France',
    rows: [['Three counts, not the same', 'france', 'About 1% to 1.5% of the electricity', 'ADEME, the state agency', 'RTE, the grid operator, says buildings'], ['What is planned', 'france', 'On 1 November 2025, data centres', 'That is capacity, not energy, and a contract', 'RTE also says the data centres'], ['water', 'france', 'Arcep, the telecoms regulator, collects', 'Together they took 575,000', 'With the water used to make'], ['clean', 'france', 'About 95% of the electricity generated', 'Each kWh caused'], ['Rules for new data centres', 'france', 'A law of 26 May 2026', 'That can speed up'], ['Local dispute', 'france', 'In Marseille, an RTE manager']],
    names: ['France', 'Paris', 'Île-de-France', 'Marseille', 'Lyon', 'Lille', 'Dunkirk', 'Dunkerque', 'Hauts-de-France', 'Fouju', 'Châteauroux', 'Bordeaux', 'Toulouse', 'Strasbourg'], regions: ['FR'] },
  { slug: 'netherlands', name: 'The Netherlands', where: 'in the Netherlands', region: 'Europe', main: 'netherlands', also: ['netherlands-water'], share: PLAIN_SHARE, country: 'Netherlands', letter: 'the Netherlands',
    rows: [['The full power grid', 'netherlands', 'In October 2026 the grid operators', 'The data centres’ trade body says the 15 GW', 'In April 2026 a court ruled'], ['water', 'netherlands-water'], ['Around Middenmeer', 'netherlands-water', 'For 2025, Microsoft reported', 'Together that is about 37 million', 'Microsoft says these sites'], ['Rules for the largest data centres', 'netherlands', 'Since 1 January 2024', 'In August 2026 the government said'], ['clean', 'netherlands', 'In 2025, 49% of what was generated'], ['What is expected next', 'netherlands', 'TenneT expects data centres', 'The trade body says at least seven']],
    names: ['Netherlands', 'Holland', 'Nederland', 'Amsterdam', 'Middenmeer', 'Hollands Kroon', 'Wieringermeer', 'North Holland', 'Noord-Holland', 'Haarlem', 'Haarlemmermeer', 'Schiphol', 'Eemshaven', 'Groningen', 'Lelystad', 'Zeewolde', 'Rotterdam', 'Utrecht', 'The Hague', 'Eindhoven'], regions: ['NL'] },
  { slug: 'italy', name: 'Italy', where: 'in Italy', region: 'Europe', main: 'italy', source: 'it_row', lead: 'Electricity', country: 'Italy', letter: 'Italy', see: ['france', 'spain', 'germany'],
    rows: [['The estimates', 'italy', 'RSE, an energy research body', 'The consultancy TEHA', 'IDA, the data centres'], ['One figure, traced back', 'italy', 'The earliest place Hum', 'FIRE is open about', 'The report calls the', 'But the sum behind', 'In November 2025 the think', 'In July 2026 a University', 'It credits Terna', 'Hum found no Terna'], ['What is planned', 'italy', 'Terna and the gas network', 'Companies had asked for', 'The energy regulator is'], ['The rules in Lombardy', 'italy', 'Lombardy, the region around', 'Building on farmland now', 'Legambiente, an environmental group']],
    names: ['Italy', 'Italia', 'Milan', 'Milano', 'Lombardy', 'Rome', 'Turin', 'Lodi', 'Piedmont', 'Bologna', 'Naples'], regions: ['IT'] },
  { slug: 'poland', name: 'Poland', where: 'in Poland', region: 'Europe', main: 'poland', share: PLAIN_SHARE, letter: 'Poland', see: ['germany', 'sweden', 'finland'],
    rows: [['Another estimate', 'poland', 'The trade site ITwiz', 'That is about four times'], ['The queue', 'poland', 'Requests to connect data', 'On 30 April 2026 a', 'At the end of September'], ['What the grid company plans on', 'poland', 'In a draft plan', 'Those are assumptions for'], ['The neighbours', 'poland', 'In November 2026 residents']],
    names: ['Poland', 'Polska', 'Warsaw', 'Krakow', 'Kraków', 'Poznan', 'Konin', 'Choczewo', 'Gdansk', 'Gdańsk', 'Wroclaw', 'Wrocław'], regions: ['PL'] },
  { slug: 'belgium', name: 'Belgium', where: 'in Belgium', region: 'Europe', main: 'belgium', share: PLAIN_SHARE, letter: 'Belgium', see: ['netherlands', 'france', 'germany'],
    rows: [['Another count', 'belgium', 'In September 2026 VRT, the'], ['What is expected', 'belgium', 'Elia, which runs the main', 'You may have read that', 'VRT first reported that'], ['The queue for the grid', 'belgium', 'The federal energy regulator says', 'In Flanders, a draft law'], ['Google’s site near Charleroi', 'belgium', 'In Wallonia, inspectors stopped', 'They had found a building', 'The minister’s office says', 'Google is challenging the']],
    names: ['Belgium', 'België', 'Belgique', 'Brussels', 'Flanders', 'Wallonia', 'Charleroi', 'Antwerp', 'Ghent', 'Mons', 'Liège', 'Namur', 'Lanaken'], regions: ['BE'] },
  { slug: 'sweden', name: 'Sweden', where: 'in Sweden', region: 'Europe', main: 'sweden', share: PLAIN_SHARE, country: 'Sweden', letter: 'Sweden',
    rows: [['What is planned', 'sweden', 'On 1 December 2026, requests', 'A request is not a building, and MW', 'Two of the largest, Google'], ['A pause for big new users', 'sweden', 'On 3 December 2026 Svenska', 'Until 30 June 2027, nobody', 'It makes an exception'], ['Power prices', 'sweden', 'Svenska kraftnät’s own simulations', 'On prices, EdgeConneX points'], ['noise|Around Skellefteå', 'sweden', 'In Skellefteå, more than', 'The company says it will meet'], ['clean', 'sweden', 'About 93% of the electricity'], ['What is expected next', 'sweden', 'The bank SEB expects', 'Svenska kraftnät’s scenarios']],
    names: ['Sweden', 'Sverige', 'Stockholm', 'Skellefteå', 'Luleå', 'Timrå', 'Torsboda', 'Sundsvall', 'Gävle', 'Sandviken', 'Staffanstorp', 'Gothenburg', 'Göteborg', 'Malmö'], regions: ['SE'] },
  { slug: 'finland', name: 'Finland', where: 'in Finland', region: 'Europe', main: 'finland', share: /in (?<year>\d{4}), by official.*?office has (?<pct>[\d.]+)%/, country: 'Finland', letter: 'Finland', see: ['sweden', 'norway', 'denmark'],
    rows: [['What is expected', 'finland', 'Fingrid, the company that', 'A study for the industry'], ['What is running and planned', 'finland', 'At the end of 2026 about', 'Agreements to connect more'], ['The queue for the grid', 'finland', 'In December 2026 the government', 'It is meant to start', 'The industry calls that'], ['Tax', 'finland', 'Taxes have changed too'], ['People’s say', 'finland', 'By September 2026 a citizens'], ['Using the heat', 'finland', 'In Espoo, near Helsinki']],
    names: ['Finland', 'Helsinki', 'Espoo', 'Kirkkonummi', 'Hamina', 'Kajaani', 'Muhos', 'Oulu', 'Tampere', 'Turku', 'Suomi'], regions: ['FI'] },
  { slug: 'norway', name: 'Norway', where: 'in Norway', region: 'Europe', main: 'norway', share: PLAIN_SHARE, letter: 'Norway',
    rows: [['Cryptocurrency', 'norway', 'About 45% went to mining'], ['What is planned', 'norway', 'In November 2026, Statnett, the grid operator, said', 'The data centres’ trade body says'], ['A pause for new ones', 'norway', 'On 9 November 2026 Statnett', 'It also stopped handling', 'It expects to lift this', 'Sites already connected'], ['Rules for new data centres', 'norway', 'In December 2026 parliament passed', 'One is to look', 'Another is to report'], ['What is expected next', 'norway', 'NVE expects about 8 TWh', 'In 2023 it still expected']],
    names: ['Norway', 'Norge', 'Noreg', 'Oslo', 'Narvik', 'Bergen', 'Trondheim', 'Stavanger', 'Tydal', 'Rjukan', 'Hamar', 'Kristiansand', 'Tromsø', 'Skien'], regions: ['NO'] },
  { slug: 'denmark', name: 'Denmark', where: 'in Denmark', region: 'Europe', main: 'denmark', share: PLAIN_SHARE, of: 'what data centres report themselves', letter: 'Denmark',
    rows: [['Why it may be more', 'denmark', 'The true figure may be higher', 'For 2024, 17 of'], ['The full power grid', 'denmark', 'In March 2026 about 60 GW', 'The grid operator, Energinet, had', 'In November it started again', 'About 2 GW of data centres'], ['Rules for new data centres', 'denmark', 'In October 2026 parliament set', 'Most data centres are in the last', 'Those that serve critical'], ['What is expected next', 'denmark', 'The forecast for 2030 climbed', 'It now expects less']],
    names: ['Denmark', 'Danmark', 'Copenhagen', 'København', 'Odense', 'Aarhus', 'Aalborg', 'Viborg', 'Fredericia', 'Esbjerg', 'Aabenraa', 'Kassø', 'Jutland'], regions: ['DK'] },
  { slug: 'spain', name: 'Spain', where: 'in Spain', region: 'Europe', main: 'spain', source: 'es_eurostat', share: /has the lowest: (?<pct>[\d.]+)% of Spain’s electricity in (?<year>\d{4})/, of: 'the lowest of three figures', country: 'Spain', letter: 'Spain',
    rows: [['What is planned', 'spain', 'The government says data-centre projects', 'That is capacity, not energy', 'For scale, the highest demand', 'So the permits add up'], ['Rules for new data centres', 'spain', 'New rules became law on 20 November', 'Data centres that ask for 10 MW', 'Data centres with 500 kW']],
    names: ['Spain', 'España', 'Madrid', 'Barcelona', 'Aragón', 'Zaragoza'], regions: ['ES'] },

  { slug: 'india', name: 'India', where: 'in India', region: 'Asia and the Middle East', main: 'india', also: ['india-water'], source: 'in_share', share: /in (?<year>\d{4})\. That is an estimate by S&P[^]*?about (?<pct>[\d.]+)% of all the electricity generated/, of: 'share of generation', country: 'India', grid: 'india', letter: 'India',
    rows: [['water', 'india-water'], ['A big site in Visakhapatnam', 'india-water', 'The biggest argument is in Visakhapatnam', 'The city receives about 410', 'Google and its partner say', 'In August 2026 the court', 'In October it let'], ['clean', 'india', 'Most of India’s electricity comes from fossil fuels', 'Ember says emissions'], ['Today, and what is expected', 'india', 'About 13 TWh in 2024', 'That is an estimate by S&P', 'S&P expects', 'The government expects', 'Capacity (MW or GW) is not the same']],
    names: ['India', 'Bharat', 'Mumbai', 'Chennai', 'Hyderabad', 'Bengaluru', 'Bangalore', 'Delhi', 'Noida', 'Pune', 'Maharashtra', 'Visakhapatnam', 'Vizag', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu', 'Telangana'], regions: ['IN'] },
  { slug: 'singapore', name: 'Singapore', where: 'in Singapore', region: 'Asia and the Middle East', main: 'singapore', share: /^Slightly more than (?<pct>[\d.]+)% in (?<year>\d{4})/, country: 'Singapore', letter: 'Singapore',
    rows: [['clean', 'singapore', 'About 94% of Singapore', 'The country relies heavily'], ['Rules for new data centres', 'singapore', 'Singapore is small and short of land', 'So in 2019 the government paused', 'It lifted the pause', 'A new law will license']],
    names: ['Singapore'], regions: ['SG'] },
  { slug: 'china', name: 'China', where: 'in China', region: 'Asia and the Middle East', main: 'china', share: PLAIN_SHARE, of: 'the energy agency’s count', grid: 'china', letter: 'China',
    rows: [['clean', 'china', 'China’s electricity is still mostly', 'The energy agency says new data centres'], ['Two government counts', 'china', 'China’s National Energy Administration says', 'The National Data Administration says', 'The two differ by'], ['What is expected next', 'china', 'The National Energy Administration expects', 'Rystad Energy, a consultancy', 'A BloombergNEF analyst'], ['Rules for new data centres', 'china', 'A government plan from 2024', 'Data centres are encouraged']],
    names: ['China', 'Mainland China', '中国', 'Beijing', 'Shanghai', 'Shenzhen', 'Guangdong', 'Guizhou', 'Inner Mongolia', 'Gansu', 'Ningxia'], regions: ['CN'] },
  { slug: 'japan', name: 'Japan', where: 'in Japan', region: 'Asia and the Middle East', main: 'japan', share: PLAIN_SHARE, country: 'Japan', letter: 'Japan',
    rows: [['clean', 'japan', 'About 67% of Japan’s'], ['Estimates disagree', 'japan', 'The consultancy Wood Mackenzie puts', 'Fuji Chimera, a research firm'], ['What is expected next', 'japan', 'OCCTO expects 4.8 TWh more', 'That extra alone', 'In January 2026 OCCTO said'], ['Waiting for power near Tokyo', 'japan', 'By March 2025 data centres had applied', 'That is about 22%', 'In places such as Inzai'], ['noise|Noise, heat and a lawsuit', 'japan', 'In December 2026 the government promised', 'In Akishima, a Tokyo suburb', 'GLP Japan declined', 'When Hum looked, at the end of 2026'], ['Rules for data centres', 'japan', 'Since April 2026']],
    names: ['Japan', 'Nippon', '日本', 'Tokyo', 'Osaka', 'Inzai', 'Chiba', 'Akishima', 'Hino', 'Hokkaido', 'Kyushu'], regions: ['JP'] },
  { slug: 'south-korea', name: 'South Korea', where: 'in South Korea', region: 'Asia and the Middle East', main: 'south-korea', share: /bought (?<pct>[\d.]+)% of all the electricity sold in (?<year>\d{4})/, country: 'South Korea', letter: 'South Korea', see: ['japan', 'china'],
    rows: [['What is expected', 'south-korea', 'In April 2026 the draft', 'In August the planners', 'In October the minister', 'By the end of August', 'A request is not a building'], ['Away from Seoul', 'south-korea', 'Large users have to pass', 'There, 9 of the', 'Elsewhere it was 54', 'A new law for AI'], ['The neighbours', 'south-korea', 'In Geumcheon, a district']],
    names: ['South Korea', 'Korea', 'Seoul', 'Busan', 'Incheon', 'Ulsan', 'Daegu', 'Gunsan', 'Jeolla'], regions: ['KR'] },
  { slug: 'thailand', name: 'Thailand', where: 'in Thailand', region: 'Asia and the Middle East', main: 'thailand', source: 'th_contract', lead: 'Electricity', country: 'Thailand', letter: 'Thailand', see: ['malaysia', 'johor', 'singapore'],
    rows: [['Power signed for, and used', 'thailand', 'It found 16 running', 'That is 13.7%, or', 'If those 16 drew', 'It is not the share'], ['What is planned', 'thailand', 'Sites being built have', 'Companies have asked for', 'Its own draft plan'], ['The pause', 'thailand', 'In September 2026 it held', 'On 8 December the cabinet', 'Hum found no word'], ['The neighbours', 'thailand', 'In Ban Chang, on']],
    names: ['Thailand', 'Bangkok', 'Rayong', 'Chonburi', 'Chachoengsao', 'Ban Chang'], regions: ['TH'] },
  { slug: 'malaysia', name: 'Malaysia', where: 'in Malaysia', region: 'Asia and the Middle East', main: 'malaysia', share: /^(?<pct>[\d.]+)% in September (?<year>\d{4})/, letter: 'Malaysia', see: ['johor', 'singapore'],
    rows: [['bills', 'malaysia', 'Since July 2025 the largest users', 'Analysts think data centres pay', 'Ministers say data centres pay', 'The economist Anthony Dass'], ['water', 'johor-water', 'Across Johor, Selangor', 'Approvals in the three states', 'Approved water is not'], ['clean', 'malaysia', 'Coal made 58.6%'], ['plants', 'malaysia', 'To meet the demand the government'], ['What is planned', 'malaysia', 'By August 2026 data centres had approval', 'For scale, the highest demand', 'But approved is not built', 'The country has approved 117'], ['Rules for data centres', 'malaysia', 'Data centres must use at least 30%', 'There is no fixed limit']],
    names: ['Malaysia', 'Kuala Lumpur', 'Selangor', 'Cyberjaya', 'Negeri Sembilan', 'Johor', 'Johor Bahru'], near: ['Penang', 'Kedah', 'Perak', 'Pahang', 'Melaka', 'Malacca', 'Sarawak', 'Sabah'], regions: ['MY'] },
  { slug: 'johor', name: 'Johor, Malaysia', where: 'in Johor, Malaysia', region: 'Asia and the Middle East', main: 'johor-water', source: 'my_joh_21', lead: 'Water', letter: 'Johor, Malaysia', see: ['malaysia', 'singapore'],
    rows: [['What is expected by 2030', 'johor-water', 'The federal water minister expects', 'That is about 19%', 'It is a forecast of demand'], ['Rules on water', 'johor-water', 'In November 2025 the state said', 'Officials also asked investors', 'In March 2026 the chief minister', 'In December 2026 the federal government'], ['Water cuts in 2026', 'johor-water', 'Two towns in Johor', 'The chief minister said dry weather'], ['Dust and building work', 'johor-water', 'In February 2026 more than 50', 'ZDATA, whose data centre'], ['How much is planned', 'johor-water', 'Johor has 55 data-centre projects']],
    names: ['Johor', 'Johor Bahru', 'Kulai', 'Sedenak', 'Gelang Patah', 'Iskandar Puteri', 'Pasir Gudang'] },
  { slug: 'uae', name: 'The UAE and the Gulf', where: 'in the UAE and the Gulf', region: 'Asia and the Middle East', main: 'uae', share: PLAIN_SHARE, of: 'the UAE only', letter: 'the UAE',
    rows: [['What is planned', 'uae', 'What is planned is far bigger', 'In Abu Dhabi, G42 and OpenAI', 'These are announcements'], ['plants', 'uae', 'Abu Dhabi is also building'], ['clean', 'uae', 'Today 68% of the UAE'], ['Saudi Arabia', 'uae', 'In Saudi Arabia, the research centre', 'It says that could reach']],
    names: ['UAE', 'United Arab Emirates', 'Emirates', 'Dubai', 'Abu Dhabi', 'Saudi Arabia', 'Riyadh', 'Gulf', 'Middle East'], near: ['Qatar', 'Doha', 'Kuwait', 'Bahrain', 'Oman'], regions: ['AE', 'SA', 'QA', 'KW', 'BH', 'OM'] },

  { slug: 'south-africa', name: 'South Africa', where: 'in South Africa', region: 'Africa', main: 'south-africa', source: 'za_surplus', lead: 'Load shedding', country: 'South Africa', letter: 'South Africa', see: ['africa'],
    rows: [['cuts|After 2030', 'south-africa', 'After 2030 it is less sure', 'Several of Eskom’s coal plants', 'New data centres would add'], ['How much there is', 'south-africa', 'How many there are now', 'One news agency says', 'A group of campaigners'], ['water', 'south-africa', 'Water is the other worry', 'Teraco, the largest operator', 'Five civil society groups', 'By their estimate'], ['What is expected next', 'south-africa', 'The power company has up to 5 GW', 'It is looking for buyers', 'One research firm, Electron', 'That is about 4.6%']],
    names: ['South Africa', 'Johannesburg', 'Cape Town', 'Durban', 'Pretoria', 'Isando', 'Gauteng', 'Western Cape'], regions: ['ZA'] },
  { slug: 'africa', name: 'Nigeria and the rest of Africa', where: 'in Nigeria and the rest of Africa', region: 'Africa', main: 'africa', lead: 'Electricity', country: 'Nigeria', see: ['south-africa'],
    rows: [['What Nigeria has', 'africa', 'Estate Intel, a research firm', 'Capacity (MW) is not energy'], ['cuts', 'africa', 'In Nigeria, a lot of the power', 'Aggreko, a company', 'It later switched'], ['South Africa', 'africa', 'South Africa is far ahead', 'The IEA expects it to pass'], ['Today, and what is expected', 'africa', 'About 1.6 TWh in 2025', 'That is an estimate by the International', 'The IEA expects 2.9 TWh', 'That is a projection']],
    names: ['Nigeria', 'Lagos', 'Abuja', 'Africa'],
    near: ['Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cameroon', 'Cape Verde', 'Chad', 'Congo', 'Djibouti', 'Egypt', 'Cairo', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Accra', 'Guinea', 'Ivory Coast', 'Côte d’Ivoire', 'Kenya', 'Nairobi', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Rwanda', 'Senegal', 'Seychelles', 'Sierra Leone', 'Somalia', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'],
    regions: ['NG', 'KE', 'GH', 'EG', 'MA', 'ET', 'TZ', 'UG', 'DZ', 'TN', 'SN', 'CI', 'CM', 'RW', 'ZM', 'ZW', 'BW', 'NA', 'MZ', 'AO', 'MU', 'MW', 'SL', 'GM', 'LR'] },

  { slug: 'australia', name: 'Australia', where: 'in Australia', region: 'Oceania', main: 'australia', share: PLAIN_SHARE, of: 'the main grid', country: 'Australia', letter: 'Australia',
    rows: [['Where they are', 'australia', 'The figure is from the Australian Energy', 'AEMO counts around 165', 'Nearly all of it is in two states'], ['What is expected next', 'australia', 'AEMO’s main forecast', 'By 2035-36 it reaches', 'These are forecasts, and'], ['What is planned', 'australia', 'The queue is far bigger', 'There are 225 projects']],
    names: ['Australia', 'Sydney', 'New South Wales', 'NSW', 'Melbourne', 'Victoria', 'Queensland', 'Brisbane', 'South Australia', 'Adelaide', 'Tasmania', 'Canberra', 'Western Australia', 'Perth'], regions: ['AU'] },

  { slug: 'united-states', name: 'United States', where: 'in the United States', region: 'The Americas', main: 'us-share', share: PLAIN_SHARE, country: 'United States', grid: 'us',
    rows: [['bills', 'bills'], ['cuts', 'blackouts'], ['water', 'drinking-water', 'Across the US, data centres consumed', 'Nobody publishes how much of that'], ['noise', 'data-centre-noise'], ['plants', 'new-gas-plants'], ['plants', 'coal-kept-open'], ['Home values', 'home-values'], ['clean', 'us-share']],
    see: ['virginia', 'loudoun-county', 'ohio', 'new-york', 'pjm', 'texas', 'louisiana', 'california', 'oregon', 'georgia', 'memphis', 'phoenix'],
    names: ['United States', 'USA', 'US', 'America'],
    near: ['Alabama', 'Alaska', 'Arkansas', 'Colorado', 'Connecticut', 'Florida', 'Hawaii', 'Idaho', 'Kansas', 'Maine', 'Massachusetts', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'New Hampshire', 'North Dakota', 'Oklahoma', 'Rhode Island', 'South Carolina', 'South Dakota', 'Utah', 'Vermont', 'Washington State', 'Wisconsin', 'Wyoming'], regions: ['US'] },
  { slug: 'canada', name: 'Canada', where: 'in Canada', region: 'The Americas', main: 'canada', share: PLAIN_SHARE, country: 'Canada', letter: 'Canada',
    rows: [['clean', 'canada', 'Canada draws data-centre builders', 'Over 80% of its electricity'], ['Where they are', 'canada', 'Most data centres are in a few cities', 'In 2024 the Canada Energy Regulator reported'], ['What is planned', 'canada', 'In Alberta, companies have asked', 'That is more than the most power', 'A request to connect in Alberta']],
    names: ['Canada', 'Ontario', 'Toronto', 'Quebec', 'Montreal', 'Alberta', 'Calgary', 'Edmonton', 'British Columbia', 'Vancouver'], near: ['Manitoba', 'Saskatchewan', 'Nova Scotia', 'New Brunswick', 'Newfoundland'], regions: ['CA'] },
  { slug: 'queretaro', name: 'Querétaro, Mexico', where: 'in Querétaro, Mexico', region: 'The Americas', main: 'queretaro', source: 'qro_publish_2027', lead: 'Water and the grid', letter: 'Querétaro, Mexico',
    rows: [['Next to the rest of Mexico', 'queretaro', 'By industry figures, Mexico has'], ['water', 'queretaro', 'Water was short before', 'CONAGUA’s official figures', 'Microsoft holds a permit'], ['cuts', 'queretaro', 'The ageing grid']],
    names: ['Querétaro', 'Mexico', 'México'], regions: ['MX'] },
  { slug: 'chile', name: 'Chile', where: 'in Chile', region: 'The Americas', main: 'chile', source: 'cl_g_2025', lead: 'Water', letter: 'Chile',
    rows: [['Google’s second site', 'chile', 'The original plan was to pump', 'In February 2024 an environmental court', 'Google dropped that design', 'In July 2026 it handed in'], ['Rules for new data centres', 'chile', 'The authorities have said', 'That is because of a rule change', 'Residents and other groups object'], ['What is expected next', 'chile', 'On electricity, the grid operator expects']],
    names: ['Chile', 'Santiago', 'Quilicura', 'Cerrillos'], regions: ['CL'] },
  { slug: 'brazil', name: 'Brazil', where: 'in Brazil', region: 'The Americas', main: 'brazil', share: PLAIN_SHARE, country: 'Brazil', letter: 'Brazil',
    rows: [['What is expected next', 'brazil', 'Brazil’s Energy Research Office', 'In its plan to 2036', 'That would be about'], ['clean', 'brazil', 'EPE says Brazil’s electricity'], ['Rules for tax breaks', 'brazil', 'In September 2026 Brazil passed', 'To qualify, a data centre', 'It must also use no more']],
    names: ['Brazil', 'Brasil', 'São Paulo', 'Rio de Janeiro', 'Ceará', 'Fortaleza'], regions: ['BR'] },

  { slug: 'virginia', name: 'Virginia', where: 'in Virginia', region: 'Inside the United States', main: 'virginia', share: /used about (?<pct>[\d.]+)% of the electricity consumed in Virginia in (?<year>\d{4})/, letter: 'Virginia', see: ['loudoun-county', 'pjm', 'united-states'],
    rows: [['Who pays', 'virginia', 'On 1 January 2027 a', 'They must pay for at', 'New contracts run for 14', 'In August 2026 the regulator'], ['bills', 'bill-dollars', 'Virginia has a forecast, not a bill', 'It found today’s rates'], ['cuts', 'blackouts', 'PJM runs the grid for 67 million', 'When a power line fails', 'In Northern Virginia about', 'That time lights flickered'], ['noise', 'data-centre-noise', 'Fairfax County, Virginia', 'Near a cluster of Amazon', 'Residents still said'], ['Diesel generators', 'backup-generators'], ['Jobs', 'jobs', 'Virginia’s legislative watchdog', 'Northern Virginia is the world', 'There, data centre staff'], ['Home values', 'home-values'], ['What is expected next', 'virginia', 'A forecast made for the state’s auditors']],
    names: ['Virginia', 'Northern Virginia', 'Fairfax', 'Prince William County', 'Richmond'] },
  { slug: 'loudoun-county', name: 'Loudoun County, Virginia', where: 'in Loudoun County, Virginia', region: 'Inside the United States', main: 'loudoun', source: 'ldn_budget_fy26', lead: 'Tax', letter: 'Loudoun County, Virginia', see: ['virginia', 'pjm'],
    rows: [['How much there is', 'loudoun', 'Loudoun County, in Northern Virginia', 'The building goes on', 'Together they use at least'], ['noise', 'loudoun', 'Noise complaints are among'], ['Power lines', 'loudoun', 'New power lines run on'], ['water', 'loudoun', 'Data centres use 9% of the county', 'The Piedmont Environmental Council'], ['Rules for new data centres', 'loudoun', 'Since March 18, 2025']],
    names: ['Loudoun County', 'Ashburn', 'Sterling', 'Leesburg', 'Virginia', 'Northern Virginia'] },
  { slug: 'ohio', name: 'Ohio', where: 'in Ohio', region: 'Inside the United States', main: 'ohio', share: PLAIN_SHARE, of: 'the largest sites only', letter: 'Ohio', see: ['pjm', 'united-states'],
    rows: [['Estimates, far apart', 'ohio', 'A Harvard-led study, published', 'It estimates that 38', 'That is about 6%', 'EPRI, a US electricity', 'The power company’s own', 'AEP Ohio says demand'], ['bills', 'ohio', 'For homes, a University of Pennsylvania'], ['Who pays for the grid', 'ohio', 'In July 2025 the state regulator', 'They must pay for at least', 'Amazon, Google, Microsoft'], ['cuts', 'blackouts', 'PJM runs the grid for 67 million', 'In December 2026 it warned', 'It calls them a last resort'], ['plants|Gas plants of their own', 'ohio', 'Some sites bring', 'In 2025 the state’s siting board', 'In June 2026 it approved'], ['What is expected next', 'ohio', 'An Ohio State University study', 'That is a scenario', 'AEP Ohio, the state’s', 'A contract is not'], ['The new law', 'ohio', 'On 31 December 2026 the governor signed', 'It should start to apply', 'Power companies won’t be allowed', 'Many new ones over 100 MW', 'New tax breaks will be capped', 'Secrecy agreements with local', 'Tax deals already signed']],
    names: ['Ohio', 'Columbus', 'New Albany', 'Licking County', 'Cleveland', 'Cincinnati', 'Dayton', 'Toledo', 'Akron'] },
  { slug: 'michigan', name: 'Michigan', where: 'in Michigan', region: 'Inside the United States', main: 'michigan', share: /estimated (?<pct>[\d.]+)% for (?<year>\d{4})/, letter: 'Michigan', see: ['ohio', 'pjm', 'united-states'],
    rows: [['What is planned', 'michigan', 'The one in Saline Township', 'Google’s, in Van Buren', 'If both ran at full', 'That is a ceiling'], ['Who pays', 'michigan', 'Google must pay for', 'The power company, DTE', 'The regulator says its approval', 'The attorney general at'], ['Tax breaks', 'michigan', 'Michigan also gives large', 'Bills to end it'], ['Pauses', 'michigan', 'By July 2026 as many', 'In Augusta Township'], ['The new governor', 'michigan', 'Jocelyn Benson, who became', 'When Hum looked the next']],
    names: ['Michigan', 'Detroit', 'Ann Arbor', 'Saline', 'Ypsilanti', 'Augusta Township', 'Van Buren Township', 'Lansing', 'Grand Rapids', 'Kalamazoo', 'Saginaw', 'Flint', 'Howell', 'Romulus', 'Washtenaw'] },
  { slug: 'indiana', name: 'Indiana', where: 'in Indiana', region: 'Inside the United States', main: 'indiana', source: 'in_uva', lead: 'Electricity', letter: 'Indiana', see: ['ohio', 'pjm', 'united-states'],
    rows: [['What is planned', 'indiana', 'Indiana Michigan Power has contracts', 'Amazon has signed for', 'AES Indiana has an approved'], ['Bills', 'indiana', 'In December 2026 the state', 'The company says large', 'Citizens Action Coalition, a', 'It says a bill'], ['Tax breaks', 'indiana', 'The state gives data centres', 'A state report counts', 'Its authors argue', 'A bill to end'], ['Pauses', 'indiana', 'By August 2026, 24', 'Indianapolis has paused']],
    names: ['Indiana', 'Indianapolis', 'New Carlisle', 'South Bend', 'Fort Wayne', 'Monrovia', 'Lebanon', 'Michigan City', 'Merrillville', 'Hobart', 'Evansville', 'Bloomington', 'Gary', 'Marion County'] },
  { slug: 'illinois', name: 'Illinois', where: 'in Illinois', region: 'Inside the United States', main: 'illinois', source: 'il_uva', lead: 'Electricity', letter: 'Illinois', see: ['indiana', 'pjm', 'united-states'],
    rows: [['What is planned', 'illinois', 'In January 2026 ComEd, the', 'At full power all year', 'It is a ceiling', 'By March, more than'], ['bills', 'illinois', 'ComEd told customers to', 'The Citizens Utility Board', 'Developers had paid', 'ComEd says that leaves'], ['Tax breaks', 'illinois', 'The state has given 34', 'The governor stopped new'], ['Rules and pauses', 'illinois', 'Talks broke down again', 'Supporters hope for a', 'If that fails, the', 'Industry and union groups', 'At least 27 Illinois towns'], ['plants', 'illinois', 'Data centres also change']],
    names: ['Illinois', 'Chicago', 'Joliet', 'DeKalb', 'Aurora', 'Naperville', 'Elk Grove Village', 'Springfield', 'Peoria', 'Rockford'] },
  { slug: 'pennsylvania', name: 'Pennsylvania', where: 'in Pennsylvania', region: 'Inside the United States', main: 'pennsylvania', source: 'pa_uva', lead: 'Electricity', also: ['nuclear-restarts'], letter: 'Pennsylvania', see: ['pjm', 'ohio', 'new-york', 'united-states'],
    rows: [['What is running', 'pennsylvania', 'In August 2026 the governor said', 'Amazon’s in Salem Township', 'It is planned to reach', 'Another, in Falls Township'], ['What is planned', 'pennsylvania', 'PPL, one of the state', 'At full power all year', 'It is a ceiling'], ['bills', 'pennsylvania', 'An order from the governor', 'The industry answered', 'The state’s consumer advocate', 'That is a claim in', 'PPL says it makes', 'In December 2026 a typical', 'Only about 17% of'], ['Tax breaks', 'pennsylvania', 'The state also gives', 'It cost $41 million'], ['Local limits', 'pennsylvania', 'By November 2026 at least'], ['A nuclear plant restarting', 'nuclear-restarts', 'Constellation is restarting', 'It isn’t running yet: Constellation']],
    names: ['Pennsylvania', 'Philadelphia', 'Pittsburgh', 'Scranton', 'Allentown', 'Harrisburg', 'Berwick', 'Salem Township', 'Falls Township', 'Homer City', 'Archbald', 'Erie'] },
  { slug: 'iowa', name: 'Iowa', where: 'in Iowa', region: 'Inside the United States', main: 'iowa', source: 'ia_ch', lead: 'Electricity', letter: 'Iowa', see: ['nebraska', 'illinois', 'united-states'],
    rows: [['One big site', 'iowa', 'Meta’s in Altoona used', 'That is about 3.9% of'], ['Who pays', 'iowa', 'In December 2026 MidAmerican, a', 'They would pay for any', 'In its example, a customer', 'The state’s consumer advocate', 'Iowa Business for Clean Energy', 'Alliant says the regulator'], ['Tax breaks', 'iowa', 'Both main candidates for', 'The Republican leaders in'], ['water', 'iowa', 'On water, Google took'], ['Pauses', 'iowa', 'By October nearly half', 'Linn County’s pause, until']],
    names: ['Iowa', 'Des Moines', 'West Des Moines', 'Altoona', 'Council Bluffs', 'Cedar Rapids', 'Linn County', 'Waukee', 'Davenport', 'Sioux City', 'Iowa City'] },
  { slug: 'nebraska', name: 'Nebraska', where: 'in Nebraska', region: 'Inside the United States', main: 'nebraska', source: 'ne_ch', lead: 'Electricity', letter: 'Nebraska', see: ['iowa', 'united-states'],
    rows: [['What is measured', 'nebraska', 'A state law from 2026', 'In the first reports Meta’s', 'Google’s yearly figure is', 'Omaha’s public power company'], ['Who pays', 'nebraska', 'Nebraska’s power companies are', 'If OPPD builds power', 'From 1 January 2027 its', 'It denies that data', 'The 2026 law lets'], ['plants', 'nebraska', 'OPPD may also burn', 'It first made plans', 'Its managers now say'], ['Tax breaks', 'nebraska', 'New AI data centres', 'Governor Jim Pillen ordered', 'Ones already approved keep', 'Lynne Walz, who ran'], ['water', 'nebraska', 'On water, Google took in 677.8', 'Meta’s site took in', 'Next to what farms'], ['Pauses', 'nebraska', 'More than a dozen']],
    names: ['Nebraska', 'Omaha', 'Lincoln, Nebraska', 'Papillion', 'Sarpy County', 'Kearney', 'North Platte', 'Grand Island'] },
  { slug: 'nevada', name: 'Nevada', where: 'in Nevada', region: 'Inside the United States', main: 'nevada', source: 'nv_ch', lead: 'Electricity', letter: 'Nevada', see: ['california', 'phoenix', 'united-states'],
    rows: [['What is planned', 'nevada', 'Large projects that NV'], ['Who pays', 'nevada', 'The state regulator approved', 'The gas plants cost', 'For now, large customers', 'One of the commissioners', 'SWEEP, a campaign group', 'NV Energy says the order'], ['Lake Tahoe', 'nevada', 'NV Energy says no customers', 'It will stop supplying', 'Liberty has to buy', 'California’s regulator, citing Liberty', 'NV Energy says data centres'], ['water', 'nevada', 'On water, data centres', 'Google’s site in Henderson', 'Since 2023, new buildings'], ['Tax breaks', 'nevada', 'Over eight years local', 'Since an order Joe Lombardo', 'The state approved more', 'Aaron Ford, elected governor'], ['Pauses and votes', 'nevada', 'Reno has paused new', 'In Boulder City, nearly']],
    names: ['Nevada', 'Las Vegas', 'Reno', 'Henderson', 'Lake Tahoe', 'Sparks', 'Carson City', 'Boulder City', 'Storey County'] },
  { slug: 'north-carolina', name: 'North Carolina', where: 'in North Carolina', region: 'Inside the United States', main: 'north-carolina', source: 'nc_ch', lead: 'Electricity', letter: 'North Carolina', see: ['virginia', 'georgia', 'pjm', 'united-states'],
    rows: [['What is signed', 'north-carolina', 'Between March 2024 and April', 'Data centres make up 92%', 'A contract is not a building'], ['Who pays', 'north-carolina', 'The state regulator ordered', 'They must pay the charge', 'Contracts run for at', 'One commissioner voted against', 'The governor wants'], ['bills', 'north-carolina', 'Home bills went up', 'Duke is to spend', 'Hum found nobody who'], ['Taxes and pauses', 'north-carolina', 'In July 2026 the', 'More than 30 towns', 'Charlotte’s pause runs']],
    names: ['North Carolina', 'Charlotte', 'Raleigh', 'Durham', 'Greensboro', 'Asheville', 'Fayetteville', 'Forest City', 'Cumberland County', 'Richmond County'] },
  { slug: 'new-mexico', name: 'New Mexico', where: 'in New Mexico', region: 'Inside the United States', main: 'new-mexico', share: PLAIN_SHARE, letter: 'New Mexico', see: ['texas', 'phoenix', 'united-states'],
    rows: [['The pause on new ones', 'new-mexico', 'On 1 January 2027 Deb Haaland', 'It covers new projects, new', 'It has no end date', 'It lasts until the governor'], ['County pauses', 'new-mexico', 'Four counties, Santa Fe'], ['plants|The biggest site, with its own power plant', 'new-mexico', 'Project Jupiter, for Oracle', 'It would make its own', 'In October 2026 the plan', 'Oracle expects it to release', 'It still has no state']],
    names: ['New Mexico', 'Albuquerque', 'Santa Fe', 'Las Cruces', 'Santa Teresa', 'Doña Ana', 'Los Lunas', 'Rio Rancho', 'Socorro', 'Sunland Park', 'Roswell'] },
  { slug: 'new-york', name: 'New York State', where: 'in New York State', region: 'Inside the United States', main: 'new-york', share: /^(?<pct>[\d.]+)% in (?<year>\d{4})/, letter: 'New York State', see: ['united-states', 'ohio'],
    rows: [['The pause on new ones', 'new-york', 'In July 2026 New York became', 'An order from the governor', 'On 23 December 2026 the governor signed', 'For one year, the state’s environment', 'Ones already being built'], ['A change still to be passed', 'new-york', 'Many reports give 36 MW', 'That is part of a change', 'It would also make'], ['bills', 'new-york', 'New York’s December law also tells'], ['What is planned', 'new-york', 'In August 2026 data centres and crypto', 'It expects only about']],
    names: ['New York', 'New York State', 'New York City', 'NYC', 'Long Island', 'Buffalo', 'Albany', 'Rochester', 'Syracuse'] },
  { slug: 'pjm', name: 'Maryland, New Jersey and nearby states', where: 'in Maryland, New Jersey and nearby states', region: 'Inside the United States', main: 'bills', source: 'bills_imm_wholesale', also: ['bill-dollars'], lead: 'Bills', see: ['ohio', 'virginia', 'loudoun-county', 'united-states'],
    rows: [['bills', 'bill-dollars', 'A University of Pennsylvania researcher', 'Maryland’s consumer advocate put'], ['cuts', 'blackouts', 'PJM runs the grid for 67 million', 'In December 2026 it warned', 'It calls them a last resort'], ['A nuclear plant restarting', 'nuclear-restarts', 'Constellation is restarting', 'Constellation says that helps', 'It isn’t running yet: Constellation']],
    gaps: [['bill-dollars', 'Nobody has measured the data-centre share'], ['bill-dollars', 'The Ohio and western Maryland figures'], ['bill-dollars', 'The Maryland figures are rough'], ['blackouts', 'Hum found no official report blaming']], gapsOnly: true,
    names: ['PJM', ...PJM_STATES, 'Washington DC', 'Baltimore', 'Newark'] },
  { slug: 'texas', name: 'Texas', where: 'in Texas', region: 'Inside the United States', main: 'texas', source: 'tx_ch', lead: 'Electricity', letter: 'Texas', see: ['united-states'],
    rows: [['What is planned', 'texas', 'ERCOT, the main Texas grid', 'By September 2026, big users', 'That is about 5.5 times', 'A GW measures power'], ['cuts|A law for the biggest users', 'texas', 'Texas passed a law in 2025', 'It covers sites asking', 'They must pay towards'], ['One big campus', 'big-data-centre', 'Crusoe’s campus in Abilene', 'These are the companies’ own plans']],
    gaps: [['texas', 'Nobody meters every data centre in Texas'], ['texas', 'Nobody publishes how much']], gapsOnly: true,
    names: ['Texas', 'Dallas', 'Fort Worth', 'Houston', 'Austin', 'San Antonio', 'Abilene', 'ERCOT'] },
  { slug: 'louisiana', name: 'Louisiana', where: 'in Louisiana', region: 'Inside the United States', main: 'louisiana', source: 'la_seven', lead: 'Meta’s site', letter: 'Louisiana', see: ['united-states'],
    rows: [['plants', 'louisiana', 'Regulators have approved ten', 'Together they can make'], ['bills', 'louisiana', 'On bills, the two sides disagree', 'Entergy, the power company, says', 'Opponents say residents', 'The one commissioner', 'Some of the opponents'], ['water', 'louisiana', 'On water, Meta said', 'That is up to about', 'But it is registered', 'Meta gave those figures'], ['Jobs', 'louisiana', 'On jobs, the state expects']],
    names: ['Louisiana', 'Richland Parish', 'New Orleans', 'Baton Rouge', 'Monroe', 'Holly Ridge', 'Shreveport'] },
  { slug: 'oregon', name: 'Oregon', where: 'in Oregon', region: 'Inside the United States', main: 'oregon', share: EPRI_SHARE, letter: 'Oregon', see: ['united-states'],
    rows: [['Two estimates, far apart', 'oregon', 'EPRI, a US electricity', 'A newer study, by the consultancy', 'OPB, Oregon’s public'], ['bills', 'oregon', 'The Oregon Public Utility Commission', 'Oregon passed a law in 2025', 'It puts data centres over', 'After the PUC applied it'], ['water', 'oregon', 'In The Dalles, Google used', 'That was a third'], ['Rules for new data centres', 'oregon', 'In July 2026 Hillsboro', 'In October 2026 the governor told'], ['What is expected next', 'oregon', 'Looking ahead, ECOnorthwest', 'EPRI’s 2026 update expects']],
    names: ['Oregon', 'The Dalles', 'Hillsboro', 'Prineville', 'Portland', 'Umatilla', 'Morrow County'] },
  { slug: 'california', name: 'California', where: 'in California', region: 'Inside the United States', main: 'california', share: PLAIN_SHARE, letter: 'California', see: ['oregon', 'phoenix', 'united-states'],
    rows: [['One city, far higher', 'california', 'Santa Clara, in Silicon Valley', 'It says its 58'], ['What is planned', 'california', 'The California Energy Commission plans', 'In December 2025 utilities', 'A request is not'], ['The power grid', 'california', 'In early 2026 data centres', 'The commission expects 9%'], ['water', 'california', 'Data centres used 2,302'], ['clean', 'california', 'Clean sources made 66%'], ['Rules for data centres', 'california', 'In September 2026 the governor', 'Three move the cost', 'Under one of them', 'The industry’s group', 'Voters in Monterey Park']],
    names: ['California', 'Los Angeles', 'San Francisco', 'Bay Area', 'Silicon Valley', 'Santa Clara', 'San Jose', 'Oakland', 'Sacramento', 'San Diego', 'Monterey Park'] },
  { slug: 'memphis', name: 'Memphis, Tennessee', where: 'in Memphis, Tennessee', region: 'Inside the United States', main: 'memphis', source: 'mem_court_not', lead: 'Gas turbines', letter: 'Memphis, Tennessee', see: ['united-states'],
    rows: [['The turbines in Memphis', 'memphis', 'In July 2025 the Shelby County', 'Before that it ran', 'The company said the site', 'Groups appealed, and'], ['plants|The gas plant over the state line', 'memphis', 'The bigger dispute is', 'Mississippi has let', 'On 30 October 2026', 'That is not a final ruling', 'Mississippi’s environment agency', 'The company has agreed with the agency'], ['What comes out of them', 'memphis', 'A study by MIT', 'That is 19 times', 'The company says monitoring'], ['noise', 'memphis', 'Neighbours in Southaven'], ['The power grid', 'memphis', 'TVA, the region', 'In November 2026 it connected'], ['bills', 'memphis', 'In August 2026 TVA approved'], ['Tax', 'memphis', 'The city has promised'], ['Rules for new data centres', 'memphis', 'In October 2026 Memphis paused']],
    gaps: [['memphis', 'How the court case ends'], ['memphis', 'How much water the sites use now'], ['memphis', 'What the turbines do to people’s health']],
    names: ['Memphis', 'Tennessee', 'Southaven', 'Shelby County', 'DeSoto County'] },
  { slug: 'georgia', name: 'Georgia, USA', where: 'in Georgia, USA', region: 'Inside the United States', main: 'georgia-bills', source: 'gab_freeze', lead: 'Bills', letter: 'Georgia, USA', see: ['united-states'],
    rows: [['bills|Who pays for fuel', 'georgia-bills', 'In December 2026 the commission ordered', 'Homes and small businesses had been'], ['plants|New gas plants', 'new-gas-plants', 'In Georgia, Georgia Power asked'], ['plants|Coal plants kept open', 'coal-kept-open', 'In Georgia, regulators approved', 'Together they make 4,000 MW', 'Georgia Power points to'], ['water', 'drinking-water', 'In Douglas County, Georgia']],
    names: ['Georgia', 'Atlanta', 'Douglas County', 'Fayette County'] },
  { slug: 'phoenix', name: 'The Phoenix area, Arizona', where: 'around Phoenix, Arizona', region: 'Inside the United States', main: 'phoenix-water', source: 'phx_kyl_ag', also: ['heat-island'], lead: 'Water', letter: 'Phoenix, Arizona', see: ['united-states'],
    rows: [['The heat', 'heat-island'], ['The power grid', 'phoenix-water', 'Electricity is the tighter limit', 'Data centres made up 7%', 'Data centres have asked Arizona'], ['noise', 'data-centre-noise', 'Data centres run cooling machinery', 'Chandler requires new ones'], ['Rules on water', 'phoenix-water', 'In Phoenix, the largest', 'Chandler has limited']],
    names: ['Phoenix', 'Arizona', 'Mesa', 'Chandler', 'Tempe', 'Goodyear', 'Scottsdale', 'Tucson'] },
];

export const placeBySlug = (slug: string): Place => { const p = PLACES.find((x) => x.slug === slug); if (!p) throw new Error(`/place: no place "${slug}"`); return p; };
/** The answers about a place: the one its page opens with, then the others. */
export const answersOf = (p: Place): string[] => [p.main, ...(p.also ?? [])];
/** The places an answer is about, for the link on its page. */
export const placesOf = (slug: string): Place[] => PLACES.filter((p) => answersOf(p).includes(slug));

/** Data centres' share of a place's electricity, as its answer gives it, or null when Hum has none. */
export function shareIn(texts: string[], re: RegExp): { pct: number; text: string; year: string } | null {
  for (const t of texts) { const g = re.exec(t)?.groups; if (g) return { pct: Number(g.pct), text: `${g.pct}%`, year: g.year! }; }
  return null;
}
export function shareOf(p: Place, src: Pick<AnswersSource, 'answers'>) {
  if (!p.share) return null;
  const a = src.answers.find((x) => x.slug === p.main) as Answer, s = shareIn([a.plain, a.answer], p.share);
  if (!s) throw new Error(`/place/${p.slug}: the share isn't in "${p.main}" any more`);
  return s;
}
export const worldShare = (src: Pick<AnswersSource, 'answers'>) => shareIn([src.answers.find((x) => x.slug === 'world-share')!.plain], PLAIN_SHARE)!;

/* ---------- the filter on /place ---------- */

export interface CountryUse { name: string; twh: number }
/** What /place's script needs: names to look through, and the countries Hum has only an electricity total for. */
export interface PlaceData { places: { slug: string; names: string[]; near: string[]; langs: string[] }[]; countries: CountryUse[]; year: number; world: number; /** The countries on the map of Europe (/europe). */ europe?: string[] }

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.’']/g, '').split(/[^a-z0-9]+/).filter(Boolean);
/** Every word typed starts a word of the name, in order: "north car" is North Carolina, and "northern ireland" isn't Ireland. */
function fits(typed: string[], name: string): boolean {
  let at = 0;
  const words = fold(name);
  for (const t of typed) { while (at < words.length && !words[at]!.startsWith(t)) at++; if (at++ >= words.length) return false; }
  return true;
}

export interface PlaceHits {
  /** Places with a page. */
  slugs: string[];
  /** The place typed is only in the bigger place these pages are about ("Kenya"), by the name Hum knows it by. */
  within: string | null;
  /** A whole country Hum has no answer for, with its yearly electricity. */
  country: CountryUse | null;
}

/** The two letters Americans write for their states. */
export const STATES: Record<string, string> = Object.fromEntries('al alabama,ak alaska,az arizona,ar arkansas,ca california,co colorado,ct connecticut,de delaware,fl florida,ga georgia,hi hawaii,id idaho,il illinois,in indiana,ia iowa,ks kansas,ky kentucky,la louisiana,me maine,md maryland,ma massachusetts,mi michigan,mn minnesota,ms mississippi,mo missouri,mt montana,ne nebraska,nv nevada,nh new hampshire,nj new jersey,nm new mexico,ny new york,nc north carolina,nd north dakota,oh ohio,ok oklahoma,or oregon,pa pennsylvania,ri rhode island,sc south carolina,sd south dakota,tn tennessee,tx texas,ut utah,vt vermont,va virginia,wa washington,wv west virginia,wi wisconsin,wy wyoming'.split(',').map((x) => [x.slice(0, 2), x.slice(3)]));
const NATION = /^(?:u\.?s\.?(?:a\.?)?|united states(?: of america)?|america)$/i;
/** "Texas, USA", "Columbus, Ohio", "Ashburn VA", "TX", "state of Ohio": the same places, as people write them in an address. */
export function findPlaces(typed: string, d: PlaceData): PlaceHits {
  const none: PlaceHits = { slugs: [], within: null, country: null }, clean = typed.trim().replace(/^(?:the )?(?:state|county|city|town) of (?=\S)/i, '');
  const spelt = (s: string) => STATES[s.toLowerCase().replace(/\./g, '')] ?? s;
  if (/^[A-Z]{2}$/.test(clean) && STATES[clean.toLowerCase()] && clean !== 'IN') { const s = findOne(spelt(clean), d); if (s.slugs.length) return s; }
  const first = findOne(clean, d);
  if (/^[a-z]{2}$/i.test(clean) && STATES[clean.toLowerCase()]) { const s = findOne(spelt(clean), d); return first.slugs.length ? { ...first, slugs: [...new Set([...s.slugs, ...first.slugs])] } : s; } // "va" may be the start of Vancouver
  if (first.slugs.length || first.country || !clean) return first;
  const cut = /^(.{2,}?)(?:\s*,\s*|\s+(?=(?:[A-Z]{2}|u\.?s\.?a\.?|usa|united states)$))(.+)$/.exec(clean); if (!cut) return first;
  const town = cut[1]!.trim(), rest = cut[2]!.trim(), a = findOne(town, d);
  if (NATION.test(rest)) return a.slugs.length || STATES[town.toLowerCase()] ? findPlaces(town, d) : { ...findOne('United States', d), within: town };
  const b = findPlaces(spelt(rest), d);
  if (!a.slugs.length) return b.slugs.length ? { ...b, within: town } : none;
  // “Dublin, Ireland” is Dublin; “Paris, Texas” is not in France, so what comes after has to agree.
  const end = fold(spelt(rest)).join(' '), agree = a.slugs.filter((s) => b.slugs.includes(s) || d.places.find((p) => p.slug === s)!.names.some((n) => fold(n).join(' ').includes(end)));
  return agree.length ? { ...a, slugs: agree } : b.slugs.length ? { ...b, within: town } : none;
}

function findOne(typed: string, d: PlaceData): PlaceHits {
  const words = fold(typed.replace(/^\s*the\s+(?=\S)/i, ''));
  const all = d.places.map((p) => p.slug);
  if (!words.length) return { slugs: typed.trim() ? [] : all, within: null, country: null };
  const long = words.join('').length >= 3;
  const country = (long && d.countries.find((c) => fits(words, c.name))) || null;
  const whole = (n: string) => fold(n).join(' ') === words.join(' ');
  // A whole name comes before the start of another: "India" isn't Indiana, and "Niger" isn't Nigeria.
  for (const is of [whole, (n: string) => fits(words, n)]) {
    const slugs = d.places.filter((p) => p.names.some(is)).map((p) => p.slug);
    if (slugs.length) return { slugs, within: null, country };
    for (const p of long ? d.places : []) { const n = p.near.find(is); if (n) return { slugs: [p.slug], within: n, country }; }
  }
  return { slugs: [], within: null, country };
}

export const withThe = (name: string) => (/^(United|Netherlands)/.test(name) ? `the ${name}` : name);
const twh = (v: number) => `${Math.round(v).toLocaleString('en-US')} TWh`;
/** The world's data centres next to everything one country uses: "about 3.6 times as much as Sweden uses for everything". */
export function nextToWorld(c: CountryUse, world: number, year: number): string {
  const r = world / c.twh, name = withThe(c.name);
  const size = r >= 1.1 ? `about ${Number(r.toPrecision(2))} times as much as ${name} uses for everything`
    : r > 0.9 ? `about as much as ${name} uses for everything` : `about ${Math.round(r * 100)}% of what ${name} uses for everything`;
  return `All the world’s data centres together use ${size}: ${twh(world)}, next to ${twh(c.twh)} (${year}).`;
}

/** What the front page's question box opens with: for a place Hum has nothing on, and for one it has a page on. Worded so
 *  that the box finds no answer and offers to send it (tested); the visitor can change every word first. */
export const askToAdd = (place: string) => `Please check data centres in ${place} next: Hum has nothing on them yet`;
export const askMissing = (place: string) => `Something is missing on ${place}. Please add: `;
