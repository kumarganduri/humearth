// For the tests: the measured files as the build reads them.
import { readFileSync } from 'node:fs';
import type { AnswersSource } from '../answers/types';
import type { NightSources } from './page';
const read = (f: string) => JSON.parse(readFileSync(`data/night/${f}.json`, 'utf8'));
export const nightFiles = (src: Pick<AnswersSource, 'ladder' | 'homes'>): NightSources => ({ us: read('us'), ie: read('ireland'), gb: read('gb'), eu: read('europe'), ladder: src.ladder, homes: src.homes ?? [] });
