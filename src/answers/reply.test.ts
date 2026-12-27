import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkedClaims, claimsBody } from './extra';
import { homeBody, FRONT_CLAIMS } from './pages';
import { noteHtml, readData } from './read';
import { answerPage } from './render';
import { MAX, reply, REPLY_ID, replySection, replyUrl, sentencesFor, TONES, withoutVerdict, WORDS } from './reply';
import type { AnswersSource } from './types';

const src = JSON.parse(readFileSync('data/sources/answers.source.json', 'utf8')) as AnswersSource;
const claims = checkedClaims(src);
const get = (slug: string) => src.answers.find((a) => a.slug === slug)!;
const digits = (s: string) => s.match(/\d[\d,.]*\d|\d/g) ?? [];
const BANNED = /\bactually\b|debunk|\bfake\b|\bmyths?\b|\bwrong\b|\bfalse\b|misinformation|\blies?\b|\bpartly\b|as an AI|\p{Extended_Pictographic}/iu;
/** A verdict shouted. */
const STAMPED = /\b(?:YES|NO|PARTLY|NOBODY KNOWS)\b/;
/** Every message there is, and what a claim with no words of its own would get. */
const every = claims.flatMap((a) => TONES.flatMap(([t]) => [
  { a, t, slug: a.slug, text: reply(a, t) },
  { a, t, slug: 'new-claim', text: reply({ ...a, slug: 'new-claim' }, t) },
]));

describe('reply: every claim, in every tone', () => {
  it('has words of its own, and every sentence they name is in the answer', () => {
    expect(Object.keys(WORDS).sort()).toEqual(claims.map((a) => a.slug).sort());
    for (const a of claims) {
      const w = WORDS[a.slug]!, all = sentencesFor(a);
      for (const start of [...w.short, ...w.numbers, ...(w.asking ?? [])]) expect(all.some((s) => s.startsWith(start)), `${a.slug}: “${start}…”`).toBe(true);
    }
  });
  it('keeps numbers out of Hum’s own words', () => {
    for (const w of Object.values(WORDS)) expect(`${w.open} ${w.ask}`).not.toMatch(/\d|%|\b(?:hundred|thousand|million|billion|half|twice)\b/i);
  });
  it('never has a number that isn’t in that answer', () => {
    for (const { a, t, text } of every) {
      const known = new Set(digits([a.plain, a.result, a.reveal, a.answer, a.why ?? ''].join(' ')));
      for (const n of digits(text.replace(/https:\S+/, ''))) expect(known.has(n), `${a.slug} ${t}: ${n}`).toBe(true);
    }
  });
  it('fits, and ends with the link, once', () => {
    for (const { a, t, slug, text } of every) {
      expect(text.length, `${a.slug} ${t}`).toBeLessThanOrEqual(MAX[t]);
      expect(text.endsWith(` https://humearth.org/q/${slug}`), text).toBe(true);
      expect(text.split('http')).toHaveLength(2);
    }
  });
  it('is kind, in the first person, and written like the rest of Hum', () => {
    for (const { a, t, text } of every) {
      expect(text, `${a.slug} ${t}`).not.toMatch(BANNED);
      expect(text, `${a.slug} ${t}`).not.toMatch(STAMPED);
      expect(text).toMatch(/\bI (?:looked|wondered)\b/);
      expect(text).not.toMatch(/[A-Za-z]'[A-Za-z]|"|—|CO2|undefined|null| {2}|\.\./);
    }
  });
  it('starts with what is right in the claim, or a question', () => {
    for (const a of claims) {
      if (a.stamp === 'YES') expect(reply(a, 'short')).toMatch(/you’re right/i);
      if (a.stamp === 'NOBODY KNOWS') expect(reply(a, 'short')).toMatch(/nobody knows/);
      expect(reply(a, 'asking')).toMatch(/^[^.!?]+\?/);
    }
  });
  it('says each sentence once', () => {
    for (const a of claims) for (const [t] of TONES) {
      const s = reply(a, t).split(/(?<=[.?])\s+/);
      expect(new Set(s).size, `${a.slug} ${t}`).toBe(s.length);
    }
  });
});

describe('a claim added later, with no words yet', () => {
  it('drops the verdict from its plain words', () => {
    expect(withoutVerdict('Partly. One did. Two didn’t.')).toEqual(['One did.', 'Two didn’t.']);
    expect(withoutVerdict('Yes, by the best estimates: some.')).toEqual(['By the best estimates: some.']);
    expect(withoutVerdict('Nobody knows yet. One forecast.')).toEqual(['One forecast.']);
    expect(withoutVerdict('Nothing here. Not yet.')).toEqual(['Nothing here.', 'Not yet.']);
  });
  it('keeps whole sentences and drops the ones that don’t fit', () => {
    const a = { ...get('netflix'), slug: 'new-claim', plain: `No. First one. ${'Long words go here '.repeat(12).trim()}.` };
    expect(reply(a, 'short')).toBe('I wondered about that too, so I looked it up. First one. Here’s where I read it: https://humearth.org/q/new-claim');
  });
});

describe('the reply on the page', () => {
  it('is on every claim’s page and on no other answer', () => {
    for (const a of src.answers) expect(answerPage(a, src).includes(`id="${REPLY_ID}"`), a.slug).toBe(a.type === 'claim');
  });
  it('reads with scripts off, stays off paper, and has nothing inline', () => {
    const html = replySection(get('flight'));
    expect(html).toMatch(/<noscript><p class="rp-plain">I looked this up\./);
    expect(html).toContain('class="reply no-print"');
    expect(html).not.toMatch(/\sstyle=|\son[a-z]+=|<script|undefined|—/);
  });
  it('is linked from each claim in the list, each card on the front door, and each note on a story', () => {
    const list = claimsBody(src), home = homeBody(src), d = readData(src);
    for (const a of claims) {
      expect(list).toContain(`href="${replyUrl(a.slug)}">Reply<`);
      expect(noteHtml({ kind: 'claim', start: 0, end: 1, quote: 'x', text: a.plain, slug: a.slug, n: 1 }, d)).toContain(`href="${replyUrl(a.slug)}">Reply<`);
    }
    for (const s of FRONT_CLAIMS) expect(home).toContain(`href="${replyUrl(s)}">Reply<`);
    expect(noteHtml({ kind: 'claim', start: 0, end: 1, quote: 'x', text: 'x', slug: 'one-question', n: 1 }, d)).not.toContain('Reply');
  });
});
