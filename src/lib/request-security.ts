/** Browser session writes use first-party origin. Auth, admin and provider
 * webhooks have their own origin checks or signature verification. */
export function foreignSessionWrite(request: Request) {
  if (
    ['GET', 'HEAD', 'OPTIONS'].includes(request.method) ||
    !request.headers.has('cookie')
  )
    return false;
  const { pathname, origin } = new URL(request.url);
  if (
    !pathname.startsWith('/api/') ||
    /^\/api\/(auth|admin|payment\/notify)\//.test(pathname)
  )
    return false;
  const source = request.headers.get('origin');
  if (source !== null) return source !== origin;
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
