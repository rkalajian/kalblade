import { applyChanges, mergeChanges, parseChanges } from '../domain/changes';
import { settleOwners } from '../domain/ownership';
import { emptyInventory, parseInventory, type Inventory } from '../domain/schema';
import { HttpError, signInAgain } from './errors';
import { github, githubJson } from './github';
import type { Session } from './session';

/* The inventory is one JSON file in a private repository chosen by the user. */

const FILE = 'beyblade-inventory.json';
export const WRITE_REFUSED = 'GitHub refused the write. Check that the app has Contents read and write access to this repository.';

export function repositoryPaths(url: URL) {
  const [owner, name, extra] = (url.searchParams.get('repo') ?? '').split('/');
  const valid = (p?: string) => !!p && /^[A-Za-z0-9_.-]+$/.test(p) && p !== '.' && p !== '..';
  if (!valid(owner) || !valid(name) || extra !== undefined) throw new HttpError(400, 'Choose a repository.');
  const base = `/repos/${owner}/${name}`;
  return { base, file: `${base}/contents/${FILE}` };
}

/** Collections are only ever read from or written to private repositories. */
export async function requirePrivate(session: Session, base: string, action: 'read' | 'write') {
  const response = await github(session, base);
  if (response.status === 401) throw signInAgain();
  if (action === 'write' && (response.status === 403 || response.status === 404))
    throw new HttpError(403, WRITE_REFUSED);
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status}.`);
  const repository = (await response.json()) as { private?: boolean };
  if (repository.private !== true) throw new HttpError(403, 'Choose a private repository. This one is public.');
}

/** Parses a file's base64 content. `false` marks something the app cannot read. */
function decode(base64: string): unknown {
  try {
    return JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
  } catch {
    return false;
  }
}

async function fetchFile(session: Session, base: string, file: string): Promise<{ data: unknown; sha: string | null }> {
  // The "object" media type works up to 100 MB; above 1 MB it comes back without content.
  const response = await github(session, file, { headers: { accept: 'application/vnd.github.object+json' } });
  if (response.status === 404) return { data: null, sha: null };
  if (response.status === 401) throw signInAgain();
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status} while reading.`);
  const { content, sha } = (await response.json()) as { content?: string; sha: string };
  const base64 = content || (await githubJson<{ content: string }>(session, `${base}/git/blobs/${sha}`)).content;
  // An unreadable file is reported, and the page refuses to overwrite it.
  return { data: decode(base64), sha };
}

export async function readInventory(session: Session, url: URL) {
  const { base, file } = repositoryPaths(url);
  await requirePrivate(session, base, 'read');
  return fetchFile(session, base, file);
}

/** What the file held at an earlier version, which is what a browser's changes were made against. */
async function fetchVersion(session: Session, base: string, sha: string): Promise<unknown> {
  const response = await github(session, `${base}/git/blobs/${encodeURIComponent(sha)}`);
  if (response.status === 401) throw signInAgain();
  if (!response.ok) throw new HttpError(409, 'The file changed on GitHub.');
  return decode(((await response.json()) as { content: string }).content);
}

async function putFile(session: Session, file: string, message: unknown, data: unknown, sha: string | null): Promise<string> {
  const response = await github(session, file, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      message: String(message || 'Update inventory').slice(0, 200),
      content: Buffer.from(JSON.stringify(data, null, 2) + '\n').toString('base64'),
      ...(sha ? { sha } : {}),
    }),
  });
  if (response.status === 409 || response.status === 422) throw new HttpError(409, 'The file changed on GitHub.');
  if (response.status === 401) throw signInAgain();
  if (response.status === 403 || response.status === 404) throw new HttpError(403, WRITE_REFUSED);
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status} while saving.`);
  return ((await response.json()) as { content: { sha: string } }).content.sha;
}

type Body = { data?: unknown; changes?: unknown; sha?: string | null; message?: unknown };

/**
 * Applies a browser's changed records to the latest file. When the file moved on since the browser
 * loaded it, the changes are merged if they touch nothing others edited, and the merged copy is returned.
 */
async function saveChanges(session: Session, base: string, file: string, body: Body) {
  const changes = parseChanges(body.changes);
  if (!changes) throw new HttpError(400, 'That is not a change.');
  for (let attempt = 0; ; attempt++) {
    const latest = await fetchFile(session, base, file);
    const current: Inventory | null = latest.data === null ? emptyInventory() : parseInventory(latest.data);
    if (!current) throw new HttpError(400, 'The file on GitHub is not readable by this app. Nothing was written.');

    const reconciled = latest.sha !== (body.sha ?? null);
    let merged: Inventory | null;
    if (!reconciled) merged = settleOwners(applyChanges(current, changes));
    else {
      const was = body.sha ? await fetchVersion(session, base, body.sha) : null;
      const before = was === null ? emptyInventory() : parseInventory(was);
      merged = before && mergeChanges(before, current, changes);
    }
    if (!merged) throw new HttpError(409, 'The file changed on GitHub.');
    if (!parseInventory(merged)) throw new HttpError(400, 'That is not an inventory.');
    try {
      const sha = await putFile(session, file, body.message, merged, latest.sha);
      return reconciled ? { sha, data: merged } : { sha };
    } catch (error) {
      // Someone saved between the read and the write; read again.
      if (!(error instanceof HttpError && error.status === 409 && attempt < 2)) throw error;
    }
  }
}

export async function writeInventory(session: Session, url: URL, request: Request) {
  const { base, file } = repositoryPaths(url);
  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body) throw new HttpError(400, 'That is not an inventory.');
  // Pages opened before changes were sent one by one still send the whole inventory.
  if (!('changes' in body) && !parseInventory(body.data)) throw new HttpError(400, 'That is not an inventory.');
  await requirePrivate(session, base, 'write');
  if ('changes' in body) return saveChanges(session, base, file, body);
  return { sha: await putFile(session, file, body.message, body.data, body.sha ?? null) };
}
