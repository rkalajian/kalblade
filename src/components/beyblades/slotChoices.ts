import { spareCount } from '../../domain/math';
import { NEW_PART } from '../../domain/mutations';
import { NOT_APPLICABLE, type Inventory, type System, type SystemSlot, type Top } from '../../domain/schema';

export type Pick = { choice: string; newName: string };
export type Picks = Record<string, Pick>;

export const NO_PICK: Pick = { choice: '', newName: '' };

/** Spare parts that fit a slot, plus whatever this Beyblade already holds there. */
export function slotOptions(inventory: Inventory, system: System, slot: SystemSlot, top?: Top): [string, string][] {
  const fits = inventory.parts.filter(
    (p) => p.fam === system.fam && p.slot === slot.n
      && (spareCount(inventory, p, top?.id) > 0 || top?.slots[slot.n] === p.id),
  );
  return [
    ['', slot.opt ? 'None (optional)' : 'Not listed'],
    ...fits.map((p): [string, string] => [p.id, p.color ? `${p.name} (${p.color})` : p.name]),
    [NEW_PART, 'Type a new part…'],
    [NOT_APPLICABLE, 'Built into another part'],
  ];
}

/** Starting choices for a system: the stored ones if they still exist, otherwise empty. */
export function initialPicks(inventory: Inventory, system: System, top?: Top): Picks {
  return Object.fromEntries(system.slots.map((slot) => {
    const stored = top?.sys === system.id ? top.slots[slot.n] : undefined;
    const offered = slotOptions(inventory, system, slot, top).some(([value]) => value === stored);
    return [slot.n, { ...NO_PICK, choice: offered ? stored! : '' }];
  }));
}
