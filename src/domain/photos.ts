import type { Inventory } from './schema';

/* Records refer to photos by id. The image files live beside the inventory file in the repository. */

export type Photo = { id: string; alt?: string };

export const MAX_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

/** The id becomes a file name, so it may not contain anything a path could use. */
export const isPhotoId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);

export function photosOf(record: { photos?: unknown } | undefined): Photo[] {
  if (!Array.isArray(record?.photos)) return [];
  return record.photos.filter((p): p is Photo => isPhotoId((p as Photo | null)?.id));
}

export const photoIds = (inv: Inventory): Set<string> =>
  new Set([...inv.tops, ...inv.parts, ...inv.gear].flatMap((record) => photosOf(record).map((p) => p.id)));

/** Scales a picture down so that neither side exceeds `max`. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
