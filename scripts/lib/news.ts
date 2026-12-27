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

/** Promises on the docket whose day has come and that nobody has settled, and the ones due in the next two weeks. */
export const SOON_DAYS = 14;
export const dueSoon = (src: Pick<AnswersSource, 'promises'>, today: string) =>
  (src.promises ?? []).filter((p) => p.status === 'open').map((p) => ({ id: p.id, who: p.who, what: p.what, due: p.due, watch: p.watch, days: daysBetween(today, p.due) })).filter((p) => p.days <= SOON_DAYS).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));
export const dueMarkdown = (list: ReturnType<typeof dueSoon>): string =>
  list.length ? `\n### Promises whose day has come, or is near (${list.length})\nFind out what happened, then set \`status\`, \`outcome\`, \`outcomeDate\` and a quote in \`answers.source.json\`.\n\n${list.map((p) => `- ${p.due}${p.days < 0 ? ' (passed)' : ''} \`${p.id}\`: ${p.who}. ${p.what}${p.watch ? ` Look for: ${p.watch}` : ''}`).join('\n')}\n` : '';
