import { describe, expect, it } from 'vitest';
import {
  deletePart, deleteSystem, saveGear, savePart, saveSystem, saveTop,
  type PartInput, type Result, type TopInput,
} from '../../src/domain/mutations';
import { sample } from '../fixtures/inventory';

let n = 0;
const id = () => `new${++n}`;
const details = { brand: 'Hasbro', condition: 'Used', paid: null, value: null, notes: '', ownerId: '' };
const p1Input: PartInput = { ...details, id: 'p1', name: 'Dran Sword', fam: 'X', slot: 'Blade', color: '', qty: 3 };
const newTop = (slot: string, choice: string, newName = ''): TopInput => ({
  ...details, name: 'Fresh', sys: 'bx', spin: 'Right', picks: [{ slot, choice, newName }],
});
const must = (r: Result) => {
  if (!r.ok) throw new Error(r.error);
  return r.inventory;
};
const fail = (error: string) => ({ ok: false, error });

describe('parts', () => {
  it('will not drop quantity below copies in use', () =>
    expect(savePart(sample(), { ...p1Input, qty: 1 }, id)).toEqual(
      fail('2 of these are in Beyblades. Take them out before lowering the quantity.')));
  it('requires a name and a quantity', () => {
    expect(savePart(sample(), { ...p1Input, name: '  ' }, id)).toEqual(fail('Enter a name.'));
    expect(savePart(sample(), { ...p1Input, qty: NaN }, id)).toEqual(fail('Quantity must be at least 1.'));
  });
  it('locks generation and type while in use', () =>
    expect(must(savePart(sample(), { ...p1Input, fam: 'Burst', slot: 'Driver' }, id)).parts[0])
      .toMatchObject({ fam: 'X', slot: 'Blade' }));
  it('keeps unknown fields and does not touch the argument', () => {
    const inv = sample();
    inv.parts[0]!.extra = 1;
    const before = structuredClone(inv);
    expect(must(savePart(inv, { ...p1Input, name: ' Renamed ' }, id)).parts[0])
      .toMatchObject({ extra: 1, name: 'Renamed' });
    expect(inv).toEqual(before);
  });
  it('will not delete a part in use', () =>
    expect(deletePart(sample(), 'p1')).toEqual(fail('This part is in a Beyblade. Remove it from that Beyblade first.')));
});

describe('beyblades', () => {
  it('adds a typed part, then raises its quantity when none is spare', () => {
    const first = must(saveTop(sample(), newTop('Blade', '__new', 'Wizard Rod'), id));
    expect(first.parts.at(-1)).toMatchObject({ name: 'Wizard Rod', qty: 1, slot: 'Blade', fam: 'X' });
    const second = must(saveTop(first, newTop('Blade', '__new', 'wizard rod'), id));
    expect(second.parts.filter((p) => p.name === 'Wizard Rod')).toMatchObject([{ qty: 2 }]);
  });
  it('uses a matching spare instead of adding one', () => {
    const next = must(saveTop(sample(), newTop('Blade', '__new', 'Dran Sword'), id));
    expect(next.parts[0]).toMatchObject({ qty: 3 });
    expect(next.tops.at(-1)!.slots).toEqual({ Blade: 'p1' });
  });
  it('requires a name for a typed part', () =>
    expect(saveTop(sample(), newTop('Blade', '__new'), id)).toEqual(
      fail('Enter a name for the new Blade, or choose another option.')));
  it('refuses a part that is no longer spare', () =>
    expect(saveTop(sample(), newTop('Ratchet', 'p2'), id)).toEqual(fail('A chosen part is no longer spare. Pick another.')));
  it('keeps unknown fields on edit', () => {
    const inv = sample();
    inv.tops[0]!.extra = 'x';
    const next = must(saveTop(inv, { ...newTop('Ratchet', 'p2'), id: 't1' }, id));
    expect(next.tops[0]).toMatchObject({ id: 't1', extra: 'x', slots: { Ratchet: 'p2' } });
  });
});

describe('beyblades with missing references', () => {
  it('keeps system and parts when the system no longer exists', () => {
    const inv = sample();
    inv.tops[0]!.sys = 'gone';
    const next = must(saveTop(inv, { ...newTop('Blade', ''), id: 't1', sys: 'gone', picks: [] }, id));
    expect(next.tops[0]).toMatchObject({ name: 'Fresh', sys: 'gone', slots: inv.tops[0]!.slots });
  });
  it('will not create a Beyblade on a missing system', () =>
    expect(saveTop(sample(), { ...newTop('Blade', ''), sys: 'gone' }, id)).toEqual(fail('Choose a system.')));
  it('keeps a missing part and a slot the system does not define', () => {
    const inv = sample();
    inv.tops[0]!.slots = { Blade: 'nope', Extra: 'p2' };
    const next = must(saveTop(inv, { ...newTop('Blade', 'nope'), id: 't1' }, id));
    expect(next.tops[0]!.slots).toEqual({ Blade: 'nope', Extra: 'p2' });
  });
});

describe('gear and systems', () => {
  it('adds gear', () =>
    expect(must(saveGear(sample(), { ...details, kind: 'accessory', name: 'Grip', cat: 'Grip', fam: '', qty: 1.9 }, id)).gear.at(-1))
      .toMatchObject({ kind: 'accessory', qty: 1 }));
  it('parses part types', () =>
    expect(must(saveSystem(sample(), { name: 'S', fam: 'X', slotsText: 'A\nB?\n\n' }, id)).systems[0]!.slots)
      .toEqual([{ n: 'A', opt: false }, { n: 'B', opt: true }]));
  it('validates systems', () => {
    expect(saveSystem(sample(), { name: 'S', fam: 'X', slotsText: 'A\nA' }, id)).toEqual(fail('Each part type needs a different name.'));
    expect(saveSystem(sample(), { name: 'S', fam: '', slotsText: 'A' }, id)).toEqual(fail('Enter a name, a generation and at least one part type.'));
  });
  it('protects a system in use', () => {
    const inv = sample();
    inv.systems.push({ id: 's', name: 'Mine', fam: 'X', slots: [{ n: 'A' }] });
    inv.tops[0]!.sys = 's';
    expect(deleteSystem(inv, 's')).toEqual(fail('Beyblades use this system. Change or delete them first.'));
    expect(must(saveSystem(inv, { id: 's', name: 'Other', fam: 'X', slotsText: 'B' }, id))).toEqual(inv);
  });
});
