// On /read: the number codes in a story, each with what it says today. The story stays in the browser; only the ledger is fetched.
import { shown } from './code';
import type { Lot } from './ledger';
import { sayLot, scan } from './scan';
import { lotPath } from './words';

export async function addCodes(out: HTMLElement, text: string): Promise<void> {
  const r = await fetch('/data/lots.json'); if (!r.ok) return;
  const found = scan(text, (await r.json()) as Lot[]); if (!found.length) return;
  const box = document.createElement('section'), h = document.createElement('h2'), ul = document.createElement('ul');
  box.className = 'rd-codes'; h.textContent = 'Hum’s numbers in this story'; ul.className = 'plain';
  for (const s of found) {
    const li = document.createElement('li'), b = document.createElement('b'), a = document.createElement('a');
    b.textContent = s.kind !== 'lot' ? (s.kind === 'slip' ? 'A code with a slip in it. ' : 'Not one of Hum’s codes. ') : s.odd ? `The number beside it (${s.odd.join(', ')}) isn’t the code’s. ` : '';
    a.href = s.kind === 'lot' ? lotPath(s.code) : `/code#${s.code}`; a.textContent = `Hum ${shown(s.code)}`;
    li.append(b, s.kind === 'lot' ? `${sayLot(s.lot, s.state, s.now)} ` : '', a); ul.append(li);
  }
  box.append(h, ul); out.querySelector('#rd-sum')?.after(box);
}
