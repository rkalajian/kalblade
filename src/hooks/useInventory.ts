import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../client/api';
import { diffInventory, isEmpty } from '../domain/changes';
import type { Result } from '../domain/mutations';
import { settleOwners } from '../domain/ownership';
import { emptyInventory, parseInventory, type Inventory } from '../domain/schema';

type Snapshot = {
  repo: string;
  inventory: Inventory;
  sha: string | null;
  state: 'idle' | 'loading' | 'ready' | 'blocked';
  message: string;
};

export type Commit = (change: (inventory: Inventory) => Result, message: string) => Promise<string>;

const BUSY = 'Wait for the inventory to finish loading or saving.';
const CONFLICT =
  'The file changed on GitHub, so this was not saved. The latest copy is loaded. Close this and make the change again.';

const blank = (repo: string): Snapshot => ({
  repo,
  inventory: emptyInventory(),
  sha: null,
  state: repo ? 'loading' : 'idle',
  message: repo ? `Loading ${repo}…` : '',
});

function loaded(repo: string, data: unknown, sha: string | null): Snapshot {
  const inventory = data === null ? emptyInventory() : parseInventory(data);
  if (!inventory) {
    const message = 'beyblade-inventory.json in this repository is not readable by this app. '
      + 'Nothing will be written. Fix or rename the file, then choose Reload.';
    return { ...blank(repo), state: 'blocked', message };
  }
  const message = data === null ? 'No inventory file yet. It is created when you first save.' : '';
  // Files saved before parts followed their Beyblade's owner are brought into line; the next save keeps it.
  return { repo, inventory: settleOwners(inventory), sha, state: 'ready', message };
}

/** Loads one repository's inventory and saves each change as a commit. */
export function useInventory(repo: string, onUnauthorized: () => void) {
  const [snapshot, setSnapshot] = useState(() => blank(repo));
  const [saving, setSaving] = useState(false);
  // Refs give async work the current values, not the ones from the render that started it.
  const current = useRef(snapshot);
  const busy = useRef(false);
  const generation = useRef(0);
  const unauthorized = useRef(onUnauthorized);
  unauthorized.current = onUnauthorized;

  const show = useCallback((next: Snapshot) => {
    current.current = next;
    setSnapshot(next);
  }, []);

  const reload = useCallback(async () => {
    const mine = ++generation.current;
    show(blank(repo));
    if (!repo) return;
    try {
      const { data, sha } = await api.load(repo);
      if (mine === generation.current) show(loaded(repo, data, sha));
    } catch (error) {
      if (mine !== generation.current) return;
      if (error instanceof ApiError && error.status === 401) unauthorized.current();
      show({ ...blank(repo), state: 'blocked', message: (error as Error).message });
    }
  }, [repo, show]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const commit = useCallback<Commit>(async (change, message) => {
    const before = current.current;
    if (busy.current || before.state !== 'ready' || before.repo !== repo) return BUSY;
    const result = change(before.inventory);
    if (!result.ok) return result.error;

    const changes = diffInventory(before.inventory, result.inventory);
    if (isEmpty(changes)) return '';

    busy.current = true;
    setSaving(true);
    const mine = generation.current;
    show({ ...before, inventory: result.inventory, message: '' });
    try {
      const { sha, data } = await api.save(repo, { changes, sha: before.sha, message });
      if (mine === generation.current) {
        // With `data` the file had moved on and the server merged this change into the latest copy.
        show(data ? loaded(repo, data, sha) : { ...before, inventory: result.inventory, sha, message: '' });
      }
      return '';
    } catch (error) {
      if (mine === generation.current) show(before);
      const status = error instanceof ApiError ? error.status : 0;
      if (status === 409) {
        await reload();
        return CONFLICT;
      }
      if (status === 401) unauthorized.current();
      return 'Not saved. ' + (error as Error).message;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, [repo, reload, show]);

  // Until the effect runs for a newly chosen repository, never show the previous one's data.
  const visible = snapshot.repo === repo ? snapshot : blank(repo);
  const { inventory, state, message } = visible;
  return { inventory, state, message, saving, reload, commit };
}
