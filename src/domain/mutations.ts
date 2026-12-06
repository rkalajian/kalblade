import { NOT_APPLICABLE, type Inventory, type Part, type SystemSlot } from './schema';
import { upsert } from './collections';
import { deckSlots, formatOf } from './decks';
import { spareCount, usedCount } from './math';
import { settleOwners } from './ownership';
import { ownedCount } from './people';
import type { Photo } from './photos';
import { findSystem } from './systems';

/* Every change is a pure function: it returns a new inventory or a message for the user. */

export type Result = { ok: true; inventory: Inventory } | { ok: false; error: string };
export type Details = {
  brand: string; condition: string; paid: number | null; value: number | null; notes: string; ownerId: string;
  /** Date bought (YYYY-MM-DD), where from, and who has it on loan. Left alone when undefined. */
  acquired?: string; source?: string; loanedTo?: string;
  photos?: Photo[];
};
export type PartInput = Details & { id?: string; name: string; fam: string; slot: string; color: string; qty: number };
/** `choice` is '' for nothing, a part id, NEW_PART or NOT_APPLICABLE. */
export type SlotPick = { slot: string; choice: string; newName: string };
export type TopInput = Details & { id?: string; name: string; sys: string; spin: string; picks: SlotPick[] };
export type GearInput = Details & { id?: string; kind: 'stadium' | 'accessory'; name: string; cat: string; fam: string; qty: number };
export type SystemInput = { id?: string; name: string; fam: string; slotsText: string };

export type PersonInput = { id?: string; name: string };
export type DeckInput = { id?: string; name: string; format: string; slots: string[] };

export const NEW_PART = '__new';

export const createId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const success = (inventory: Inventory): Result => ({ ok: true, inventory });
const failure = (error: string): Result => ({ ok: false, error });

const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((r) => r.id !== id);

const details = (d: Details): Details => ({
  brand: d.brand.trim(),
  condition: d.condition.trim(),
  paid: d.paid,
  value: d.value,
  notes: d.notes.trim(),
  ownerId: d.ownerId,
  ...(d.acquired !== undefined && { acquired: d.acquired.trim() }),
  ...(d.source !== undefined && { source: d.source.trim() }),
  ...(d.loanedTo !== undefined && { loanedTo: d.loanedTo.trim() }),
  ...(d.photos && { photos: d.photos }),
});

export function savePart(inv: Inventory, input: PartInput, newId: () => string): Result {
  const name = input.name.trim();
  const qty = Math.floor(input.qty);
  const existing = inv.parts.find((p) => p.id === input.id);
  const used = existing ? usedCount(inv, existing.id) : 0;
  if (!name) return failure('Enter a name.');
  if (!(qty >= 1)) return failure('Quantity must be at least 1.');
  if (qty < used) return failure(`${used} of these are in Beyblades. Take them out before lowering the quantity.`);
  if (existing && (existing.ownerId ?? '') !== input.ownerId) {
    const elsewhere = inv.tops
      .filter((t) => t.ownerId && t.ownerId !== input.ownerId)
      .reduce((n, t) => n + Object.values(t.slots).filter((id) => id === existing.id).length, 0);
    if (elsewhere >= qty) return failure('Every copy is in a Beyblade with another owner. Change that Beyblade’s owner instead.');
  }
  const record: Part = {
    ...existing,
    ...details(input),
    id: existing?.id ?? newId(),
    name,
    // A part that is in a Beyblade keeps its generation and type.
    fam: existing && used ? existing.fam : input.fam,
    slot: existing && used ? existing.slot : input.slot,
    color: input.color.trim(),
    qty,
  };
  return success(settleOwners({ ...inv, parts: upsert(inv.parts, record) }));
}

export type BulkPartsInput = { names: string; fam: string; slot: string; brand: string; condition: string; ownerId: string };
export const MAX_BULK = 100;

