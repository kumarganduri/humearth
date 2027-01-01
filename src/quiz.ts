// /quiz: ten guesses drawn from the deck, then the score. The round is picked by a seed that lives after the #,
// so a shared link deals a friend the same ten. Nothing is stored and nothing is sent.
import './analytics';
import './base.css';
import './answers.css';
import { play, type Card } from './answers/play';
import { bindShares } from './answers/share';
import { quizEndHtml } from './answers/more';
import { QUIZ_SIZE, quizFromHash, quizHash, quizPick, quizPool, quizSeed, type QuizKind } from './answers/pure';
import type { AnswersFile } from './answers/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const btn = $<HTMLButtonElement>('quiz-start'), claimsBtn = $<HTMLButtonElement>('quiz-claims'), host = $('card'), end = $('quiz-end'), note = $('quiz-note');
  if (!btn || !host || !end) return;
  let data: AnswersFile | null = null;
  const load = () => (data ? Promise.resolve(data) : fetch('/data/answers.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<AnswersFile>; }).then((d) => (data = d)));
  const sent = quizFromHash(location.hash);
  // The round's seed goes into the address as it starts, so coming back to the page or reloading it isn't a friend's link.
  const mine = (history.state as { mine?: boolean } | null)?.mine === true;
  if (sent) {
    if (note) note.textContent = `${mine ? `The same ${QUIZ_SIZE} as before, from the start` : `A friend sent you these ${QUIZ_SIZE}`}. Your guesses stay on this page: nothing is stored or sent.`;
    if (claimsBtn) claimsBtn.hidden = true; // the link already says which round
  }

  const round = (d: AnswersFile, seed: number, kind: QuizKind, own = true) => {
    const bySlug = new Map(d.answers.map((a) => [a.slug, a]));
    const cards = quizPick(quizPool(d, kind).filter((s) => bySlug.has(s)), seed).map((s) => bySlug.get(s)!);
    const got: boolean[] = [];
    try { history.replaceState(own ? { mine: true } : history.state, '', quizHash(seed, kind)); } catch { /* the round still plays */ }
    const show = (i: number) => {
      const a: Card = cards[i]!;
      host.dataset.slug = ''; // always a fresh card
      play(host, a, {
        at: i, of: cards.length, next: i < cards.length - 1 ? 'Next question' : 'See your score',
        onAnswer: (right) => { got[i] = right; },
        onNext: () => (i < cards.length - 1 ? show(i + 1) : finish()),
      });
      host.hidden = false;
      end.hidden = true;
      host.querySelector<HTMLElement>('#card-h')?.focus();
    };
    const finish = () => {
      host.hidden = true;
      host.innerHTML = '';
      end.innerHTML = quizEndHtml(cards.map((a, i) => ({ slug: a.slug, q: a.q, result: a.result, right: !!got[i] })), seed, kind);
      end.hidden = false;
      bindShares(end);
      end.querySelector('#quiz-again')?.addEventListener('click', () => round(d, quizSeed(Math.random()), kind));
      end.querySelector<HTMLElement>('#quiz-score')?.focus();
    };
    show(0);
  };

  let busy = false;
  const said = note?.textContent ?? '';
  const starts = [btn, claimsBtn].filter((b): b is HTMLButtonElement => !!b);
  for (const b of starts) b.addEventListener('click', async () => {
    if (busy) return;
    busy = true; // not `disabled`: if the questions don't come, the keyboard is still on the button
    if (note && !data) note.textContent = 'Getting the questions…';
    try {
      const d = await load();
      btn.parentElement!.hidden = true;
      host.closest('.quiz')?.classList.add('playing'); // the introduction makes room for the answer and the next button
      const from = quizFromHash(location.hash);
      round(d, from?.seed ?? quizSeed(Math.random()), from?.kind ?? (b.dataset.kind === 'claims' ? 'claims' : 'mix'), !from || mine);
      if (note) { note.removeAttribute('role'); note.textContent = said; } // the question has the floor
    } catch {
      busy = false;
      if (note) note.textContent = 'Couldn’t load the questions just now. Try again in a moment.';
    }
  });
}

start();
