// Small on purpose: /read, /where and the front door each load it.
/** /read tells a text from Hum's own pages from one that came in a link, which anybody can write. Only a page of this site can
 *  leave this mark, in this tab; it holds no word of the text, and is gone as soon as it is read. */
const MARK = 'hum.carried';
export function carried(): void { try { sessionStorage.setItem(MARK, '1'); } catch { /* then it says what a link would */ } }
export function cameFromHum(): boolean { try { const on = sessionStorage.getItem(MARK) === '1'; sessionStorage.removeItem(MARK); return on; } catch { return false; } }
