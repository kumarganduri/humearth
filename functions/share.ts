// Cloudflare Pages Function for /share, a safety net only. "Share to Hum" is answered on the phone by public/sw.js. If that
// file isn't awake yet (the very first share after a clean-up of the browser), the phone's POST arrives here: what it holds
// is never read, kept or logged, and the visitor lands on /read, which wakes the file and asks them to share once more.
interface Ctx { request: Request }
const to = (request: Request, path: string) => new Response(null, { status: 303, headers: { location: new URL(path, request.url).href, 'cache-control': 'no-store' } });
export const onRequestPost = ({ request }: Ctx): Response => to(request, '/read#again');
export const onRequestGet = ({ request }: Ctx): Response => to(request, '/anywhere#phone');
