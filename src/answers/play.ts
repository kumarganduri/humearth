// Playing one card (Today, the quiz): the guess buttons, the right answer marked, then the reveal.
import { cardHtml, isRightChoice, revealHtml } from './render';
import { bindShares } from './share';
import type { AnswersFile } from './types';

export type Card = AnswersFile['answers'][number];

export function play(host: HTMLElement, a: Card, opts: { at?: number; of?: number; next?: string; onAnswer?: (right: boolean) => void; onNext?: () => void }) {
  // A card prebuilt into the page is woken in place, not redrawn (a redraw would repaint the largest text late).
  if (host.dataset.slug !== a.slug || !host.querySelector('.choices')) host.innerHTML = cardHtml(a, opts.at !== undefined ? { at: opts.at, of: opts.of! } : undefined);
  host.dataset.slug = a.slug;
  const buttons = [...host.querySelectorAll<HTMLButtonElement>('.choices button')];
  const choiceOf = (b: HTMLButtonElement) => (b.dataset.k ? { k: b.dataset.k } : { i: Number(b.dataset.i) });
  for (const b of buttons) b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') === 'true') return;
    const right = isRightChoice(a, choiceOf(b));
    for (const x of buttons) {
      x.setAttribute('aria-disabled', 'true');
      if (isRightChoice(a, choiceOf(x))) { x.classList.add('is-right'); x.insertAdjacentHTML('beforeend', '<span class="tag">✓ Right answer</span>'); }
      if (x === b) { x.classList.add('is-mine'); if (!right) x.insertAdjacentHTML('beforeend', '<span class="tag">✕ Your guess</span>'); }
    }
    opts.onAnswer?.(right);
    const rv = host.querySelector<HTMLElement>('#reveal')!;
    rv.innerHTML = revealHtml(a, right, opts.next ? { label: opts.next } : undefined);
    rv.hidden = false;
    host.querySelector('.tellme')?.setAttribute('hidden', ''); // the reveal has its own link to the full answer
    bindShares(rv);
    rv.querySelector<HTMLElement>('#rv-h')!.focus();
    if (opts.onNext) rv.querySelector('#next-card')?.addEventListener('click', opts.onNext);
  });
}
