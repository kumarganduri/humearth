// Which answers are overdue for a look at the news. The quote check asks "is it still on the page?"; it can't ask
// "has something happened since?". Louisiana approved seven more gas plants, and Hum said three for 11 days.
import type { Answer, AnswersSource, Category } from '../../src/answers/types';
import { daysBetween } from './freshness';

/** Topics where things change in weeks: places, bills, power plants, and what companies say. */
export const MOVING: readonly Category[] = ['Near you', 'Your bills and the grid', 'Power sources', 'Water', 'Company claims'];
export const NEWS_DAYS = 30;

const looked = (a: Pick<Answer, 'added' | 'news'>) => a.news ?? a.added;
/** Longest without a look first. */
export const overdue = (src: Pick<AnswersSource, 'answers'>, today: string, days = NEWS_DAYS): { slug: string; q: string; since: string; days: number }[] =>
  src.answers.filter((a) => MOVING.includes(a.cat as Category)).map((a) => ({ slug: a.slug, q: a.q, since: looked(a), days: daysBetween(looked(a), today) })).filter((a) => a.days > days).sort((a, b) => b.days - a.days || a.slug.localeCompare(b.slug));

export const newsMarkdown = (list: ReturnType<typeof overdue>): string =>
  list.length ? `\n### Not checked for news in ${NEWS_DAYS} days (${list.length})\nSearch for what has happened since, update the answer if it changed, and set its \`news\` date in \`answers.source.json\`.\n\n${list.map((a) => `- \`${a.slug}\`: ${a.q} (${a.days} days)`).join('\n')}\n` : '';

/** What Hum says is not published, or not known. The quote check can never catch one of these going stale: on 31 December
 *  2026 three of them turned out to be wrong, one from the day it was written. So each page keeps the day somebody last
 *  searched (`searched`), and the ones left longest are listed a few a week. */
const ABSENT = /\b(?:nobody|no one|no company|no (?:official|public|published|national|measured|independent)|(?:doesn|don|didn|hasn|haven|isn|aren)’t (?:publish|say|give|report|release|disclos|been published|published|public)|not published|unpublished|Hum (?:found no|hasn’t found|couldn’t find|didn’t find))/i;
export const SEARCH_DAYS = 90, SEARCH_SHOWN = 8;
export const unsearched = (src: Pick<AnswersSource, 'answers' | 'missing'>, today: string, days = SEARCH_DAYS) => [
  ...src.answers.filter((a) => [a.answer, a.plain, ...a.dontknow].some((t) => ABSENT.test(t))).map((a) => ({ id: a.slug, what: a.q, since: a.searched ?? a.added })),
  ...(src.missing?.numbers ?? []).filter((m) => m.status === 'open').map((m) => ({ id: `missing: ${m.id}`, what: m.what, since: m.searched ?? src.answers.map((a) => a.added).sort()[0] ?? today })),
].map((x) => ({ ...x, days: daysBetween(x.since, today) })).filter((x) => x.days > days).sort((a, b) => b.days - a.days || a.id.localeCompare(b.id));
export const unsearchedMarkdown = (list: ReturnType<typeof unsearched>): string =>
  list.length ? `\n### “Not published”: is it still true? (${Math.min(SEARCH_SHOWN, list.length)} of ${list.length})\nHum says these have no figure. Try to prove it wrong: look in the newest report of whoever would have it. Then fix the answer, or set its \`searched\` date.\n\n${list.slice(0, SEARCH_SHOWN).map((x) => `- \`${x.id}\`: ${x.what} (last searched ${x.days} days ago)`).join('\n')}\n` : '';

/** Promises on the docket whose day has come and that nobody has settled, and the ones due in the next two weeks. */
export const SOON_DAYS = 14;
export const dueSoon = (src: Pick<AnswersSource, 'promises'>, today: string) =>
  (src.promises ?? []).filter((p) => p.status === 'open').map((p) => ({ id: p.id, who: p.who, what: p.what, due: p.due, watch: p.watch, days: daysBetween(today, p.due) })).filter((p) => p.days <= SOON_DAYS).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
export const dueMarkdown = (list: ReturnType<typeof dueSoon>): string =>
  list.length ? `\n### Promises whose day has come, or is near (${list.length})\nFind out what happened, then set \`status\`, \`outcome\`, \`outcomeDate\` and a quote in \`answers.source.json\`.\n\n${list.map((p) => `- ${p.due}${p.days < 0 ? ' (passed)' : ''} \`${p.id}\`: ${p.who}. ${p.what}${p.watch ? ` Look for: ${p.watch}` : ''}`).join('\n')}\n` : '';
