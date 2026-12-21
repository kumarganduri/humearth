// /quiz: ten guesses drawn from the deck, then the score. The round is picked by a seed that lives after the #,
// so a shared link deals a friend the same ten. Nothing is stored and nothing is sent.
import './analytics';
import './base.css';
import './answers.css';
import { play, type Card } from './answers/play';
import { bindShares } from './answers/share';
import { quizEndHtml } from './answers/more';
import { QUIZ_SIZE, quizHash, quizPick, quizPool, quizSeed, quizSeedFromHash } from './answers/pure';
import type { AnswersFile } from './answers/types';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

function start() {
  const btn = $<HTMLButtonElement>('quiz-start'), host = $('card'), end = $('quiz-end'), note = $('quiz-note');
  if (!btn || !host || !end) return;
  let data: AnswersFile | null = null;
  const load = () => (data ? Promise.resolve(data) : fetch('/data/answers.json').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<AnswersFile>; }).then((d) => (data = d)));
  if (quizSeedFromHash(location.hash) && note) note.textContent = `A friend sent you these ${QUIZ_SIZE}. Your guesses stay on this page: nothing is stored or sent.`;

  const round = (d: AnswersFile, seed: number) => {
    const bySlug = new Map(d.answers.map((a) => [a.slug, a]));
    const cards = quizPick(quizPool(d).filter((s) => bySlug.has(s)), seed).map((s) => bySlug.get(s)!);
    const got: boolean[] = [];
    try { history.replaceState(history.state, '', quizHash(seed)); } catch { /* the round still plays */ }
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
      if (i > 0) host.querySelector<HTMLElement>('#card-h')?.focus();
    };
    const finish = () => {
      host.hidden = true;
      host.innerHTML = '';
      end.innerHTML = quizEndHtml(cards.map((a, i) => ({ slug: a.slug, q: a.q, result: a.result, right: !!got[i] })), seed);
      end.hidden = false;
      bindShares(end);
      end.querySelector('#quiz-again')?.addEventListener('click', () => round(d, quizSeed(Math.random())));
      end.querySelector<HTMLElement>('#quiz-score')?.focus();
    };
    show(0);
  };

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const d = await load();
      btn.parentElement!.hidden = true;
      round(d, quizSeedFromHash(location.hash) ?? quizSeed(Math.random()));
      host.querySelector<HTMLElement>('#card-h')?.focus();
    } catch {
      btn.disabled = false;
      if (note) note.textContent = 'Couldn’t load the questions just now. Try again in a moment.';
    }
  });
}

start();
