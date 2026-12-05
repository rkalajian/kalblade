import { createHash, randomBytes } from 'node:crypto';
import { requireEnv } from './config';
import { HttpError } from './errors';
import { LOGIN_COOKIE, SESSION_COOKIE, SIX_MONTHS, readCookie, seal, serializeCookie, unseal, type Session } from './session';

/* GitHub sign-in with state and PKCE. */

type PendingLogin = { state: string; verifier: string };

const callbackUrl = (url: URL) => `${url.origin}/api/callback`;

const sessionCookie = (session: Session) =>
  serializeCookie(SESSION_COOKIE, seal(session, requireEnv('SESSION_SECRET')), SIX_MONTHS);

export const clearSessionCookie = () => serializeCookie(SESSION_COOKIE, '', 0);

async function requestToken(params: Record<string, string>): Promise<Session> {
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({
      client_id: requireEnv('GITHUB_CLIENT_ID'),
      client_secret: requireEnv('GITHUB_CLIENT_SECRET'),
      ...params,
    }),
  });
  const json = (await response.json().catch(() => ({}))) as {
    access_token?: string; refresh_token?: string; expires_in?: number;
  };
  if (!json.access_token) throw new HttpError(401, 'GitHub sign-in expired or failed. Sign in again.');
  return {
    token: json.access_token,
    refresh: json.refresh_token ?? null,
    expires: json.expires_in ? Date.now() + json.expires_in * 1000 : null,
  };
}

export function startLogin(url: URL, headers: Headers): string {
  const pending: PendingLogin = {
    state: randomBytes(16).toString('base64url'),
    verifier: randomBytes(32).toString('base64url'),
  };
  headers.append('set-cookie', serializeCookie(LOGIN_COOKIE, seal(pending, requireEnv('SESSION_SECRET')), 600));
  return 'https://github.com/login/oauth/authorize?' + new URLSearchParams({
    client_id: requireEnv('GITHUB_CLIENT_ID'),
    redirect_uri: callbackUrl(url),
    state: pending.state,
    code_challenge: createHash('sha256').update(pending.verifier).digest('base64url'),
    code_challenge_method: 'S256',
  });
}

export async function finishLogin(request: Request, url: URL, headers: Headers): Promise<void> {
  const pending = unseal<PendingLogin>(readCookie(request, LOGIN_COOKIE) ?? '', requireEnv('SESSION_SECRET'));
  const code = url.searchParams.get('code');
  headers.append('set-cookie', serializeCookie(LOGIN_COOKIE, '', 0));
  if (!pending || !code || url.searchParams.get('state') !== pending.state) return;
  const session = await requestToken({ code, redirect_uri: callbackUrl(url), code_verifier: pending.verifier });
  headers.append('set-cookie', sessionCookie(session));
}

/** Returns the session, refreshing an expiring token and queueing the new cookie. */
export async function requireSession(request: Request, headers: Headers): Promise<Session> {
  const session = unseal<Session>(readCookie(request, SESSION_COOKIE) ?? '', requireEnv('SESSION_SECRET'));
  if (!session) throw new HttpError(401, 'Not signed in.');
  if (!session.expires || Date.now() <= session.expires - 60_000) return session;
  if (!session.refresh) throw new HttpError(401, 'Sign in again.');
  const renewed = await requestToken({ grant_type: 'refresh_token', refresh_token: session.refresh });
  headers.append('set-cookie', sessionCookie(renewed));
  return renewed;
}
