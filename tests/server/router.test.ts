import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApi } from '../../src/server/router';
import { seal } from '../../src/server/session';
import { sample } from '../fixtures/inventory';

// Outside a real server Astro snapshots the environment at load time, so read it live here.
vi.mock('astro:env/server', () => ({ getSecret: (name: string) => process.env[name] }));

const SITE = 'https://site.test';
const FILE = 'https://api.github.com/repos/me/inv/contents/beyblade-inventory.json';
const REPO = 'https://api.github.com/repos/me/inv';

type Reply = { status?: number; body?: unknown };
let replies: Record<string, Reply>;
let calls: { key: string; init?: RequestInit }[];

beforeEach(() => {
  Object.assign(process.env, {
    SESSION_SECRET: 'secret', GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 'shh', GITHUB_APP_SLUG: 'slug',
  });
  replies = { [`GET ${REPO}`]: { body: { private: true } } };
  calls = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    calls.push({ key, init });
    const reply = replies[key];
    if (!reply) throw new Error('Unexpected request ' + key);
    return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const session = (over = {}) => 'bey_session=' + seal({ token: 't', refresh: null, expires: null, ...over }, 'secret');
function call(path: string, { method = 'GET', cookie = session(), origin = SITE as string | null, body = undefined as unknown } = {}) {
  const headers = new Headers({ cookie });
  if (origin) headers.set('origin', origin);
  return handleApi(new Request(SITE + path, { method, headers, body: body ? JSON.stringify(body) : undefined }));
}
const cookies = (r: Response) => r.headers.getSetCookie().join('\n');
const outcome = async (r: Response) => [r.status, ((await r.json()) as { error?: string }).error];
const put = (body: unknown = { data: sample(), sha: 'a', message: 'Save: x' }, origin: string | null = SITE) =>
  call('/api/data?repo=me/inv', { method: 'PUT', body, origin });

describe('sign in', () => {
  it('redirects to GitHub with PKCE', async () => {
    const r = await call('/api/login', { cookie: '' });
    expect(r.status).toBe(302);
    expect(r.headers.get('location')).toContain('https://github.com/login/oauth/authorize?');
    expect(r.headers.get('location')).toContain('code_challenge_method=S256');
    expect(cookies(r)).toMatch(/bey_login=.+HttpOnly; Secure; SameSite=Lax/);
  });
  it('ignores a callback with the wrong state', async () => {
    const login = 'bey_login=' + seal({ state: 'right', verifier: 'v' }, 'secret');
    const r = await call('/api/callback?code=c&state=wrong', { cookie: login });
    expect([r.status, r.headers.get('location')]).toEqual([302, '/']);
    expect(cookies(r)).not.toContain('bey_session');
  });
  it('rejects a missing session and clears the cookie', async () => {
    const r = await call('/api/me', { cookie: '' });
    expect(r.status).toBe(401);
    expect(cookies(r)).toContain('bey_session=; Path=/');
  });
  it('refreshes an expired token', async () => {
    replies['POST https://github.com/login/oauth/access_token'] = { body: { access_token: 'n', refresh_token: 'r2', expires_in: 3600 } };
    replies['GET https://api.github.com/user'] = { body: { login: 'me' } };
    const r = await call('/api/me', { cookie: session({ refresh: 'r', expires: 1 }) });
    expect(await r.json()).toEqual({ login: 'me', installUrl: 'https://github.com/apps/slug/installations/new' });
    expect(cookies(r)).toContain('bey_session=');
  });
});

describe('protection', () => {
  it.each(['https://evil.test', null])('blocks writes from origin %s', async (origin) =>
    expect(await outcome(await put(undefined, origin))).toEqual([403, 'Request blocked.']));
  it.each(['a/../b', 'a', 'a/..'])('rejects repository %s', async (repo) =>
    expect(await outcome(await call('/api/data?repo=' + repo))).toEqual([400, 'Choose a repository.']));
  it('sets security headers', async () => {
    const r = await call('/api/nothing');
    expect(r.status).toBe(404);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('content-security-policy')).toBe("default-src 'none'; frame-ancestors 'none'");
  });
  it('lists only private repositories that can be written', async () => {
    replies['GET https://api.github.com/user/installations?per_page=100&page=1'] = { body: { installations: [{ id: 1 }] } };
    replies['GET https://api.github.com/user/installations/1/repositories?per_page=100&page=1'] = {
      body: { repositories: [
        { full_name: 'me/z', private: true, permissions: { push: true } },
        { full_name: 'me/public', private: false, permissions: { push: true } },
        { full_name: 'me/readonly', private: true, permissions: { push: false } },
        { full_name: 'me/a', private: true, permissions: { push: true } },
      ] },
    };
    expect(await (await call('/api/repos')).json()).toEqual({ repos: [{ name: 'me/a' }, { name: 'me/z' }] });
  });
  it.each(['GET', 'PUT'])('refuses %s on a public repository', async (method) => {
    replies[`GET ${REPO}`] = { body: { private: false } };
    const r = method === 'GET' ? await call('/api/data?repo=me/inv') : await put();
    expect(await outcome(r)).toEqual([403, 'Choose a private repository. This one is public.']);
    expect(calls.some((c) => c.key.includes('/contents/'))).toBe(false);
  });
});

describe('storage', () => {
  const b64 = (text: string) => Buffer.from(text).toString('base64');
  const read = async () => (await call('/api/data?repo=me/inv')).json();

  it('reports a missing file', async () => {
    replies[`GET ${FILE}`] = { status: 404 };
    expect(await read()).toEqual({ data: null, sha: null });
  });
  it('flags unreadable JSON', async () => {
    replies[`GET ${FILE}`] = { body: { sha: 's', content: b64('{nope') } };
    expect(await read()).toEqual({ data: false, sha: 's' });
  });
  it('reads large files through the blob API', async () => {
    replies[`GET ${FILE}`] = { body: { sha: 's', content: '' } };
    replies[`GET ${REPO}/git/blobs/s`] = { body: { content: b64('{"a":1}') } };
    expect(await read()).toEqual({ data: { a: 1 }, sha: 's' });
  });
  it('writes non-Latin names intact', async () => {
    replies[`PUT ${FILE}`] = { body: { content: { sha: 'next' } } };
    const data = sample();
    data.parts[0]!.name = 'ベイ 🌀';
    data.parts[0]!.extra = 1;
    expect(await (await put({ data, sha: 'a', message: 'Save: x' })).json()).toEqual({ sha: 'next' });
    const sent = JSON.parse(String(calls.at(-1)!.init!.body));
    expect(JSON.parse(Buffer.from(sent.content, 'base64').toString('utf8'))).toEqual(data);
    expect(sent).toMatchObject({ sha: 'a', message: 'Save: x' });
  });
  it('rejects something that is not an inventory', async () =>
    expect(await outcome(await put({ data: { parts: [] } }))).toEqual([400, 'That is not an inventory.']));
  it.each([[409, 409], [422, 409], [403, 403], [404, 403], [500, 502]])('maps GitHub %i to %i', async (github, ours) => {
    replies[`PUT ${FILE}`] = { status: github };
    expect((await put()).status).toBe(ours);
  });
});
