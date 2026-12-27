// Which zones a typed place means: every word starts a word of the zone's name, its places or its states.
import type { ZoneRow } from './page';
const words = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
export function findZones(q: string, zones: ZoneRow[], max = 8): ZoneRow[] {
  const asked = words(q);
  if (asked.join('').length < 2) return [];
  const score = (z: ZoneRow) => { const name = words(z.name), all = [...name, ...words(z.where), ...words(z.states)]; return !asked.every((w) => all.some((x) => x.startsWith(w))) ? 0 : asked.every((w) => name.some((x) => x.startsWith(w))) ? 2 : 1; };
  return zones.map((z) => ({ z, s: score(z) })).filter((x) => x.s).sort((a, b) => b.s - a.s).slice(0, max).map((x) => x.z);
}
