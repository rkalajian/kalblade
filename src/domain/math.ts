import { ownedBy, type Owned } from './people';
import type { Inventory, Part, Top } from './schema';

export type MoneyKey = 'paid' | 'value';

/** Files may hold money as text or leave it out; anything unusable counts as absent. */
export function toAmount(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const partIds = (top: Top): string[] => Object.values(top.slots ?? {});
const copiesIn = (tops: Top[], partId: string): number =>
  tops.reduce((n, t) => n + partIds(t).filter((id) => id === partId).length, 0);

export const usedCount = (inv: Inventory, partId: string, exceptTopId?: string): number =>
  copiesIn(inv.tops.filter((t) => t.id !== exceptTopId), partId);

export const spareCount = (inv: Inventory, part: Part, exceptTopId?: string): number =>
  part.qty - usedCount(inv, part.id, exceptTopId);

/** A whole-top figure replaces the sum of its parts, so nothing is counted twice. */
export function topSum(inv: Inventory, top: Top, key: MoneyKey): number | null {
  const own = toAmount(top[key]);
  if (own !== null) return own;
  const amounts = partIds(top)
    .map((id) => toAmount(inv.parts.find((p) => p.id === id)?.[key]))
    .filter((v) => v !== null);
  return amounts.length ? amounts.reduce((a, b) => a + b, 0) : null;
}

/** Copies of a part not already covered by a whole-top figure. */
function uncovered(inv: Inventory, part: Part, key: MoneyKey): number {
  const priced = inv.tops.filter((t) => toAmount(t[key]) !== null);
  return Math.max(0, part.qty - copiesIn(priced, part.id));
}

type Counted = (record: Owned) => boolean;
const everything: Counted = () => true;

/** `counted` narrows which records add up; coverage by priced Beyblades still looks at all of them. */
export function totalOf(inv: Inventory, key: MoneyKey, counted: Counted = everything): number {
  const parts = inv.parts.filter(counted)
    .reduce((s, p) => s + (toAmount(p[key]) ?? 0) * uncovered(inv, p, key), 0);
  const tops = inv.tops.filter(counted).reduce((s, t) => s + (toAmount(t[key]) ?? 0), 0);
  const gear = inv.gear.filter(counted).reduce((s, g) => s + (toAmount(g[key]) ?? 0) * g.qty, 0);
  return parts + tops + gear;
}

export function unpricedCount(inv: Inventory, counted: Counted = everything): number {
  const parts = inv.parts.filter(counted)
    .filter((p) => toAmount(p.value) === null)
    .reduce((n, p) => n + uncovered(inv, p, 'value'), 0);
  const gear = inv.gear.filter(counted).filter((g) => toAmount(g.value) === null).reduce((n, g) => n + g.qty, 0);
  return parts + gear;
}

export function formatMoney(v: unknown): string {
  const n = toAmount(v);
  return n === null
    ? 'not set'
    : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function summarize(inv: Inventory, owner = ''): { value: string; label: string }[] {
  const counted = ownedBy(owner);
  const gearCount = (kind: string) =>
    inv.gear.filter(counted).filter((g) => g.kind === kind).reduce((n, g) => n + g.qty, 0);
  const spares = inv.parts.filter(counted).reduce((n, p) => n + Math.max(0, spareCount(inv, p)), 0);
  return [
    { value: String(inv.tops.filter(counted).length), label: 'built Beyblades' },
    { value: String(spares), label: 'spare parts' },
    { value: String(gearCount('stadium')), label: 'stadiums' },
    { value: String(gearCount('accessory')), label: 'accessories' },
    { value: formatMoney(totalOf(inv, 'value', counted)), label: 'estimated value' },
    { value: formatMoney(totalOf(inv, 'paid', counted)), label: 'paid' },
    { value: String(unpricedCount(inv, counted)), label: 'items with no value' },
  ];
}