/** Adds one part per line. A name already in Parts (same type, brand and owner) gains a copy instead. */
export function addParts(inv: Inventory, input: BulkPartsInput, newId: () => string): Result {
  const names = input.names.split(/\r?\n/).map((n) => n.trim()).filter(Boolean);
  if (!names.length) return failure('Enter at least one name, one per line.');
  if (names.length > MAX_BULK) return failure(`Add at most ${MAX_BULK} parts at a time.`);
  if (!input.fam || !input.slot) return failure('Choose a generation and part type.');
  const brand = input.brand.trim();
  let parts = inv.parts;
  for (const name of names) {
    const match = parts.find(
      (p) => p.fam === input.fam && p.slot === input.slot && p.brand === brand
        && (p.ownerId ?? '') === input.ownerId && p.name.toLowerCase() === name.toLowerCase(),
    );
    parts = upsert(parts, match
      ? { ...match, qty: match.qty + 1 }
      : { id: newId(), name, fam: input.fam, slot: input.slot, color: '', qty: 1, brand,
          condition: input.condition, paid: null, value: null, notes: '', ownerId: input.ownerId });
  }
  return success({ ...inv, parts });
}

export function saveTop(inv: Inventory, input: TopInput, newId: () => string): Result {
  const system = findSystem(inv, input.sys);
  const name = input.name.trim();
  const existing = inv.tops.find((t) => t.id === input.id);
  const common = details(input);
  if (!name) return failure('Enter a name.');
  if (!system) {
    // A Beyblade whose system has gone keeps it, and its parts, until another is chosen.
    if (existing?.sys !== input.sys) return failure('Choose a system.');
    const record = { ...existing, ...common, name, spin: input.spin };
    return success({ ...inv, tops: upsert(inv.tops, record) });
  }
  const blank = input.picks.find((p) => p.choice === NEW_PART && !p.newName.trim());
  if (blank) return failure(`Enter a name for the new ${blank.slot}, or choose another option.`);

  const held: Record<string, string> = existing?.sys === system.id ? existing.slots : {};
  // Stored entries for slots this system does not define are carried over untouched.
  const slots: Record<string, string> = Object.fromEntries(
    Object.entries(held).filter(([slot]) => !system.slots.some((s) => s.n === slot)),
  );
  let parts = inv.parts;
  for (const pick of input.picks) {
    if (pick.choice !== NEW_PART) {
      if (pick.choice) slots[pick.slot] = pick.choice;
      continue;
    }
    // A typed name reuses a matching spare, otherwise adds one to Parts.
    const typed = pick.newName.trim();
    const matches = parts.filter(
      (p) => p.fam === system.fam && p.slot === pick.slot
        && p.name.toLowerCase() === typed.toLowerCase() && p.brand === common.brand
        && (p.ownerId ?? '') === common.ownerId,
    );
    let part = matches.find((p) => spareCount({ ...inv, parts }, p, input.id) > 0);
    if (!part) {
      const [first] = matches;
      part = first
        ? { ...first, qty: first.qty + 1 }
        : { id: newId(), name: typed, fam: system.fam, slot: pick.slot, color: '', qty: 1,
            brand: common.brand, condition: common.condition, paid: null, value: null, notes: '', ownerId: common.ownerId };
      parts = upsert(parts, part);
    }
    slots[pick.slot] = part.id;
  }

  const usable = ({ slot }: SlotPick) => {
    const id = slots[slot];
    if (!id || id === NOT_APPLICABLE) return true;
    const part = parts.find((p) => p.id === id);
    // A reference to a part that no longer exists may stay where it already was.
    return part ? spareCount({ ...inv, parts }, part, input.id) >= 1 : held[slot] === id;
  };
  if (!input.picks.every(usable)) return failure('A chosen part is no longer spare. Pick another.');

  const record = { ...existing, ...common, id: existing?.id ?? newId(), name, sys: system.id, spin: input.spin, slots };
  return success(settleOwners({ ...inv, parts, tops: upsert(inv.tops, record) }));
}

