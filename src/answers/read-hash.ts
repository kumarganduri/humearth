// Apart from read.ts, which is loaded after the page: the story has to leave the address before anything else runs.
import { READ_MAX } from './pure';

/** The story in "#t=…", as the Hum button sends it, or null. Anyone can write such a link, so: any length is cut to
 *  what /read takes, broken %-codes become "\ufffd" instead of an error, and the text is only ever shown escaped. */
export function textFromHash(hash: string): { text: string; cut: boolean } | null {
  const m = /^#t=([^&]*)(&cut)?/.exec(hash);
  if (!m) return null;
  // One character is at most nine in an address (three bytes, each written %XX).
  const text = m[1]!.slice(0, READ_MAX * 9 + 9).replace(/(?:%[0-9a-f]{2})+/gi, (run) => new TextDecoder().decode(Uint8Array.from(run.slice(1).split('%'), (h) => parseInt(h, 16))));
  return { text: text.slice(0, READ_MAX), cut: !!m[2] || text.length > READ_MAX };
}
