import { upsert } from './collections';
import { parseInventory, type Inventory } from './schema';

export const toBackup = (inv: Inventory): string => JSON.stringify(inv, null, 1);

export function parseBackup(text: string): Inventory | null {
  try {
    return parseInventory(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Restores by id. Records that are not in the backup are left as they were. */
export function mergeBackup(inv: Inventory, backup: Inventory): { inventory: Inventory; count: number } {
  const merge = <T extends { id: string }>(current: T[], incoming: T[]) => incoming.reduce(upsert, current);
  const inventory: Inventory = {
    parts: merge(inv.parts, backup.parts),
    tops: merge(inv.tops, backup.tops),
    gear: merge(inv.gear, backup.gear),
    systems: merge(inv.systems, backup.systems),
  };
  const count = Object.values(backup).reduce((n, list) => n + list.length, 0);
  return { inventory, count };
}
