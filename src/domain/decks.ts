import { NOT_APPLICABLE, type Deck, type Inventory, type Part, type Top } from './schema';
import { findSystem } from './systems';

/*
 * Tournament decks, following the WBO Beyblade X rulebook (worldbeyblade.org/resources/).
 * The rules are kept here, in one place, so they are easy to change when the rulebook is.
 */

type Format = { id: string; name: string; size: number; /** Counter battles allow a deck of fewer than `size`. */ partial: boolean };
export const FORMATS: readonly Format[] = [
  { id: 'wbo3', name: 'WBO 3-on-3 (Beyblade X)', size: 3, partial: false },
  { id: 'wbo-counter', name: 'WBO counter battle (Beyblade X)', size: 3, partial: true },
];
export const DEFAULT_FORMAT = FORMATS[0]!.id;
/** Only parts from this generation may be used. */
const FAMILY = 'X';

/** An unknown format in an old or edited file is treated as the first one. */
export const formatOf = (id?: unknown): Format => FORMATS.find((f) => f.id === id) ?? FORMATS[0]!;

/** The Beyblade ids of a deck in battle order, one per slot, '' where empty. */
export function deckSlots(deck: Deck, size: number = formatOf(deck.format).size): string[] {
  const held = Array.isArray(deck.slots) ? deck.slots : [];
  return Array.from({ length: size }, (_, i) => (typeof held[i] === 'string' ? held[i] : ''));
}

const list = (items: (string | number)[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/** Metal lock chips may be used once each. Other (basic) lock chips may repeat. */
const METAL_LOCK_CHIPS = ['valkyrie', 'emperor'];

/**
 * Parts with the same name are the same part. Returns what makes two parts count as one, or null for
 * parts that may repeat. Re-releases, recolors and versions count as one part only if they share a name.
 */
function repeatKey(part: Part): { key: string; label: string } | null {
  const name = part.name.trim().toLowerCase();
  if (part.slot === 'Lock Chip' && !METAL_LOCK_CHIPS.some((metal) => name.includes(metal))) return null;
  // The two Lightning L-Drago blades cannot share a deck.
  if (name.includes('lightning l-drago')) return { key: `${part.slot}|lightning l-drago`, label: `Lightning L-Drago (${part.slot})` };
  return { key: `${part.slot}|${name}`, label: `${part.name.trim()} (${part.slot})` };
}

const partIn = (inv: Inventory, top: Top, slot: string): Part | undefined => {
  const id = top.slots[slot];
  return id && id !== NOT_APPLICABLE ? inv.parts.find((p) => p.id === id) : undefined;
};
const named = (part: Part | undefined, word: string) => !!part && part.name.toLowerCase().includes(word);

/** Problems with one Beyblade on its own. */
function checkTop(inv: Inventory, top: Top, slot: number): string[] {
  const issues: string[] = [];
  const system = findSystem(inv, top.sys);
  if (system && system.fam !== FAMILY) issues.push(`${top.name} (slot ${slot}) is not a Beyblade X Beyblade.`);
  const missing = (system?.slots ?? []).filter((s) => !s.opt && !top.slots[s.n]).map((s) => s.n);
  if (missing.length) issues.push(`${top.name} (slot ${slot}) is missing ${list(missing)}.`);
  const bit = partIn(inv, top, 'Bit');
  if (bit && /\b(mn|metal needle)\b/i.test(bit.name)) issues.push(`${top.name} (slot ${slot}) uses the banned MN (Metal Needle) bit.`);
  if (named(partIn(inv, top, 'Main Blade'), 'eclipse') && named(partIn(inv, top, 'Assist Blade'), 'gravity'))
    issues.push(`${top.name} (slot ${slot}) combines Gravity with Eclipse, which is not allowed.`);
  return issues;
}

/**
 * What stops a deck from being legal, in plain words. Empty means legal. Every slot holds a different,
 * complete Beyblade X Beyblade, and no part appears in more than one Beyblade of the deck.
 */
export function checkDeck(inv: Inventory, deck: Deck): string[] {
  const issues: string[] = [];
  const format = formatOf(deck.format);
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
    issues.push(...checkTop(inv, top, slots[0]!));
  }

  // A part counts once per distinct Beyblade; one Beyblade in two slots is reported above.
  const parts = new Map<string, { label: string; slots: number[]; beyblades: number }>();
  for (const [id, slots] of where) {
    const top = inv.tops.find((t) => t.id === id)!;
    const seen = new Set<string>();
    for (const partId of Object.values(top.slots)) {
      const part = partId === NOT_APPLICABLE ? undefined : inv.parts.find((p) => p.id === partId);
      const found = part && repeatKey(part);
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
