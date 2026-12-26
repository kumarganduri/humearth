// Saying a result out loud, once. A live region that follows every keystroke or slider step makes a screen reader
// read the whole card again and again over what the visitor is doing. So the cards themselves are quiet, and one
// hidden status line (role="status") gets a short version when the visitor pauses.

export const SAY_WAIT = 1000;

/** `say(text)`: puts the text in the status line `id` after a pause; a newer text replaces one still waiting. */
export function sayer(id: string, wait = SAY_WAIT): (text: string) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (text) => {
    clearTimeout(timer);
    timer = setTimeout(() => { const el = document.getElementById(id); if (el) el.textContent = text; }, wait);
  };
}

/** A result card (year.css: .y-line rows) in one breath: "Homes: 250,000 US homes for a year. …", or its problem. */
export function cardSays(card: ParentNode): string {
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const lines = [...card.querySelectorAll('.y-line')].map((l) => `${text(l.querySelector('.k'))}: ${text(l.querySelector('.val'))}.`);
  return lines.length ? lines.join(' ') : text(card.querySelector('.y-who'));
}
