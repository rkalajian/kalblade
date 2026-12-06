import { NOT_APPLICABLE, type Deck, type Inventory, type Part, type Top } from './schema';
import { findSystem } from './systems';

/*
 * Tournament decks, following the WBO rulebooks for Beyblade X, Burst, Metal Fight, Plastic and HMS
 * (worldbeyblade.org/resources/). Plastic and HMS use the Optional Rules Guide's Alternate Deck Construction rule,
 * which their rulebook points to; other generations allow no repeated part.
 * The rules are kept here, in one place, so they are easy to change when a rulebook is.
 */

type Repeat = { key: string; label: string };
type Generation = {
  name: string;
  /** Only parts from these generations may be used. */
  families: string[];
  /** What makes two parts the same part, or null for parts that may repeat in a deck. */
  repeat: (part: Part) => Repeat | null;
  /** Further problems with one Beyblade on its own. */
  checkTop?: (inv: Inventory, top: Top, label: string) => string[];
};

const plain = (part: Part): Repeat => ({ key: `${part.slot}|${part.name.trim().toLowerCase()}`, label: `${part.name.trim()} (${part.slot})` });

/** Metal lock chips may be used once each. Other (basic) lock chips may repeat. */
const METAL_LOCK_CHIPS = ['valkyrie', 'emperor'];

const partIn = (inv: Inventory, top: Top, slot: string): Part | undefined => {
  const id = top.slots[slot];
  return id && id !== NOT_APPLICABLE ? inv.parts.find((p) => p.id === id) : undefined;
};
const named = (part: Part | undefined, word: string) => !!part && part.name.toLowerCase().includes(word);

const GENERATIONS: Record<'X' | 'Metal' | 'Burst' | 'Plastic' | 'HMS', Generation> = {
  X: {
    name: 'Beyblade X',
    families: ['X'],
    repeat: (part) => {
      const name = part.name.trim().toLowerCase();
      if (part.slot === 'Lock Chip' && !METAL_LOCK_CHIPS.some((metal) => name.includes(metal))) return null;
      // The two Lightning L-Drago blades cannot share a deck.
      if (name.includes('lightning l-drago')) return { key: `${part.slot}|lightning l-drago`, label: `Lightning L-Drago (${part.slot})` };
      return plain(part);
    },
    checkTop: (inv, top, label) => {
      const issues: string[] = [];
      const bit = partIn(inv, top, 'Bit');
      if (bit && /\b(mn|metal needle)\b/i.test(bit.name)) issues.push(`${label} uses the banned MN (Metal Needle) bit.`);
      if (named(partIn(inv, top, 'Main Blade'), 'eclipse') && named(partIn(inv, top, 'Assist Blade'), 'gravity'))
        issues.push(`${label} combines Gravity with Eclipse, which is not allowed.`);
      return issues;
    },
  },
  // Faces may be repeated.
  Metal: { name: 'Metal Fight', families: ['Metal'], repeat: (part) => (part.slot === 'Face Bolt' ? null : plain(part)) },
  // Level Chips may be repeated. Frames and other attachments may not.
  Burst: { name: 'Burst', families: ['Burst', 'BurstPro'], repeat: (part) => (part.slot === 'Level Chip' ? null : plain(part)) },
  // Alternate Deck Construction (Plastics): only the Attack Ring and the Tip may not be shared. The Tip is the Blade Base here.
  Plastic: { name: 'Plastic', families: ['Plastic'], repeat: (part) => (part.slot === 'Attack Ring' || part.slot === 'Blade Base' ? plain(part) : null) },
  // Alternate Deck Construction (HMS): only the Running Core may not be shared.
  HMS: { name: 'HMS', families: ['HMS'], repeat: (part) => (part.slot === 'Running Core' ? plain(part) : null) },
};

type Format = { id: string; name: string; size: number; generation: keyof typeof GENERATIONS; /** Counter battles allow fewer than `size`. */ partial: boolean };
const formats = (generation: keyof typeof GENERATIONS, prefix: string, label: string, fives: boolean): Format[] => [
  { id: `${prefix}3`, name: `WBO 3-on-3 (${label})`, size: 3, generation, partial: false },
  { id: `${prefix}-counter`, name: `WBO counter battle (${label})`, size: 3, generation, partial: true },
  ...(fives ? [{ id: `${prefix}-5g`, name: `WBO 5G (${label})`, size: 5, generation, partial: false }] : []),
];
// Ids are stored in users' files. Beyblade X keeps the first ones.
export const FORMATS: readonly Format[] = [
  ...formats('X', 'wbo', 'Beyblade X', false),
  ...formats('Burst', 'burst', 'Burst', true),
  ...formats('Metal', 'metal', 'Metal Fight', true),
  ...formats('Plastic', 'plastic', 'Plastic', false),
  ...formats('HMS', 'hms', 'HMS', false),
];
export const DEFAULT_FORMAT = FORMATS[0]!.id;

