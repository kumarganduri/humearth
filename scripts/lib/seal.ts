// The fingerprint of the English text a translation was made from.
import { createHash } from 'node:crypto';
import type { Answer } from '../../src/answers/types';
import { englishOf } from '../../src/i18n/check';
export const sealOf = (a: Answer) => createHash('sha256').update(englishOf(a)).digest('hex').slice(0, 12);
