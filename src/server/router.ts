import { requireEnv } from './config';
import { HttpError } from './errors';
import { githubJson, listRepositories } from './github';
import { clearSessionCookie, finishLogin, requireSession, startLogin } from './oauth';
import { deletePhoto, readPhoto, writePhoto } from './photos';
import { readInventory, writeInventory } from './storage';

const baseHeaders = () => new Headers({
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
});

/** Serves every /api/* request. */
export async function handleApi(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  const headers = baseHeaders();
  const json = (body: unknown, status = 200) => {
    headers.set('content-type', 'application/json');
    return new Response(JSON.stringify(body), { status, headers });
  };
  const redirect = (to: string) => {
    headers.set('location', to);
    return new Response(null, { status: 302, headers });
  };

  try {
    if (route === 'GET /api/login') return redirect(startLogin(url, headers));
    if (route === 'GET /api/callback') {
      await finishLogin(request, url, headers);
      return redirect('/');
    }
    // Everything that changes state must come from this site.
    if (request.method !== 'GET' && request.headers.get('origin') !== url.origin)
      throw new HttpError(403, 'Request blocked.');
    if (route === 'POST /api/logout') {
      headers.append('set-cookie', clearSessionCookie());
      return json({ ok: true });
    }

    const session = await requireSession(request, headers);
    switch (route) {
      case 'GET /api/me': {
        const { login } = await githubJson<{ login: string }>(session, '/user');
        const slug = encodeURIComponent(requireEnv('GITHUB_APP_SLUG'));
        return json({ login, installUrl: `https://github.com/apps/${slug}/installations/new` });
      }
      case 'GET /api/repos':
        return json({ repos: await listRepositories(session) });
      case 'GET /api/data':
        return json(await readInventory(session, url));
      case 'PUT /api/data':
        return json(await writeInventory(session, url, request));
      case 'GET /api/photo': {
        const bytes = await readPhoto(session, url);
        headers.set('content-type', 'image/jpeg');
        // A photo never changes under its id. Private, and short enough to matter little after sign-out.
        headers.set('cache-control', 'private, max-age=3600');
        return new Response(bytes, { headers });
      }
      case 'PUT /api/photo':
        return json(await writePhoto(session, url, request));
      case 'DELETE /api/photo':
        return json(await deletePhoto(session, url));
      default:
        throw new HttpError(404, 'Not found.');
    }
  } catch (error) {
    if (!(error instanceof HttpError)) {
      console.error(error);
      return json({ error: 'Something went wrong on the server.' }, 500);
    }
    if (error.status === 401) headers.append('set-cookie', clearSessionCookie());
    return json({ error: error.message }, error.status);
  }
}
