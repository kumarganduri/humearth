// /code ("Does this number still hold?"), a page and a small picture for every lot, and the recall feed. Built from the ledger.
import { answerUrl, dateWords, esc, sentencesOf, SITE } from '../answers/bits';
import { shown } from './code';
import { heir, stateOf, type Lot } from './ledger';
import { lotPath, STATES } from './words';

export const CODE_PATH = '/code';
const what = (l: Lot) => `${l.stamp ? `<p class="claimline">The claim: ${esc(l.claim!)}</p><p class="lot-v"><b>${esc(l.stamp)}</b></p>` : `<p class="claimline">${esc(l.q)}</p>`}<p class="lot-r">${esc(l.result)}</p>`;

export function lotBody(l: Lot, ledger: Lot[]): string {
  const s = stateOf(l, ledger), now = heir(l, ledger), all = ledger.filter((x) => x.slug === l.slug).reverse(), more = s === 'holds' && l.to;
  return `<article class="answer about lot lot-${s}">
<p class="crumb"><a href="${CODE_PATH}">Number codes</a></p>
<h1><span aria-hidden="true">${STATES[s][0]}</span> ${STATES[s][1]}</h1>
<section class="lot-card" aria-label="What the code stands for"><p class="lot-c">Hum <b class="num">${shown(l.code)}</b> stands for</p>${what(l)}${l.plain ? `<p>${esc(l.plain)}</p>` : ''}
<p class="muted">${l.to && !more ? `Hum’s number from ${dateWords(l.from)} to ${dateWords(l.to)}.` : `Hum’s number since ${dateWords(l.from)}.`}</p></section>
<p><b>Did you see this code next to a different number?</b> Then that number isn’t Hum’s, whatever the code says.</p>
${l.note ? `<h2>What was wrong</h2>${l.note.split('\n').map((t) => `<p>${esc(t)}</p>`).join('')}` : ''}
${now && s !== 'holds' ? `<h2>The number now</h2><section class="lot-card">${what(now)}<p>${esc(now.plain)}</p><p class="muted">Its code is <a href="${lotPath(now.code)}">Hum <b class="num">${shown(now.code)}</b></a>.</p></section>` : ''}
${more ? `<p>Hum has said more about this since, and nothing in it changed. The newest code is <a href="${lotPath(now!.code)}">Hum <b class="num">${shown(now!.code)}</b></a>.</p>` : ''}
${s === 'gone' ? '' : `<p><a class="btn solid" href="${answerUrl(l.slug)}">The answer, with its sources</a></p>`}
${all.length > 1 ? `<h2>Every version</h2><ol class="lot-all">${all.map((x) => `<li><a href="${lotPath(x.code)}"><span class="num">${shown(x.code)}</span> <span>${dateWords(x.from)}${x.to ? ` to ${dateWords(x.to)}` : ', until today'}</span> <span>${esc(x.stamp ? `${x.stamp}. ${x.result}` : x.result)}</span></a></li>`).join('')}</ol>` : ''}
${s === 'holds' ? `<details><summary>Put it next to the number on your site</summary><div><p>This picture is drawn again every day. If the number changes, or Hum was wrong, it says so on your page. You don’t have to do anything.</p><p><img src="${lotPath(l.code)}.svg" alt="${esc(badgeAlt(l))}" width="420" height="64"></p><pre class="embed" id="embed-code" tabindex="0"><code>${esc(badgeCode(l))}</code></pre><p class="js-only"><button type="button" class="btn" data-copy="embed-code">Copy the code</button> <span class="muted" id="embed-done" aria-live="polite"></span></p></div></details>` : ''}
</article>`;
}

/** The alt text can't change on somebody else's page, so it never claims a state. */
const badgeAlt = (l: Lot) => `Hum number code ${shown(l.code)}: does it still hold?`;
export const badgeCode = (l: Lot) => `<a href="${SITE}${lotPath(l.code)}"><img src="${SITE}${lotPath(l.code)}.svg" alt="${esc(badgeAlt(l))}" width="420" height="64"></a>`;
/** The picture: state, the number itself (so it can't sit beside another one unnoticed), the code. No font, script or link of its own. */
export function badgeSvg(l: Lot, ledger: Lot[]): string {
  const s = stateOf(l, ledger), [icon, , word] = STATES[s], r = `${l.stamp ? `${l.stamp}. ` : ''}${l.result}`, cut = r.length > 52 ? `${r.slice(0, 51).trimEnd()}…` : r, edge = { holds: '#7D93B5', changed: '#FFA630', wrong: '#FF6B5B', gone: '#9BA1AD' }[s];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="64" viewBox="0 0 420 64" role="img"><title>${esc(`${word}: ${r} (Hum ${shown(l.code)})`)}</title><rect x="1" y="1" width="418" height="62" rx="6" fill="#0B0D12" stroke="${edge}" stroke-width="2"/><g font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif"><text x="16" y="27" font-size="15" font-weight="700" fill="#F2EBDD">${icon} ${word}</text><text x="404" y="27" font-size="14" fill="#9BA1AD" text-anchor="end">Hum ${shown(l.code)}</text><text x="16" y="49" font-size="14" fill="#F2EBDD"${cut.length > 46 ? ' textLength="388" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(cut)}</text></g></svg>\n`;
}

