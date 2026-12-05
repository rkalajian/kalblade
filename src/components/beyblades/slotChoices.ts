import { spareCount } from '../../domain/math';
import { NEW_PART } from '../../domain/mutations';
import { personName } from '../../domain/people';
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
  const stored = top?.sys === system.id ? top.slots[slot.n] : undefined;
  // Keep a stored reference selectable even when it no longer fits, so saving cannot drop it.
  const stray: [string, string][] = [];
  if (stored && stored !== NOT_APPLICABLE && !fits.some((p) => p.id === stored)) {
    const part = inventory.parts.find((p) => p.id === stored);
    stray.push([stored, part ? `${part.name} (does not fit this slot)` : '(missing part)']);
  }
  return [
    ['', slot.opt ? 'None (optional)' : 'Not listed'],
    ...stray,
    ...fits.map((p): [string, string] => {
      const extra = [p.color, personName(inventory, p.ownerId)].filter(Boolean).join(', ');
      return [p.id, extra ? `${p.name} (${extra})` : p.name];
    }),
    [NEW_PART, 'Type a new part…'],
    [NOT_APPLICABLE, 'Built into another part'],
  ];
}

/** Starting choices for a system: the stored ones for the Beyblade's own system, otherwise empty. */
export function initialPicks(system: System, top?: Top): Picks {
  return Object.fromEntries(system.slots.map((slot) => {
    const stored = top?.sys === system.id ? top.slots[slot.n] : undefined;
    return [slot.n, { ...NO_PICK, choice: stored ?? '' }];
  }));
}
