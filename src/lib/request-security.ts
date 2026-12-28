import { serverSiteOrigin } from './site-origin';

/**
 * Whether an Origin header names this site. Behind a proxy that ends HTTPS,
 * the server sees its own requests as http://, so the configured public
 * origin counts as well. Plain-http values (local defaults) never do.
 */
export function isSiteOrigin(request: Request, source: string | null) {
  if (!source) return false;
  if (source === new URL(request.url).origin) return true;
  try {
    return source.startsWith('https://') && source === serverSiteOrigin();
  } catch {
    return false;
  }
}

/** Browser session writes use first-party origin. Auth, admin and provider
 * webhooks have their own origin checks or signature verification. */
export function foreignSessionWrite(request: Request) {
  if (
    ['GET', 'HEAD', 'OPTIONS'].includes(request.method) ||
    !request.headers.has('cookie')
  )
    return false;
  const { pathname } = new URL(request.url);
  if (
    !pathname.startsWith('/api/') ||
    /^\/api\/(auth|admin|payment\/notify)\//.test(pathname)
  )
    return false;
  const source = request.headers.get('origin');
  if (source !== null) return !isSiteOrigin(request, source);
  const site = request.headers.get('sec-fetch-site');
  return site !== null && site !== 'same-origin';
}

export function applyResponseHeaders(response: Response, pathname: string) {
  const headers = response.headers;
  headers.set('X-Content-Type-Options', 'nosniff');
  if (pathname.startsWith('/api/') && !headers.has('Cache-Control'))
    headers.set('Cache-Control', 'private, no-store');
  if (headers.get('content-type')?.includes('text/html')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (process.env.NODE_ENV === 'production') {
      headers.set('X-Frame-Options', 'SAMEORIGIN');
      headers.append(
        'Content-Security-Policy',
        "frame-ancestors 'self'; base-uri 'self'; object-src 'none'"
      );
    }
  }
}
