import { upsertAll } from './collections';
import { settleOwners } from './ownership';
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
  const inventory: Inventory = {
    parts: upsertAll(inv.parts, backup.parts),
    tops: upsertAll(inv.tops, backup.tops),
    gear: upsertAll(inv.gear, backup.gear),
    systems: upsertAll(inv.systems, backup.systems),
    people: upsertAll(inv.people, backup.people),
    decks: upsertAll(inv.decks, backup.decks),
  };
  const count = Object.values(backup).reduce((n, list) => n + list.length, 0);
  return { inventory: settleOwners(inventory), count };
}
