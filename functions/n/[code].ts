// Cloudflare Pages Function for /n/{code}. People copy a number code from paper or a picture and type it in any shape
// (XRP-M57, xrpm57, XRP M57): this sends each one to the one page there is. A slip goes to the checker, which says what
// it could be. Everything else is the static page or picture, untouched. The rules are src/lots/route.ts, tested there.
import { routeFor } from '../../src/lots/route';

interface Ctx { request: Request; params: { code: string | string[] }; next: () => Promise<Response> }

export async function onRequestGet({ request, params, next }: Ctx): Promise<Response> {
  const to = routeFor(String(params.code));
  if (!to) return next();
  // Only ever to a path on this site. Not remembered for good: a slip today can be a real code later.
  return new Response(null, { status: 302, headers: { location: new URL(to, request.url).href, 'cache-control': 'public, max-age=300' } });
}
