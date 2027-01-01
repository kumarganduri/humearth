// Share to Hum: the one job of this file. When Hum is on a phone's home screen, "Share" in any app can hand it a text. The
// phone does that with a POST to /share, and this answers it on the phone itself: the text goes to /read or /where after the
// # of the address, which browsers never send, and no server sees it. It keeps nothing, caches nothing, and leaves every
// other request alone. (Registered on Android only, by src/analytics.ts; tested in src/share-to-hum.test.ts.)
const MAX = 40000, LINK = /https?:\/\/[^\s<>"')\]]+/g;

/** What was shared -> where it opens. */
function placeFor(title, text, url) {
  const t = String(text || '').trim(), words = t.replace(LINK, ' ').split(/\s+/).filter((w) => /\p{L}{2}/u.test(w)).length;
  // Most apps share only a story's link and headline. Hum never opens links, so it says what to do instead.
  if (words < 4) return '/read#link';
  const name = String(title || '').trim(), all = (name && !t.includes(name) ? `${name}\n\n${t}` : t).slice(0, MAX);
  return `${(all.match(LINK) || []).length ? '/where' : '/read'}#t=${encodeURIComponent(all)}`;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'POST' || u.origin !== self.location.origin || u.pathname !== '/share') return;
  e.respondWith((async () => {
    let to = '/read#link';
    try { const f = await e.request.formData(); to = placeFor(f.get('title'), f.get('text'), f.get('url')); } catch { /* nothing readable came along */ }
    return Response.redirect(new URL(to, self.location.origin).href, 303);
  })());
});
