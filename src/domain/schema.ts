import { z } from 'zod';

/*
 * Shape of beyblade-inventory.json. Validation is deliberately lenient: only the
 * fields the app cannot work without are checked, and unknown fields are kept,
 * so files written by earlier versions always load.
 */

export const NOT_APPLICABLE = '__na';

type Extra = { [field: string]: unknown };
type Common = Extra & {
  id: string;
  name: string;
  brand?: string;
  condition?: string;
  paid?: number | null;
  value?: number | null;
  notes?: string;
  /** Id of a person. */
  ownerId?: string;
  /** Read through `photosOf`. */
  photos?: unknown;
};
export type Part = Common & { fam: string; slot: string; color?: string; qty: number };
export type Top = Common & { sys: string; spin?: string; slots: Record<string, string> };
export type Gear = Common & { kind?: string; cat?: string; fam?: string; qty: number };
export type SystemSlot = { n: string; opt?: boolean };
export type System = Extra & { id: string; name: string; fam: string; slots: SystemSlot[] };
export type Person = Extra & { id: string; name: string };
/** A set of built Beyblades to take to a tournament. `slots` holds Beyblade ids in battle order; '' is empty. Read through `deckSlots`. */
export type Deck = Extra & { id: string; name: string; format?: string; slots?: unknown };
export type Inventory = { parts: Part[]; tops: Top[]; gear: Gear[]; systems: System[]; people: Person[]; decks: Deck[] };

// Zod's compiled validators probe `new Function`, which the Content Security Policy forbids.
z.config({ jitless: true });

const identity = { id: z.string().regex(/^[A-Za-z0-9_-]+$/), name: z.string() };
// Number.isInteger, not .int(): the latter also rejects very large whole numbers older files may hold.
const quantity = z.custom<number>((v) => Number.isInteger(v) && (v as number) > 0);
const present = z.custom<unknown>(Boolean);

const part = z.looseObject({ ...identity, qty: quantity, fam: present, slot: present });
const top = z.looseObject({ ...identity, sys: present, slots: z.custom<unknown>((v) => !!v && typeof v === 'object') });
const gear = z.looseObject({ ...identity, qty: quantity });
const system = z.looseObject({ ...identity, fam: present, slots: z.array(z.unknown()) });
const person = z.looseObject(identity);
const deck = z.looseObject(identity);

const file = z.object({
  parts: z.array(part),
  tops: z.array(top),
  gear: z.array(gear),
  systems: z.array(system),
});

/** Later records win when two share an id. */
const uniqueById = <T extends { id: string }>(records: T[]): T[] => [
  ...new Map(records.map((r) => [r.id, r])).values(),
];

export const emptyInventory = (): Inventory => ({ parts: [], tops: [], gear: [], systems: [], people: [], decks: [] });

export function parseInventory(input: unknown): Inventory | null {
  if (!file.safeParse(input).success) return null;
  // Use the original objects so nothing is reordered or dropped.
  const raw = input as Inventory;
  return {
    parts: uniqueById(raw.parts),
    tops: uniqueById(raw.tops),
    gear: uniqueById(raw.gear),
    systems: uniqueById(raw.systems),
    // Added later, so a missing list or a bad entry must not stop a file from loading.
    people: Array.isArray(raw.people) ? uniqueById(raw.people.filter((p) => person.safeParse(p).success)) : [],
    decks: Array.isArray(raw.decks) ? uniqueById(raw.decks.filter((d) => deck.safeParse(d).success)) : [],
  };
}
