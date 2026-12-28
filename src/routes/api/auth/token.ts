import { createFileRoute } from '@tanstack/react-router';

import { getAuth, getAuthCookiePrefix } from '@/core/auth';
import { getConfig } from '@/modules/config/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { isAllowedAppProtocolUrl } from '@/lib/redirect';
import { isSiteOrigin } from '@/lib/request-security';
import { respData, respErr } from '@/lib/resp';

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (name) out[name] = decodeURIComponent(value);
  }
  return out;
}

/**
 * POST /api/auth/token
 *
 * Returns the current session token for the logged-in user.
 * Used by the auth-callback page to pass the token to the desktop client
 * via custom protocol URL (her://auth/callback?token=xxx).
 */
async function POST({ request }: { request: Request }) {
  if (!isSiteOrigin(request, request.headers.get('origin')))
    return respErr('Same-origin request required', { status: 403 });
  const limit = { intervalMs: 1000, keyPrefix: 'desktop-handoff' };
  const limited = enforceMinIntervalRateLimit(request, limit);
  if (limited) return limited;
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return respErr('Unauthorized');
    }

    const userLimited = enforceMinIntervalRateLimit(request, {
      ...limit,
      extraKey: session.user.id,
    });
    if (userLimited) return userLimited;
    const body = await request.json().catch(() => null);
    if (
      typeof body?.target !== 'string' ||
      body.target.length > 2048 ||
      !isAllowedAppProtocolUrl(
        body.target,
        await getConfig('desktop_auth_schemes')
      )
    ) {
      return respErr('Desktop sign-in is not enabled for this app', {
        status: 403,
      });
    }

    const cookies = parseCookies(request.headers.get('cookie'));
    // Cookie name varies: __Secure- prefix when using HTTPS
    const baseName = `${getAuthCookiePrefix()}.session_token`;
    const cookieName =
      `__Secure-${baseName}` in cookies ? `__Secure-${baseName}` : baseName;
    const token = cookies[cookieName];

    if (!token) {
      return respErr('No session token found');
    }

    return respData(
      { token, cookieName },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return respErr('Could not complete sign-in');
  }
}

export const Route = createFileRoute('/api/auth/token')({
  server: {
    handlers: {
      POST,
      GET: () =>
        new Response(null, { status: 405, headers: { Allow: 'POST' } }),
    },
  },
});
