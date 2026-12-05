import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleApi } from '../../src/server/router';
import { seal } from '../../src/server/session';

vi.mock('astro:env/server', () => ({ getSecret: (name: string) => process.env[name] }));

const SITE = 'https://site.test';
const REPO = 'https://api.github.com/repos/me/inv';
const FILE = `${REPO}/contents/images/abc.jpg`;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

type Reply = { status?: number; body?: unknown; bytes?: Uint8Array<ArrayBuffer> };
let replies: Record<string, Reply>;
let calls: { key: string; init?: RequestInit }[];

beforeEach(() => {
  process.env.SESSION_SECRET = 'secret';
  replies = { [`GET ${REPO}`]: { body: { private: true } } };
  calls = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    calls.push({ key, init });
    const reply = replies[key];
    if (!reply) throw new Error('Unexpected request ' + key);
    return new Response(reply.bytes ?? JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

function call(method: string, { id = 'abc', body = undefined as Uint8Array<ArrayBuffer> | undefined, origin = SITE as string | null, signedIn = true } = {}) {
  const headers = new Headers({ 'content-type': 'image/jpeg' });
  if (signedIn) headers.set('cookie', 'bey_session=' + seal({ token: 't', refresh: null, expires: null }, 'secret'));
  if (origin) headers.set('origin', origin);
  return handleApi(new Request(`${SITE}/api/photo?repo=me/inv&id=${encodeURIComponent(id)}`, { method, headers, body }));
}
const outcome = async (r: Response) => [r.status, ((await r.json()) as { error?: string }).error];
const touched = () => calls.some((c) => c.key.includes('/contents/'));

describe('reading a photo', () => {
  it('serves the JPEG privately with sniffing off', async () => {
    replies[`GET ${FILE}`] = { bytes: JPEG };
    const r = await call('GET');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/jpeg');
    expect(r.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(JPEG);
  });
  it('will not serve a file that is not a JPEG', async () => {
    replies[`GET ${FILE}`] = { bytes: new TextEncoder().encode('<script>') };
    expect(await outcome(await call('GET'))).toEqual([404, 'Photo not found.']);
  });
  it('needs a session', async () => expect((await call('GET', { signedIn: false })).status).toBe(401));
});

describe('uploading a photo', () => {
  it('commits a new file under images/', async () => {
    replies[`PUT ${FILE}`] = { status: 201 };
    expect((await call('PUT', { body: JPEG })).status).toBe(200);
    const sent = JSON.parse(String(calls.at(-1)!.init!.body));
    expect(sent).toEqual({ message: 'Add photo', content: Buffer.from(JPEG).toString('base64') });
  });
  it.each(['https://evil.test', null])('blocks origin %s', async (origin) =>
    expect(await outcome(await call('PUT', { body: JPEG, origin }))).toEqual([403, 'Request blocked.']));
  it('refuses anything but a JPEG', async () => {
    expect(await outcome(await call('PUT', { body: new TextEncoder().encode('<svg>') }))).toEqual([400, 'Photos must be JPEG images.']);
    expect(touched()).toBe(false);
  });
  it('refuses an oversized photo', async () => {
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(JPEG);
    expect(await outcome(await call('PUT', { body: big }))).toEqual([413, 'That photo is too large.']);
    expect(touched()).toBe(false);
  });
  it.each(['../beyblade-inventory', 'a/b', ''])('refuses the id %o', async (id) => {
    expect(await outcome(await call('PUT', { id, body: JPEG }))).toEqual([400, 'That is not a photo.']);
    expect(touched()).toBe(false);
  });
  it('refuses a public repository', async () => {
    replies[`GET ${REPO}`] = { body: { private: false } };
    expect((await call('PUT', { body: JPEG })).status).toBe(403);
    expect(touched()).toBe(false);
  });
});

describe('deleting a photo', () => {
  it('removes the file by its sha', async () => {
    replies[`GET ${FILE}`] = { body: { sha: 's' } };
    replies[`DELETE ${FILE}`] = {};
    expect((await call('DELETE')).status).toBe(200);
    expect(JSON.parse(String(calls.at(-1)!.init!.body))).toEqual({ message: 'Remove photo', sha: 's' });
  });
  it('is content when the file has already gone', async () => {
    replies[`GET ${FILE}`] = { status: 404 };
    expect((await call('DELETE')).status).toBe(200);
  });
});
