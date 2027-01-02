// /sources: the page is prebuilt (src/how/sources.ts). This narrows the list of every page Hum quotes. Nothing is sent.
import './analytics';
import './base.css';
import './answers.css';
import { SEARCH_MAX } from './answers/pure';

const q = document.getElementById('sr-q') as HTMLInputElement | null, list = document.getElementById('sr-list'), note = document.getElementById('sr-n');
if (q && list && note) {
  const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), box = list.closest('details')!;
  const rows = [...list.children].map((li) => ({ li: li as HTMLElement, text: fold(li.textContent!) }));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const filter = () => {
    const words = fold(q.value.slice(0, SEARCH_MAX)).split(/\s+/).filter(Boolean); let n = 0;
    for (const r of rows) { const on = words.every((w) => r.text.includes(w)); r.li.hidden = !on; if (on) n++; }
    if (words.length) box.open = true;
    clearTimeout(timer); // said once the typing stops, not at every letter
    timer = setTimeout(() => { note.textContent = !words.length ? '' : n ? `${n} of ${rows.length} pages.` : 'Hum quotes no page like that.'; }, 400);
  };
  q.addEventListener('input', filter);
  if (q.value) filter(); // the browser may have kept what was typed
}
