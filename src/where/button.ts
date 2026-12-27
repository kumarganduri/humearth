// The bookmark: takes what is selected on any page, with its links, to /where. Same rules as src/answers/anywhere.ts: it loads
// nothing, the text goes after the # (never sent to a server), and the address is only ever set inside an empty tab, out of
// reach of the page's own scripts. A comment has a line to itself, and every statement ends in ; or }.
import { SITE } from '../answers/render';
import { MAX_TEXT } from './parse';

const CODE = String.raw`(() => {
  const HUM = '{HUM}', MAX = {MAX};
  const picked = getSelection();
  let out = '';
  // The words as they stand, with each link written out: [words](address).
  const walk = (n) => {
    if (n.nodeType === 3) { out += n.data.replace(/\s+/g, ' '); return; }
    if (n.nodeType !== 1 && n.nodeType !== 11) return;
    if (/^(script|style|noscript|svg|button)$/i.test(n.nodeName)) return;
    const href = n.nodeName === 'A' && /^https?:/.test(n.href) ? n.href : '';
    if (href) { out += '[' + (n.textContent.replace(/[\[\]\s]+/g, ' ').trim() || 'source') + '](' + href + ')'; return; }
    const block = /^(p|div|li|h[1-6]|br|tr|blockquote|ul|ol)$/i.test(n.nodeName);
    if (block) out += '\n';
    n.childNodes.forEach(walk);
    if (block) out += '\n';
  };
  for (let i = 0; i < picked.rangeCount; i++) walk(picked.getRangeAt(i).cloneContents());
  const text = out.replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX).replace(/\p{Cs}/gu, '');
  if (text.length < 20) { alert('Select the answer first, with its links. Then press the button again.'); return; }
  let tab = document;
  try { tab = open().document; } catch (e) {}
  const link = tab.createElement('a');
  link.rel = 'noreferrer';
  link.href = HUM + '/where#t=' + encodeURIComponent(text);
  link.click();
})();`;
export const buttonSource = (site: string = SITE) => CODE.replace('{HUM}', site).replace('{MAX}', String(MAX_TEXT));
export const buttonAddress = (site?: string) => `javascript:${encodeURIComponent(buttonSource(site).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')).join(' '))}`;
