import { isPhotoId, MAX_PHOTO_BYTES } from '../domain/photos';
import { HttpError, signInAgain } from './errors';
import { github } from './github';
import type { Session } from './session';
import { repositoryPaths, requirePrivate, WRITE_REFUSED } from './storage';

/* Photos are JPEG files in an images/ folder of the chosen private repository. */

const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

function photoPaths(url: URL) {
  const { base } = repositoryPaths(url);
  const id = url.searchParams.get('id');
  if (!isPhotoId(id)) throw new HttpError(400, 'That is not a photo.');
  return { base, file: `${base}/contents/images/${id}.jpg` };
}

function checkWrite(response: Response) {
  if (response.status === 401) throw signInAgain();
  if (response.status === 403 || response.status === 404) throw new HttpError(403, WRITE_REFUSED);
  if (response.status === 409 || response.status === 422)
    throw new HttpError(409, 'The repository changed while saving the photo. Try again.');
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status} while saving.`);
}

const commit = (session: Session, file: string, method: 'PUT' | 'DELETE', body: object) =>
  github(session, file, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export async function readPhoto(session: Session, url: URL): Promise<Uint8Array<ArrayBuffer>> {
  const { base, file } = photoPaths(url);
  await requirePrivate(session, base, 'read');
  const response = await github(session, file, { headers: { accept: 'application/vnd.github.raw+json' } });
  if (response.status === 401) throw signInAgain();
  if (response.status === 404) throw new HttpError(404, 'Photo not found.');
  if (!response.ok) throw new HttpError(502, `GitHub returned ${response.status} while reading.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Anything else committed under this name is never handed to the browser.
  if (!isJpeg(bytes)) throw new HttpError(404, 'Photo not found.');
  return bytes;
}

export async function writePhoto(session: Session, url: URL, request: Request) {
  const { base, file } = photoPaths(url);
  const tooLarge = () => new HttpError(413, 'That photo is too large.');
  if (Number(request.headers.get('content-length')) > MAX_PHOTO_BYTES) throw tooLarge();
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) throw tooLarge();
  if (!isJpeg(bytes)) throw new HttpError(400, 'Photos must be JPEG images.');
  await requirePrivate(session, base, 'write');
  // No sha is sent, so an existing file can never be overwritten.
  checkWrite(await commit(session, file, 'PUT', { message: 'Add photo', content: Buffer.from(bytes).toString('base64') }));
  return { ok: true };
}

export async function deletePhoto(session: Session, url: URL) {
  const { base, file } = photoPaths(url);
  await requirePrivate(session, base, 'write');
  const found = await github(session, file, { headers: { accept: 'application/vnd.github.object+json' } });
  if (found.status === 404) return { ok: true };
  if (found.status === 401) throw signInAgain();
  if (!found.ok) throw new HttpError(502, `GitHub returned ${found.status} while reading.`);
  const { sha } = (await found.json()) as { sha: string };
  checkWrite(await commit(session, file, 'DELETE', { message: 'Remove photo', sha }));
  return { ok: true };
}
