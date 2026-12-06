import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApi } from '../../src/server/router';
import { seal } from '../../src/server/session';
import { diffInventory } from '../../src/domain/changes';
import type { Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

// Outside a real server Astro snapshots the environment at load time, so read it live here.
vi.mock('astro:env/server', () => ({ getSecret: (name: string) => process.env[name] }));

const SITE = 'https://site.test';
const FILE = 'https://api.github.com/repos/me/inv/contents/beyblade-inventory.json';
const REPO = 'https://api.github.com/repos/me/inv';

type Reply = { status?: number; body?: unknown; then?: Reply };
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
    // A reply may be followed by another for the next time the same request is made.
    if (reply.then) replies[key] = reply.then;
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

describe('saving changed records', () => {
  const b64 = (inv: unknown) => Buffer.from(JSON.stringify(inv)).toString('base64');
  const base = sample();
  const changed = (fn: (inv: Inventory) => void) => {
    const after = structuredClone(base);
    fn(after);
    return diffInventory(base, after);
  };
  const sentFile = (): Inventory => {
    const sent = JSON.parse(String(calls.filter((c) => c.key === `PUT ${FILE}`).at(-1)!.init!.body));
    return JSON.parse(Buffer.from(sent.content, 'base64').toString('utf8'));
  };
  const save = (changes: unknown, sha: string | null = 'a') => put({ changes, sha, message: 'Save: x' });
  const puts = () => calls.filter((c) => c.key === `PUT ${FILE}`).length;
  const hasLatest = (inv: unknown, sha = 'a') => { replies[`GET ${FILE}`] = { body: { sha, content: b64(inv) } }; };

  beforeEach(() => { replies[`PUT ${FILE}`] = { body: { content: { sha: 'next' } } }; });

  it('applies the change to the file when nothing else changed', async () => {
    hasLatest(base);
    const r = await save(changed((inv) => { inv.parts[1]!.value = 3; }));
    expect(await r.json()).toEqual({ sha: 'next' });
    expect(sentFile().parts[1]!.value).toBe(3);
    expect(sentFile().tops).toEqual(base.tops);
    expect(JSON.parse(String(calls.at(-1)!.init!.body))).toMatchObject({ sha: 'a', message: 'Save: x' });
  });

  it('merges into a file that others saved since, and returns the result', async () => {
    const theirs = structuredClone(base);
    theirs.gear[0]!.name = 'Theirs';
    hasLatest(theirs, 'later');
    replies[`GET ${REPO}/git/blobs/a`] = { body: { content: b64(base) } };
    const r = await save(changed((inv) => { inv.parts[1]!.value = 3; }));
    const body = (await r.json()) as { sha: string; data: Inventory };
    expect(body.sha).toBe('next');
    expect(body.data.gear[0]!.name).toBe('Theirs');
    expect(body.data.parts[1]!.value).toBe(3);
    expect(sentFile()).toEqual(body.data);
    expect(JSON.parse(String(calls.at(-1)!.init!.body)).sha).toBe('later');
  });

  it('refuses when the same record was changed, without writing', async () => {
    const theirs = structuredClone(base);
    theirs.parts[1]!.notes = 'theirs';
    hasLatest(theirs, 'later');
    replies[`GET ${REPO}/git/blobs/a`] = { body: { content: b64(base) } };
    expect(await outcome(await save(changed((inv) => { inv.parts[1]!.value = 3; })))).toEqual([409, 'The file changed on GitHub.']);
    expect(puts()).toBe(0);
  });

  it('refuses when the earlier version cannot be found', async () => {
    hasLatest(base, 'later');
    replies[`GET ${REPO}/git/blobs/a`] = { status: 404 };
    expect((await save(changed((inv) => { inv.parts[1]!.value = 3; }))).status).toBe(409);
  });

  it('reads again and retries when someone saves between the read and the write', async () => {
    hasLatest(base);
    replies[`PUT ${FILE}`] = { status: 409, then: { body: { content: { sha: 'next' } } } };
    expect(await (await save(changed((inv) => { inv.parts[1]!.value = 3; }))).json()).toEqual({ sha: 'next' });
    expect(puts()).toBe(2);
  });

  it('creates the file from the first change', async () => {
    replies[`GET ${FILE}`] = { status: 404 };
    const r = await save({ people: { put: [{ id: 'sam', name: 'Sam' }], remove: [] } }, null);
    expect(await r.json()).toEqual({ sha: 'next' });
    expect(sentFile().people).toEqual([{ id: 'sam', name: 'Sam' }]);
    expect(JSON.parse(String(calls.at(-1)!.init!.body))).not.toHaveProperty('sha');
  });

  it('never writes over a file it cannot read', async () => {
    replies[`GET ${FILE}`] = { body: { sha: 'a', content: Buffer.from('{nope').toString('base64') } };
    expect((await save({ people: { put: [{ id: 'sam', name: 'Sam' }], remove: [] } })).status).toBe(400);
    expect(puts()).toBe(0);
  });

  it.each([['an unknown collection', { widgets: { put: [] } }], ['a bad id', { parts: { remove: ['../x'] } }], ['nothing', null]])(
    'rejects changes with %s', async (_, changes) => {
      expect((await save(changes)).status).toBe(400);
      expect(calls.some((c) => c.key.includes('/contents/'))).toBe(false);
    });
});
