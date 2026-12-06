import { toAmount, topSum, totalOf } from './math';
import { ownedBy } from './people';
import type { Gear, Inventory, Part, Top } from './schema';
import { familyName, findSystem } from './systems';
import { toText } from './text';

type Item = Top | Part | Gear;

const familyOf = (inv: Inventory) => (record: Item): string =>
  'slots' in record && 'sys' in record ? findSystem(inv, toText(record.sys))?.fam ?? '' : toText(record.fam);

/** Estimated value per generation, largest first. Zero totals are left out. */
export function valueByFamily(inv: Inventory, owner = ''): { family: string; name: string; value: number }[] {
  const inOwner = ownedBy(owner);
  const family = familyOf(inv);
  const all = [...inv.tops, ...inv.parts, ...inv.gear].filter(inOwner).map(family);
  return [...new Set(all)]
    .map((fam) => ({
      family: fam,
      name: familyName(fam),
      value: totalOf(inv, 'value', (r) => inOwner(r) && family(r as Item) === fam),
    }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

export type Valuable = { id: string; name: string; kind: 'Beyblade' | 'Part' | 'Stadium' | 'Accessory'; value: number; each: boolean };

/** The most valuable single items. Parts and gear are valued per copy. */
export function mostValuable(inv: Inventory, owner = '', limit = 5): Valuable[] {
  const inOwner = ownedBy(owner);
  const rows: Valuable[] = [
    ...inv.tops.filter(inOwner).map((t) => ({ id: t.id, name: t.name, kind: 'Beyblade' as const, value: topSum(inv, t, 'value'), each: false })),
    ...inv.parts.filter(inOwner).map((p) => ({ id: p.id, name: p.name, kind: 'Part' as const, value: toAmount(p.value), each: true })),
    ...inv.gear.filter(inOwner).map((g) => ({
      id: g.id, name: g.name, kind: g.kind === 'stadium' ? 'Stadium' as const : 'Accessory' as const, value: toAmount(g.value), each: true,
    })),
  ].filter((r): r is Valuable => r.value !== null && r.value > 0);
  return rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, limit);
}