/** Recalls and changes, newest first: what somebody who quotes Hum has to know. */
export const moved = (ledger: Lot[]) => ledger.filter((l) => ['changed', 'wrong', 'gone'].includes(stateOf(l, ledger))).sort((a, b) => b.to!.localeCompare(a.to!) || a.slug.localeCompare(b.slug));

export function codeBody(ledger: Lot[]): string {
  const m = moved(ledger), wrong = m.filter((l) => l.end === 'wrong'), rest = m.filter((l) => l.end !== 'wrong'), head = (x: Lot) => (x.stamp ? `${x.stamp}. ${x.result}` : x.result), /* The headline may be the same and a figure in its sentence not: then show the sentences that differ. */ words = (x: Lot, y: Lot | null) => { if (!y || head(x) !== head(y)) return head(x); const mine = sentencesOf(x.plain).filter((s) => !y.plain.includes(s)); return mine.length ? mine.join(' ') : head(x); }, row = (l: Lot) => { const n = heir(l, ledger); return `<li><a href="${lotPath(l.code)}"><b>${esc(l.q)}</b> ${n && words(l, n) === words(n, l) ? `<span>${esc(head(l))}. The words are the same. A figure behind them changed.</span>` : `<span>Was: ${esc(words(l, n))}</span>${n ? ` <span>Now: ${esc(words(n, l))}</span>` : ''}`} <span class="muted">${dateWords(l.to!)}</span></a></li>`; };
  return `<article class="answer about code">
<h1>Does this number still hold?</h1>
<p class="lede">A number travels, and its correction doesn’t. So every number Hum publishes has a code, like the lot number on a box of medicine. Type it in, now or in ten years, and see if the number is still good.</p>
<form class="cd-form js-only" id="cd-form"><label for="cd-in">The code, or a whole text with codes in it</label><textarea id="cd-in" rows="3" autocomplete="off" spellcheck="false" placeholder="Like Hum 5AM-07D"></textarea><p><button class="btn solid" type="submit">Check</button> <span class="muted">What you type stays in your browser.</span></p></form>
<noscript><p>Without JavaScript, open humearth.org/n/ and the code, like <a href="${lotPath(ledger.at(-1)!.code)}">humearth.org${lotPath(ledger.at(-1)!.code)}</a>.</p></noscript>
<div id="cd-out" class="cd-out"></div><p class="sr-only" id="cd-say" role="status"></p>
<h2>Recalled (${wrong.length})</h2><p>Hum was wrong here. If you quoted one of these, please change it.</p><ul class="cd-list">${wrong.map(row).join('')}</ul>
<h2>Changed (${rest.length})</h2><p>Mostly because a source published something newer.</p><details><summary>Show them</summary><ul class="cd-list">${rest.map(row).join('')}</ul></details>
<p>Get these by themselves: <a href="/recalls.xml">a feed of recalls and changes</a>.</p>
<h2>How it works</h2><ul class="plain">
<li><b>The code is on every answer,</b> on its picture, in links people share, and in what AI assistants get from Hum.</li>
<li><b>A slip can’t lead you to the wrong number.</b> The last character checks the others. One wrong character, or two swapped, is never another number’s code.</li>
<li><b>New words don’t change it.</b> A new code comes only when the verdict or a number does.</li>
<li><b>A code never dies.</b> Hum can’t publish a new version of the site if one that people already have would stop working.</li></ul>
<h2>What it can’t do</h2><ul class="plain">
<li><b>It only helps where the code went along.</b> A number copied without it can’t be recalled.</li>
<li><b>“Still holds” means Hum hasn’t changed it,</b> not that nobody ever will. The answer shows when its sources were last checked.</li>
<li><b>Anyone can write a real code beside a false number.</b> That’s why the page for a code starts with the number it stands for, and why a pasted text is checked for a number that doesn’t match.</li></ul>
</article>`;
}

export function recallsXml(ledger: Lot[]): string {
  const m = moved(ledger).slice(0, 60);
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Hum: numbers recalled or changed</title>
  <id>${SITE}/recalls.xml</id>
  <link rel="self" href="${SITE}/recalls.xml" />
  <link rel="alternate" type="text/html" href="${SITE}${CODE_PATH}" />
  <updated>${m[0]?.to ?? ledger[0]!.from}T00:00:00Z</updated>
  <author><name>Hum</name></author>
${m.map((l) => { const n = heir(l, ledger), s = stateOf(l, ledger); return `  <entry>
    <title>${esc(`${STATES[s][2]}: ${l.q}`)}</title>
    <id>${SITE}${lotPath(l.code)}</id>
    <link rel="alternate" type="text/html" href="${SITE}${lotPath(l.code)}" />
    <updated>${l.to}T00:00:00Z</updated>
    <summary>${esc(`Hum ${shown(l.code)} stood for: ${l.stamp ? `${l.stamp}. ` : ''}${l.result}.${n ? ` Now: ${n.stamp ? `${n.stamp}. ` : ''}${n.result}.` : ''}${l.note ? ` ${l.note.replace(/\n/g, ' ')}` : ''}`)}</summary>
  </entry>`; }).join('\n')}
</feed>
`;
}