/** An unknown format in an old or edited file is treated as the first one. */
export const formatOf = (id?: unknown): Format => FORMATS.find((f) => f.id === id) ?? FORMATS[0]!;

/** The Beyblades that can go in a deck of this format: built from its generation's systems. */
export function topsFor(inv: Inventory, formatId?: unknown): Top[] {
  const { families } = GENERATIONS[formatOf(formatId).generation];
  return inv.tops.filter((t) => {
    const system = findSystem(inv, t.sys);
    return !!system && families.includes(system.fam);
  });
}

/** The Beyblade ids of a deck in battle order, one per slot, '' where empty. */
export function deckSlots(deck: Deck, size: number = formatOf(deck.format).size): string[] {
  const held = Array.isArray(deck.slots) ? deck.slots : [];
  return Array.from({ length: size }, (_, i) => (typeof held[i] === 'string' ? held[i] : ''));
}

const list = (items: (string | number)[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/**
 * What stops a deck from being legal, in plain words. Empty means legal. Every slot holds a different,
 * complete Beyblade of the format's generation, and no part appears in more than one Beyblade of the deck
 * (apart from the parts that rulebook lets repeat).
 */
export function checkDeck(inv: Inventory, deck: Deck): string[] {
  const issues: string[] = [];
  const format = formatOf(deck.format);
  const generation = GENERATIONS[format.generation];
  const ids = deckSlots(deck, format.size);
  const tops = ids.map((id) => inv.tops.find((t) => t.id === id));

  ids.forEach((id, i) => {
    if (!id) {
      if (!format.partial) issues.push(`Slot ${i + 1} is empty.`);
    } else if (!tops[i]) issues.push(`Slot ${i + 1} holds a Beyblade that no longer exists.`);
  });
  if (format.partial && ids.every((id) => !id)) issues.push('Add at least one Beyblade.');

  // The slots each distinct Beyblade fills.
  const where = new Map<string, number[]>();
  tops.forEach((top, i) => top && where.set(top.id, [...(where.get(top.id) ?? []), i + 1]));
  for (const [id, slots] of where) {
    const top = inv.tops.find((t) => t.id === id)!;
    if (slots.length > 1) issues.push(`${top.name} is in slots ${list(slots)}.`);
    const label = `${top.name} (slot ${slots[0]})`;
    const system = findSystem(inv, top.sys);
    if (system && !generation.families.includes(system.fam)) issues.push(`${label} is not a ${generation.name} Beyblade.`);
    const missing = (system?.slots ?? []).filter((s) => !s.opt && !top.slots[s.n]).map((s) => s.n);
    if (missing.length) issues.push(`${label} is missing ${list(missing)}.`);
    issues.push(...(generation.checkTop?.(inv, top, label) ?? []));
  }

  // A part counts once per distinct Beyblade; one Beyblade in two slots is reported above.
  const parts = new Map<string, { label: string; slots: number[]; beyblades: number }>();
  for (const [id, slots] of where) {
    const top = inv.tops.find((t) => t.id === id)!;
    const seen = new Set<string>();
    for (const partId of Object.values(top.slots)) {
      const part = partId === NOT_APPLICABLE ? undefined : inv.parts.find((p) => p.id === partId);
      const found = part && generation.repeat(part);
      if (!found || seen.has(found.key)) continue;
      seen.add(found.key);
      const entry = parts.get(found.key) ?? { label: found.label, slots: [], beyblades: 0 };
      parts.set(found.key, { ...entry, beyblades: entry.beyblades + 1, slots: [...entry.slots, ...slots].sort((a, b) => a - b) });
    }
  }
  for (const { label, slots, beyblades } of parts.values()) {
    if (beyblades > 1) issues.push(`${label} is used in slots ${list(slots)}.`);
  }
  return issues;
}