export function saveGear(inv: Inventory, input: GearInput, newId: () => string): Result {
  const name = input.name.trim();
  const qty = Math.floor(input.qty);
  if (!name) return failure('Enter a name.');
  if (!(qty >= 1)) return failure('Quantity must be at least 1.');
  const existing = inv.gear.find((g) => g.id === input.id);
  const record = {
    ...existing, ...details(input), id: existing?.id ?? newId(),
    kind: input.kind, name, cat: input.cat.trim(), fam: input.fam, qty,
  };
  return success({ ...inv, gear: upsert(inv.gear, record) });
}

export const systemInUse = (inv: Inventory, id: string): boolean => inv.tops.some((t) => t.sys === id);

/** One part type per line; a trailing `?` marks it optional. */
const parseSlots = (text: string): SystemSlot[] =>
  text.split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ n: line.replace(/\?+$/, '').trim(), opt: line.endsWith('?') }))
    .filter((slot) => slot.n);

export function saveSystem(inv: Inventory, input: SystemInput, newId: () => string): Result {
  if (input.id && systemInUse(inv, input.id)) return success(inv);
  const name = input.name.trim();
  const fam = input.fam.trim();
  const slots = parseSlots(input.slotsText);
  if (!name || !fam || !slots.length) return failure('Enter a name, a generation and at least one part type.');
  if (new Set(slots.map((s) => s.n)).size < slots.length) return failure('Each part type needs a different name.');
  const existing = inv.systems.find((s) => s.id === input.id);
  const record = { ...existing, id: existing?.id ?? newId(), name, fam, slots };
  return success({ ...inv, systems: upsert(inv.systems, record) });
}

export function savePerson(inv: Inventory, input: PersonInput, newId: () => string): Result {
  const name = input.name.trim();
  if (!name) return failure('Enter a name.');
  if (inv.people.some((p) => p.id !== input.id && p.name.toLowerCase() === name.toLowerCase()))
    return failure('That name is already in the list.');
  const existing = inv.people.find((p) => p.id === input.id);
  return success({ ...inv, people: upsert(inv.people, { ...existing, id: existing?.id ?? newId(), name }) });
}

export function deletePerson(inv: Inventory, id: string): Result {
  if (ownedCount(inv, id)) return failure('This person owns items. Give those another owner first.');
  return success({ ...inv, people: without(inv.people, id) });
}

export function deletePart(inv: Inventory, id: string): Result {
  if (usedCount(inv, id)) return failure('This part is in a Beyblade. Remove it from that Beyblade first.');
  return success({ ...inv, parts: without(inv.parts, id) });
}
export function saveDeck(inv: Inventory, input: DeckInput, newId: () => string): Result {
  const name = input.name.trim();
  if (!name) return failure('Enter a name.');
  const existing = inv.decks.find((d) => d.id === input.id);
  const format = formatOf(input.format);
  const slots = Array.from({ length: format.size }, (_, i) => input.slots[i] ?? '');
  // A Beyblade that has gone may stay where it already was, as with parts in a Beyblade.
  const kept = new Set(existing ? deckSlots(existing) : []);
  if (slots.some((id) => id && !kept.has(id) && !inv.tops.some((t) => t.id === id)))
    return failure('Choose Beyblades from your collection.');
  const record = { ...existing, id: existing?.id ?? newId(), name, format: format.id, slots };
  return success({ ...inv, decks: upsert(inv.decks, record) });
}

export const deleteDeck = (inv: Inventory, id: string): Result => success({ ...inv, decks: without(inv.decks, id) });

/** Deleting a Beyblade takes it apart; its parts stay as spares. Decks it was in get an empty slot. */
export function deleteTop(inv: Inventory, id: string): Result {
  const decks = inv.decks.map((d) => (deckSlots(d).includes(id) ? { ...d, slots: deckSlots(d).map((s) => (s === id ? '' : s)) } : d));
  return success({ ...inv, tops: without(inv.tops, id), decks });
}
export const deleteGear = (inv: Inventory, id: string): Result => success({ ...inv, gear: without(inv.gear, id) });
export function deleteSystem(inv: Inventory, id: string): Result {
  if (systemInUse(inv, id)) return failure('Beyblades use this system. Change or delete them first.');
  return success({ ...inv, systems: without(inv.systems, id) });
}
