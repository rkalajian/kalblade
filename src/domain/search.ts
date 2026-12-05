import type { Gear, Inventory, Part, System, Top } from './schema';
import { allSystems, findSystem } from './systems';

export type Filter = { query: string; family: string };

function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  return !q || fields.join(' ').toLowerCase().includes(q);
}
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export function filterTops(inv: Inventory, { query, family }: Filter): Top[] {
  return inv.tops
    .filter((t) => {
      const system = findSystem(inv, t.sys);
      const partNames = Object.values(t.slots).map((id) => inv.parts.find((p) => p.id === id)?.name);
      return (!family || system?.fam === family) && matches(query, t.name, t.notes, system?.name, ...partNames);
    })
    .sort(byName);
}

export function filterParts(inv: Inventory, { query, family }: Filter): Part[] {
  return inv.parts
    .filter((p) => (!family || p.fam === family) && matches(query, p.name, p.slot, p.color, p.notes))
    .sort(byName);
}

export function filterGear(inv: Inventory, kind: string, { query, family }: Filter): Gear[] {
  return inv.gear
    .filter((g) => g.kind === kind && (!family || !g.fam || g.fam === family) && matches(query, g.name, g.cat, g.notes))
    .sort(byName);
}

export function filterSystems(inv: Inventory, { query, family }: Filter): System[] {
  return allSystems(inv).filter(
    (s) => (!family || s.fam === family) && matches(query, s.name, ...s.slots.map((x) => x.n)),
  );
}
