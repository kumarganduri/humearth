// /guess: the stage. Drag anywhere on it (away from the middle is bigger) or use the slider; both set one number.
// Nothing moves unless the visitor moves it: the real circle is drawn when they lock a guess in, and the view zooms
// out once if it doesn't fit (at once under reduced motion). Nothing is stored or sent.
import './analytics';
import './base.css';
import './answers.css';
import './guess.css';
import { bindShares } from './answers/share';
import { wrapEven } from './answers/og';
import { afterHtml, CENTRE, endHtml, endingMine, friendFromHash, fromStep, guessWords, missWords, radius, realLabel, ringLabel, roundShort, STEPS, toStep, VIEW, VIEW_H, waiting, type Round } from './answers/guess';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T | null;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function start() {
  const json = $('guess-data')?.textContent;
  const root = $('guess'), stage = $('g-stage'), size = $<HTMLInputElement>('g-size'), lock = $<HTMLButtonElement>('g-lock');
  const mine = $<SVGCircleElement>('g-mine'), ring = $<SVGCircleElement>('g-ring'), real = $<SVGCircleElement>('g-truth'), labels = $<SVGGElement>('g-labels');
  const now = $('g-now'), doing = $('g-do'), after = $('g-after'), end = $('g-end');
  if (!json || !root || !stage || !size || !lock || !mine || !ring || !real || !labels || !now || !doing || !after || !end) return;
  const rounds = JSON.parse(json) as Round[];
  const guesses: number[] = [];
  let friend: number[] | null = null;
  const fromFriend = $('g-friend');
  const friendLink = () => { friend = friendFromHash(location.hash, rounds) ?? friend; if (friend && fromFriend) fromFriend.hidden = false; };
  friendLink();
  addEventListener('hashchange', friendLink); // a link opened over a game already on the screen
  let at = 0, wh = waiting(rounds[0]!), moved = false, locked = false, frame = 0;
  const r = () => rounds[at]!;

  /** 12 screen pixels (DESIGN.md's floor for text), in the drawing's own units. */
  let unit = 12;
  const measure = () => { unit = (12.5 * VIEW) / Math.max(140, stage.clientWidth); };
  const words = (y: number, cls: string, text: string) => `<text x="${CENTRE}" y="${y}" class="${cls}" font-size="${unit.toFixed(2)}">${text}</text>`;
  /** Text beside a circle: above it, or on a pointer from a circle too small to see. */
  const label = (text: string, rad: number, cls: string, side: 1 | -1) => {
    const tiny = rad < 9;
    const edge = CENTRE + side * (tiny ? 34 : rad);
    const y = Math.min(VIEW_H - 4, Math.max(unit, edge + (side < 0 ? -8 : unit + 5)));
    return `${tiny ? `<line x1="${CENTRE}" x2="${CENTRE}" y1="${CENTRE + side * (rad + 3)}" y2="${CENTRE + side * 32}" class="${cls}"/>` : ''}${words(y, cls, text)}`;
  };
  function draw(biggest = Math.max(r().anchor, wh, locked ? r().truth : 0)) {
    const a = radius(r().anchor, biggest), g = radius(wh, biggest), t = radius(r().truth, biggest);
    ring!.setAttribute('r', String(a));
    mine!.setAttribute('r', String(Math.max(g, 0.8)));
    real!.setAttribute('r', String(locked ? Math.max(t, 1.2) : 0));
    root!.dataset.kind = r().key;
    root!.classList.toggle('mine-in', locked && g < t); // drawn on the bright disc, so in the night colour
    root!.classList.toggle('ring-in', locked && a < t);
    // Three labels at most, and never two on one spot: the ring's goes above, the real one's below.
    const said = locked && Math.abs(g - a) > 26 && Math.abs(g - t) > 14 && g > 40 ? words(Math.max(unit, CENTRE - g + unit + 5), 'l-mine', 'your guess') : '';
    // The ring's name sits on the bright disc only if the disc is wide enough there; else it goes under the disc's own.
    const name = ringLabel(r()), up = a + 8 + unit;
    const chord = t > up ? 2 * Math.sqrt(t * t - up * up) : 0;
    const squeezed = locked && a < t && chord < name.length * unit * 0.63 + 6;
    labels!.innerHTML = (squeezed ? words(Math.min(VIEW_H - 4, CENTRE + Math.max(t, 34) + 2 * unit + 9), 'l-out', `ring inside: ${name}`) : label(name, a, 'l-ring', -1)) + (locked ? label(realLabel(r()), t, 'l-real', 1) : '') + said;
  }
  function set(next: number) {
    if (locked) return;
    wh = Math.min(r().max, Math.max(r().min, next));
    moved = true;
    lock!.disabled = false;
    const words = guessWords(r(), wh);
    size!.value = String(toStep(r(), wh));
    size!.setAttribute('aria-valuetext', words);
    now!.textContent = words.replace(/^./, (c) => c.toUpperCase());
    draw();
  }
  size.addEventListener('input', () => set(fromStep(r(), Number(size.value))));

  // Dragging on the stage: outward multiplies, inward divides, so any size is a few centimetres away.
  let from: { id: number; d: number; wh: number } | null = null; // the finger that started it: a second one changes nothing
  const away = (e: PointerEvent) => { const b = stage.getBoundingClientRect(); return Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.width / 2) / b.width; };
  stage.addEventListener('pointerdown', (e) => { if (locked || from) return; from = { id: e.pointerId, d: away(e), wh }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', (e) => { if (from?.id === e.pointerId && !locked) set(from.wh * 10 ** ((away(e) - from.d) * 7)); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stage.addEventListener(type, (e) => { if (from?.id === e.pointerId) from = null; });

  lock.addEventListener('click', () => {
    const before = Math.max(r().anchor, wh), all = Math.max(before, r().truth);
    locked = true;
    guesses[at] = wh;
    root.classList.add('locked');
    doing.hidden = true;
    after.innerHTML = afterHtml(r(), wh, at === rounds.length - 1);
    after.hidden = false;
    after.querySelector('#g-next')!.addEventListener('click', () => (at < rounds.length - 1 ? begin(at + 1) : finish()));
    after.querySelector<HTMLElement>('#g-title')!.focus({ preventScroll: true });
    if (all === before || still()) return draw();
    const t0 = performance.now(), ms = 700;
    const step = (t: number) => { const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3; draw(before * (all / before) ** e); if (p < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step);
  });

  function begin(i: number, focus = true) {
    cancelAnimationFrame(frame);
    at = i; locked = false; moved = false; wh = waiting(r());
    root!.classList.remove('locked', 'done');
    $('g-at')!.textContent = `${i + 1} of ${rounds.length}`;
    $('g-ask')!.textContent = r().ask;
    $('g-hint')!.textContent = r().hint;
    now!.textContent = 'Drag the light';
    size!.value = String(toStep(r(), wh)); size!.max = String(STEPS); size!.setAttribute('aria-valuetext', `not set yet, waiting at ${guessWords(r(), wh)}`);
    lock!.disabled = true;
    doing!.hidden = false; after!.hidden = true; end!.hidden = true;
    draw();
    if (i > 0 && fromFriend) fromFriend.hidden = true;
    if (focus) { scrollTo({ top: 0 }); $('g-ask')!.focus({ preventScroll: true }); }
  }
  function finish() {
    cancelAnimationFrame(frame);
    root!.classList.add('done');
    after!.hidden = true;
    end!.innerHTML = endHtml(rounds, guesses, friend);
    end!.hidden = false;
    bindShares(end!);
    end!.querySelector('#g-again')!.addEventListener('click', () => begin(0));
    end!.querySelector('#g-save')!.addEventListener('click', () => void save());
    scrollTo({ top: 0 });
    end!.querySelector<HTMLElement>('#g-done')!.focus({ preventScroll: true });
  }

  /** The score as a 1200 x 630 picture, drawn here in the browser. It says how far off, not the answers. */
  async function save() {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
    const x = c.getContext('2d'); if (!x) return;
    const col = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    await document.fonts?.ready;
    const text = (s: string, px: number, py: number, font: string, fill: string) => { x.font = font; x.fillStyle = fill; x.fillText(s, px, py); };
    const serif = "'Instrument Serif', Georgia, serif", mono = "'Atkinson Hyperlegible Mono', monospace", body = "'Atkinson Hyperlegible Next', sans-serif";
    x.fillStyle = col('--color-night'); x.fillRect(0, 0, 1200, 630);
    text('Hum', 72, 104, `52px ${serif}`, col('--color-text'));
    text('AI and data centres: my three guesses at their electricity', 190, 102, `26px ${body}`, col('--color-text-muted'));
    wrapEven(endingMine(rounds, guesses), 38).forEach((l, i) => text(l, 72, 190 + i * 64, `60px ${serif}`, col('--color-text')));
    rounds.forEach((q, i) => {
      text(roundShort(q.key), 72, 340 + i * 62, `30px ${body}`, col('--color-text-muted'));
      text(missWords(q, guesses[i]!), 380, 340 + i * 62, `600 36px ${mono}`, col('--color-data-centres'));
    });
    x.fillStyle = col('--color-rule'); x.fillRect(72, 546, 1056, 2);
    text('How far off are you?  humearth.org/guess', 72, 592, `700 24px ${body}`, col('--color-text-muted'));
    c.toBlob(async (b) => {
      if (!b) return;
      const file = new File([b], 'hum-three-guesses.png', { type: 'image/png' });
      // On a phone, the share sheet: it can save the picture or put it straight into a chat.
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'hum-three-guesses.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); end!.querySelector('.share-done')!.textContent = 'Saved.';
    }, 'image/png');
  }
  new ResizeObserver(() => { measure(); draw(); }).observe(stage);
  measure();
  begin(0, false);
}

start();
