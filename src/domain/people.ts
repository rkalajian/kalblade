import type { Inventory } from './schema';

/* Who in the household owns what. Records point at a person by id, so renaming is one change. */

/** Filter choice for records without an owner. */
export const NO_OWNER = '__none';

export type Owned = { ownerId?: string };

export function personName(inv: Inventory, ownerId: string | undefined): string {
  if (!ownerId) return '';
  return inv.people.find((p) => p.id === ownerId)?.name ?? '(missing person)';
}

/** Whether a record belongs under an owner filter. An empty filter takes everything. */
export const ownedBy = (owner = '') => (record: Owned): boolean =>
  !owner || (owner === NO_OWNER ? !record.ownerId : record.ownerId === owner);

export const ownedCount = (inv: Inventory, personId: string): number =>
  [...inv.tops, ...inv.parts, ...inv.gear].filter(ownedBy(personId)).length;
