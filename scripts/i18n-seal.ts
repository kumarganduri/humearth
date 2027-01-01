// npm run i18n:seal -- <slug> [...]: say that these Spanish answers have been read against today's English. Only after doing it.
import { readFileSync, writeFileSync } from 'node:fs';
import type { AnswersSource } from '../src/answers/types';
import { translationErrors, type Spanish } from '../src/i18n/check';
import { sealOf } from './lib/seal';
const F = 'data/i18n/es.json', es = JSON.parse(readFileSync(F, 'utf8')) as Spanish, src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
for (const slug of process.argv.slice(2)) {
  const t = es.answers[slug], a = src.answers.find((x) => x.slug === slug); if (!t || !a) throw new Error(`no Spanish answer "${slug}"`);
  const errs = translationErrors(slug, t, a); if (errs.length) throw new Error(errs.join('\n'));
  t.of = sealOf(a); console.log(`sealed ${slug}`);
}
writeFileSync(F, `${JSON.stringify(es, null, 2)}\n`);
