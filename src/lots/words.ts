// What the pages and their scripts call things.
import type { State } from './ledger';

export const lotPath = (code: string) => `/n/${code.toLowerCase()}`;
export const STATES: Record<State, [icon: string, word: string, short: string]> = {
  holds: ['✓', 'This number still holds', 'Still holds'], changed: ['→', 'This number has changed', 'Has changed'],
  wrong: ['✕', 'Recalled: Hum was wrong', 'Recalled'], gone: ['–', 'Hum took this answer down', 'Taken down'],
};
