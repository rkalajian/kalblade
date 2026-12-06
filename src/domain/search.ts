import { toAmount, topSum } from './math';
import { ownedBy, personName } from './people';
import type { Deck, Gear, Inventory, Part, Person, System, Top } from './schema';
import { deckSlots } from './decks';
import { allSystems, findSystem } from './systems';
import { toText } from './text';

export const SORTS = [
  ['name', 'Name A to Z'],
  ['name-desc', 'Name Z to A'],
  ['value-desc', 'Value, highest first'],
  ['value-asc', 'Value, lowest first'],
] as const;
export type Sort = (typeof SORTS)[number][0];

/** `owner` is a person id, NO_OWNER, or empty for everyone. */
export type Filter = { query: string; family: string; owner?: string; sort?: Sort };

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.join(' ').toLowerCase().includes(q);
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/** Orders by name or by value. Records with no value come last either way. */
function ordered<T extends { name: string }>(list: T[], sort: Sort = 'name', valueOf: (record: T) => number | null): T[] {
  if (sort === 'name') return list.sort(byName);
  if (sort === 'name-desc') return list.sort((a, b) => byName(b, a));
  const direction = sort === 'value-desc' ? -1 : 1;
  return list.sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === null || y === null) return x === y ? byName(a, b) : x === null ? 1 : -1;
    return direction * (x - y) || byName(a, b);
  });
}

export function filterTops(inv: Inventory, { query, family, owner, sort }: Filter): Top[] {
  return ordered(inv.tops
    .filter(ownedBy(owner))
    .filter((t) => {
      const system = findSystem(inv, t.sys);
      const partNames = Object.values(t.slots).map((id) => inv.parts.find((p) => p.id === id)?.name);
      return (!family || system?.fam === family) && matches(query, t.name, t.notes, system?.name, personName(inv, t.ownerId), toText(t.loanedTo), ...partNames);
    }), sort, (t) => topSum(inv, t, 'value'));
}

export function filterParts(inv: Inventory, { query, family, owner, sort }: Filter): Part[] {
  return ordered(inv.parts
    .filter(ownedBy(owner))
    .filter((p) => (!family || p.fam === family)
      && matches(query, p.name, p.slot, p.color, p.notes, personName(inv, p.ownerId), toText(p.loanedTo))), sort, (p) => toAmount(p.value));
}

export function filterGear(inv: Inventory, kind: string, { query, family, owner, sort }: Filter): Gear[] {
  return ordered(inv.gear
    .filter(ownedBy(owner))
    .filter((g) => g.kind === kind && (!family || !g.fam || g.fam === family)
      && matches(query, g.name, g.cat, g.notes, personName(inv, g.ownerId), toText(g.loanedTo))), sort, (g) => toAmount(g.value));
}

export function filterSystems(inv: Inventory, { query, family }: Filter): System[] {
  return allSystems(inv).filter(
    (s) => (!family || s.fam === family) && matches(query, s.name, ...s.slots.map((x) => x.n)),
  );
}

export const filterDecks = (inv: Inventory, { query }: Filter): Deck[] =>
  inv.decks
    .filter((d) => matches(query, d.name, ...deckSlots(d).map((id) => inv.tops.find((t) => t.id === id)?.name)))
    .sort(byName);

export const filterPeople = (inv: Inventory, { query }: Filter): Person[] =>
  inv.people.filter((p) => matches(query, p.name)).sort(byName);
