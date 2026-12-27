// humearth.org/n/…: people type codes from paper, in any shape. Pure: what to do with one.
import { tidy, valid } from './code';

/** null: serve the page that is there. Otherwise the address to go to. */
export function routeFor(segment: string): string | null {
  let s = segment; try { s = decodeURIComponent(segment); } catch { /* as it came */ }
  const svg = /\.svg$/i.test(s), code = tidy(s.replace(/\.(?:svg|html)$/i, ''));
  if (!code) return '/code';
  if (!valid(code)) return svg ? null : `/code#${code}`; // a slip: the checker says what it could be
  const right = `${code.toLowerCase()}${svg ? '.svg' : ''}`;
  return s === right ? null : `/n/${right}`;
}
