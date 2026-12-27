// On an answer opened from an old link: what became of the number that link was sent for. Loaded only when the codes differ.
import { shown } from './code';
import type { Lot } from './ledger';
import { look } from './scan';
import { lotPath } from './words';

export async function tell(had: string, now: string): Promise<void> {
  const r = await fetch('/data/lots.json'); if (!r.ok) return;
  const s = look(had, (await r.json()) as Lot[]); if (s?.kind !== 'lot' || s.now?.code !== now || s.state === 'holds') return;
  const p = document.createElement('p'), b = document.createElement('b'), a = document.createElement('a');
  p.className = 'sent-note'; p.setAttribute('role', 'status');
  b.textContent = s.state === 'wrong' ? 'The number in the link you were sent was wrong, and Hum fixed it.' : 'The number has changed since this link was sent.';
  a.href = lotPath(had); a.textContent = `See Hum ${shown(had)}`;
  p.append(b, ` It said: ${s.lot.stamp ? `${s.lot.stamp}. ` : ''}${s.lot.result}. `, a, '.');
  document.querySelector('.answer h1')?.after(p);
}
