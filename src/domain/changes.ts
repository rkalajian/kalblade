import { upsertAll } from './collections';
import { deckSlots } from './decks';
import { usedCount } from './math';
import { settleOwners } from './ownership';
import type { Inventory } from './schema';

/*
 * A save sends only the records that changed. The server applies them to the latest copy of the
 * file, so edits to different records never get in each other's way.
 */

export const COLLECTIONS = ['parts', 'tops', 'gear', 'systems', 'people', 'decks'] as const;
export type Collection = (typeof COLLECTIONS)[number];
export type Changes = { [K in Collection]?: { put: Inventory[K]; remove: string[] } };

type Stored = { id: string };
const records = (inv: Inventory, collection: Collection): Stored[] => inv[collection] as Stored[];

export function deepEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((key) => key in y && deepEqual(x[key], y[key]));
}

export const isEmpty = (changes: Changes): boolean => !COLLECTIONS.some((c) => changes[c]);

/** What it takes to turn `before` into `after`. */
export function diffInventory(before: Inventory, after: Inventory): Changes {
  const changes: Record<string, unknown> = {};
  for (const collection of COLLECTIONS) {
    const old = new Map(records(before, collection).map((r) => [r.id, r]));
    const now = records(after, collection);
    const put = now.filter((r) => {
      const was = old.get(r.id);
      return was !== r && !deepEqual(was, r);
    });
    const kept = new Set(now.map((r) => r.id));
    const remove = [...old.keys()].filter((id) => !kept.has(id));
    if (put.length || remove.length) changes[collection] = { put, remove };
  }
  return changes as Changes;
}

/** Removes, then adds or replaces. Replaced records keep their place. */
export function applyChanges(inv: Inventory, changes: Changes): Inventory {
  const next = { ...inv };
  for (const collection of COLLECTIONS) {
    const change = changes[collection];
    if (!change) continue;
    const gone = new Set(change.remove);
    const kept = records(inv, collection).filter((r) => !gone.has(r.id));
    (next as Record<string, unknown>)[collection] = upsertAll(kept, change.put as Stored[]);
  }
  return next;
}

const MAX_RECORDS = 5000;
const ID = /^[A-Za-z0-9_-]+$/;

/** Checks the shape of changes that arrive from a browser. */
export function parseChanges(input: unknown): Changes | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const parsed: Record<string, unknown> = {};
  let total = 0;
  for (const [collection, change] of Object.entries(input)) {
    if (!(COLLECTIONS as readonly string[]).includes(collection)) return null;
    if (!change || typeof change !== 'object') return null;
    const { put = [], remove = [] } = change as { put?: unknown; remove?: unknown };
    if (!Array.isArray(put) || !Array.isArray(remove)) return null;
    const goodPut = put.every((r) => !!r && typeof r === 'object' && typeof r.id === 'string' && ID.test(r.id));
    const goodRemove = remove.every((id) => typeof id === 'string' && ID.test(id));
    if (!goodPut || !goodRemove) return null;
    total += put.length + remove.length;
    if (total > MAX_RECORDS) return null;
    if (put.length || remove.length) parsed[collection] = { put, remove };
  }
  return parsed as Changes;
}

/**
 * Applies changes made against `base` to `latest`, which others may have edited since. Returns null when
 * someone changed a record this edit touches, or when the result would not make sense.
 */
export function mergeChanges(base: Inventory, latest: Inventory, changes: Changes): Inventory | null {
  for (const collection of COLLECTIONS) {
    const change = changes[collection];
    if (!change) continue;
    for (const id of [...change.put.map((r) => r.id), ...change.remove]) {
      const [was, now] = [base, latest].map((inv) => records(inv, collection).find((r) => r.id === id));
      if (!deepEqual(was, now)) return null;
    }
  }
  const merged = applyChanges(latest, changes);

  // Nothing may point at a record this edit removed, such as a Beyblade someone else just built from it.
  const removed = (c: Collection) => new Set(changes[c]?.remove);
  const [parts, systems, people, tops] = [removed('parts'), removed('systems'), removed('people'), removed('tops')];
  if (merged.tops.some((t) => Object.values(t.slots ?? {}).some((id) => parts.has(id)) || systems.has(t.sys))) return null;
  if (merged.decks.some((d) => deckSlots(d).some((id) => tops.has(id)))) return null;
  if ([...merged.tops, ...merged.parts, ...merged.gear].some((r) => !!r.ownerId && people.has(r.ownerId))) return null;

  // No part may be used more often than it exists, unless it already was.
  const overused = merged.parts.some((p) => {
    const used = usedCount(merged, p.id);
    return used > p.qty && used > usedCount(latest, p.id);
  });
  return overused ? null : settleOwners(merged);
}
