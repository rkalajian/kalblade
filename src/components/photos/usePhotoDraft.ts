import { useEffect, useRef, useState } from 'react';
import { api } from '../../client/api';
import { shrinkPhoto } from '../../client/image';
import { createId } from '../../domain/mutations';
import { MAX_PHOTOS, photoIds, photosOf, type Photo } from '../../domain/photos';
import type { Inventory } from '../../domain/schema';
import type { Commit } from '../../hooks/useInventory';
import { useRepo } from './RepoContext';

/** A photo in an open form. New ones carry their picture until the record is saved. */
export type DraftPhoto = { id: string; alt: string; picture?: Blob; preview?: string; uploaded?: boolean };

export function usePhotoDraft(record: { photos?: unknown } | undefined) {
  const repo = useRepo();
  const original = useRef(photosOf(record));
  const [items, setItems] = useState<DraftPhoto[]>(() => original.current.map((p) => ({ id: p.id, alt: p.alt ?? '' })));
  const [preparing, setPreparing] = useState(false);
  const [problem, setProblem] = useState('');

  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  async function add(files: File[]) {
    const room = MAX_PHOTOS - items.length;
    setProblem(files.length > room ? `Only ${MAX_PHOTOS} photos per item. The rest were left out.` : '');
    setPreparing(true);
    const added: DraftPhoto[] = [];
    for (const file of files.slice(0, room)) {
      try {
        const picture = await shrinkPhoto(file);
        const preview = URL.createObjectURL(picture);
        previews.current.push(preview);
        added.push({ id: createId(), alt: '', picture, preview });
      } catch {
        setProblem(`Could not read ${file.name}. Try a JPEG or PNG picture.`);
      }
    }
    setItems((current) => [...current, ...added].slice(0, MAX_PHOTOS));
    setPreparing(false);
  }

  const describe = (id: string, alt: string) =>
    setItems((current) => current.map((p) => (p.id === id ? { ...p, alt } : p)));
  const remove = (id: string) => {
    setProblem('');
    setItems((current) => current.filter((p) => p.id !== id));
  };

  const value: Photo[] = items.map(({ id, alt }) => (alt.trim() ? { id, alt: alt.trim() } : { id }));

  /**
   * Uploads new pictures, saves the record, then deletes files nothing refers to any more.
   * In that order a failure can leave an unused file, but never a record pointing at nothing.
   */
  const submitWith = (submit: Commit): Commit => async (change, message) => {
    if (preparing) return 'Wait for the photos to finish preparing.';
    for (const item of items) {
      if (!item.picture || item.uploaded) continue;
      try {
        await api.uploadPhoto(repo, item.id, item.picture);
        item.uploaded = true;
      } catch (error) {
        return `Not saved. Photo upload failed: ${(error as Error).message}`;
      }
    }
    let after: Inventory | undefined;
    const failure = await submit((inventory) => {
      const result = change(inventory);
      if (result.ok) after = result.inventory;
      return result;
    }, message);
    if (failure || !after) return failure;
    const kept = photoIds(after);
    const candidates = [...original.current.map((p) => p.id), ...items.filter((p) => p.uploaded).map((p) => p.id)];
    for (const id of new Set(candidates)) {
      // The record is already saved; a file left behind does no harm.
      if (!kept.has(id)) await api.deletePhoto(repo, id).catch(() => {});
    }
    return failure;
  };

  return { items, value, preparing, problem, add, describe, remove, submitWith };
}
