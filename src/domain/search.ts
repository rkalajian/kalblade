import { ownedBy, personName } from './people';
import type { Gear, Inventory, Part, Person, System, Top } from './schema';
import { allSystems, findSystem } from './systems';

/** `owner` is a person id, NO_OWNER, or empty for everyone. */
export type Filter = { query: string; family: string; owner?: string };

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.join(' ').toLowerCase().includes(q);
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export function filterTops(inv: Inventory, { query, family, owner }: Filter): Top[] {
  return inv.tops
    .filter(ownedBy(owner))
    .filter((t) => {
      const system = findSystem(inv, t.sys);
      const partNames = Object.values(t.slots).map((id) => inv.parts.find((p) => p.id === id)?.name);
      return (!family || system?.fam === family) && matches(query, t.name, t.notes, system?.name, personName(inv, t.ownerId), ...partNames);
    })
    .sort(byName);
}

export function filterParts(inv: Inventory, { query, family, owner }: Filter): Part[] {
  return inv.parts
    .filter(ownedBy(owner))
    .filter((p) => (!family || p.fam === family)
      && matches(query, p.name, p.slot, p.color, p.notes, personName(inv, p.ownerId)))
    .sort(byName);
}

export function filterGear(inv: Inventory, kind: string, { query, family, owner }: Filter): Gear[] {
  return inv.gear
    .filter(ownedBy(owner))
    .filter((g) => g.kind === kind && (!family || !g.fam || g.fam === family)
      && matches(query, g.name, g.cat, g.notes, personName(inv, g.ownerId)))
    .sort(byName);
}

export function filterSystems(inv: Inventory, { query, family }: Filter): System[] {
  return allSystems(inv).filter(
    (s) => (!family || s.fam === family) && matches(query, s.name, ...s.slots.map((x) => x.n)),
  );
}

export const filterPeople = (inv: Inventory, { query }: Filter): Person[] =>
  inv.people.filter((p) => matches(query, p.name)).sort(byName);
