import type { Inventory, Part, Top } from './schema';

/*
 * Whoever owns a Beyblade owns the parts in it. A part record has one owner, so copies held by
 * someone else's Beyblade are moved to a record of their own, which then shows separately.
 */

const copies = (top: Top, partId: string) => Object.values(top.slots ?? {}).filter((id) => id === partId).length;

/** Records alike in everything but owner and quantity can be counted together. */
const alike = (a: Part, b: Part) =>
  a.name.toLowerCase() === b.name.toLowerCase()
  && (['fam', 'slot', 'color', 'brand', 'condition', 'paid', 'value', 'notes', 'photos'] as const)
    .every((key) => JSON.stringify(a[key] || null) === JSON.stringify(b[key] || null));

function freshId(parts: Part[], wanted: string): string {
  let id = wanted;
  for (let n = 2; parts.some((p) => p.id === id); n++) id = `${wanted}-${n}`;
  return id;
}

/** Returns the same inventory when every owned Beyblade already holds its owner's parts. */
export function settleOwners(inv: Inventory): Inventory {
  let { parts, tops } = inv;
  for (let index = 0; index < tops.length; index++) {
    const owner = tops[index]!.ownerId;
    if (!owner) continue;
    for (const partId of new Set(Object.values(tops[index]!.slots ?? {}))) {
      const top = tops[index]!;
      const part = parts.find((p) => p.id === partId);
      if (!part || part.ownerId === owner) continue;
      const here = copies(top, partId);
      const all = part.qty <= here;
      // More Beyblades claim this part than there are copies; leave a damaged record alone.
      if (all && tops.some((t) => t !== top && copies(t, partId))) continue;
      const target = parts.find((p) => p !== part && p.ownerId === owner && alike(p, part));
      if (all && !target) {
        parts = parts.map((p) => (p === part ? { ...p, ownerId: owner } : p));
        continue;
      }
      const moved = all ? part.qty : here;
      const id = target?.id ?? freshId(parts, `${partId}-${owner}`);
      parts = parts.flatMap((p) => {
        if (p === part) return all ? [] : [{ ...p, qty: p.qty - moved }];
        return [p === target ? { ...p, qty: p.qty + moved } : p];
      });
      if (!target) parts = [...parts, { ...part, id, ownerId: owner, qty: moved }];
      const slots = Object.fromEntries(Object.entries(top.slots).map(([slot, held]) => [slot, held === partId ? id : held]));
      tops = tops.map((t) => (t === top ? { ...t, slots } : t));
    }
  }
  return parts === inv.parts && tops === inv.tops ? inv : { ...inv, parts, tops };
}
