import { describe, expect, it } from 'vitest';
import { mergeBackup } from '../../src/domain/backup';
import { spareCount, totalOf } from '../../src/domain/math';
import { savePart, saveTop, type Result, type TopInput } from '../../src/domain/mutations';
import { settleOwners } from '../../src/domain/ownership';
import { ownedBy } from '../../src/domain/people';
import { emptyInventory, type Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

const household = (): Inventory => ({ ...sample(), people: [{ id: 'sam', name: 'Sam' }, { id: 'alex', name: 'Alex' }] });
const holdings = (inv: Inventory, name: string) =>
  inv.parts.filter((p) => p.name === name).map((p) => [p.ownerId ?? '', p.qty, spareCount(inv, p)]);
const must = (r: Result) => {
  if (!r.ok) throw new Error(r.error);
  return r.inventory;
};

describe('settleOwners', () => {
  it('gives a Beyblade’s parts to its owner and lists the rest separately', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    const after = settleOwners(inv);
    // 3 Dran Sword: one in Sam's First, one in the unowned Second, one spare.
    expect(holdings(after, 'Dran Sword')).toEqual([['', 2, 1], ['sam', 1, 0]]);
    expect(holdings(after, '3-60')).toEqual([['sam', 1, 0]]);
    expect(after.tops[0]!.slots.Blade).not.toBe('p1');
    expect(after.tops[1]!.slots.Blade).toBe('p1');
    expect(inv.parts).toHaveLength(2);
  });
  it('separates two owners of the same part', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    inv.tops[1]!.ownerId = 'alex';
    inv.parts[0]!.qty = 2;
    expect(holdings(settleOwners(inv), 'Dran Sword').sort()).toEqual([['alex', 1, 0], ['sam', 1, 0]]);
  });
  it('joins copies to a matching record the owner already has', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    inv.parts.push({ ...inv.parts[0]!, id: 'mine', ownerId: 'sam', qty: 1 });
    expect(holdings(settleOwners(inv), 'Dran Sword')).toEqual([['', 2, 1], ['sam', 2, 1]]);
  });
  it('changes nothing the second time, and nothing without owners', () => {
    expect(settleOwners(sample())).toEqual(sample());
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    const once = settleOwners(inv);
    expect(settleOwners(once)).toEqual(once);
  });
  it('keeps the totals and moves value with the parts', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    const after = settleOwners(inv);
    expect(totalOf(after, 'value')).toBe(totalOf(inv, 'value'));
    expect(totalOf(after, 'value', ownedBy('sam'))).toBe(10);
  });
});

describe('when saving', () => {
  const base = { brand: 'Hasbro', condition: 'Used', paid: null, value: null, notes: '', ownerId: 'sam' };
  it('settles parts as a Beyblade is given an owner', () => {
    const input: TopInput = { ...base, id: 't1', name: 'First', sys: 'bx', spin: 'Right',
      picks: [{ slot: 'Blade', choice: 'p1', newName: '' }, { slot: 'Ratchet', choice: 'p2', newName: '' }, { slot: 'Bit', choice: '__na', newName: '' }] };
    const after = must(saveTop(household(), input, () => 'n'));
    expect(holdings(after, '3-60')).toEqual([['sam', 1, 0]]);
  });
  it('refuses to reassign a part held entirely by someone else’s Beyblade', () => {
    const inv = household();
    inv.tops[0]!.ownerId = 'sam';
    const settled = settleOwners(inv);
    const part = settled.parts.find((p) => p.id === 'p2')!;
    const result = savePart(settled, { ...base, ownerId: 'alex', id: 'p2', name: part.name, fam: 'X', slot: 'Ratchet', color: '', qty: 1 }, () => 'n');
    expect(result).toEqual({ ok: false, error: 'Every copy is in a Beyblade with another owner. Change that Beyblade’s owner instead.' });
  });
  it('settles a restored backup', () => {
    const backup = household();
    backup.tops[0]!.ownerId = 'sam';
    expect(holdings(mergeBackup(emptyInventory(), backup).inventory, '3-60')).toEqual([['sam', 1, 0]]);
  });
});
