import { describe, expect, it } from 'vitest';
import { applyChanges, diffInventory, isEmpty, mergeChanges, parseChanges } from '../../src/domain/changes';
import type { Inventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

const edit = (fn: (inv: Inventory) => void): [Inventory, Inventory] => {
  const before = sample();
  const after = structuredClone(before);
  fn(after);
  return [before, after];
};

describe('diffInventory', () => {
  it('is empty when nothing changed', () => {
    const inv = sample();
    expect(isEmpty(diffInventory(inv, structuredClone(inv)))).toBe(true);
  });
  it('lists only the record that changed', () => {
    const [before, after] = edit((inv) => { inv.parts[1]!.value = 3; });
    expect(diffInventory(before, after)).toEqual({ parts: { put: [after.parts[1]], remove: [] } });
  });
  it('lists added and removed records', () => {
    const [before, after] = edit((inv) => {
      inv.gear = [{ id: 'g9', name: 'New', kind: 'stadium', qty: 1 }];
    });
    expect(diffInventory(before, after)).toEqual({ gear: { put: after.gear, remove: ['g1'] } });
  });
  it('applying the diff gives the new inventory', () => {
    const [before, after] = edit((inv) => {
      inv.parts[0]!.qty = 5;
      inv.tops.pop();
      inv.people.push({ id: 'sam', name: 'Sam' });
    });
    expect(applyChanges(before, diffInventory(before, after))).toEqual(after);
  });
  it('keeps unknown fields on changed records', () => {
    const [before, after] = edit((inv) => { inv.parts[0]!.extra = { a: 1 }; });
    expect(applyChanges(before, diffInventory(before, after)).parts[0]!.extra).toEqual({ a: 1 });
  });
});

describe('parseChanges', () => {
  it('accepts changes and fills in missing lists', () => {
    expect(parseChanges({ parts: { put: [{ id: 'a' }] } })).toEqual({ parts: { put: [{ id: 'a' }], remove: [] } });
    expect(parseChanges({})).toEqual({});
  });
  it.each([
    ['not an object', 'x'],
    ['an unknown collection', { widgets: { put: [] } }],
    ['a bad id', { parts: { put: [{ id: '../x' }] } }],
    ['a record without an id', { parts: { put: [{ name: 'x' }] } }],
    ['a bad removal', { parts: { remove: [5] } }],
    ['lists that are not lists', { parts: { put: {} } }],
    ['too many records', { parts: { remove: Array.from({ length: 5001 }, (_, i) => 'a' + i) } }],
  ])('refuses %s', (_, input) => expect(parseChanges(input)).toBeNull());
});

describe('mergeChanges', () => {
  const base = sample();
  const changesTo = (fn: (inv: Inventory) => void) => {
    const after = structuredClone(base);
    fn(after);
    return diffInventory(base, after);
  };

  it('keeps someone else’s edit to a different record', () => {
    const latest = structuredClone(base);
    latest.gear[0]!.name = 'Theirs';
    const merged = mergeChanges(base, latest, changesTo((inv) => { inv.parts[1]!.value = 3; }))!;
    expect(merged.gear[0]!.name).toBe('Theirs');
    expect(merged.parts[1]!.value).toBe(3);
  });
  it('refuses when the same record was edited', () => {
    const latest = structuredClone(base);
    latest.parts[1]!.notes = 'theirs';
    expect(mergeChanges(base, latest, changesTo((inv) => { inv.parts[1]!.value = 3; }))).toBeNull();
  });
  it('refuses to edit a record someone deleted, or to add one with the same id', () => {
    const latest = structuredClone(base);
    latest.gear = [];
    expect(mergeChanges(base, latest, changesTo((inv) => { inv.gear[0]!.qty = 9; }))).toBeNull();
    const taken = structuredClone(base);
    taken.parts.push({ id: 'n', name: 'Theirs', fam: 'X', slot: 'Bit', qty: 1 });
    const mine = changesTo((inv) => { inv.parts.push({ id: 'n', name: 'Mine', fam: 'X', slot: 'Bit', qty: 1 }); });
    expect(mergeChanges(base, taken, mine)).toBeNull();
  });
  it('refuses to delete a part someone just used', () => {
    const spare = structuredClone(base);
    spare.parts.push({ id: 'p3', name: 'Spare', fam: 'X', slot: 'Bit', qty: 1 });
    const mine = diffInventory(spare, { ...spare, parts: spare.parts.filter((p) => p.id !== 'p3') });
    const theirs = structuredClone(spare);
    theirs.tops.push({ id: 't3', name: 'Theirs', sys: 'bx', slots: { Bit: 'p3' } });
    expect(mergeChanges(spare, theirs, mine)).toBeNull();
  });
  it('refuses to use more copies of a part than exist', () => {
    // Dran Sword has three copies and two are in use. Each side adds a Beyblade that takes the last one.
    const addTop = (inv: Inventory, id: string) => inv.tops.push({ id, name: id, sys: 'bx', slots: { Blade: 'p1' } });
    const mine = changesTo((inv) => { addTop(inv, 't4'); });
    const latest = structuredClone(base);
    addTop(latest, 't3');
    expect(mergeChanges(base, latest, mine)).toBeNull();
    expect(mergeChanges(base, base, mine)).not.toBeNull();
  });
  it('refuses to delete a person someone just gave an item to', () => {
    const withSam = structuredClone(base);
    withSam.people = [{ id: 'sam', name: 'Sam' }];
    const mine = diffInventory(withSam, { ...withSam, people: [] });
    const theirs = structuredClone(withSam);
    theirs.gear[0]!.ownerId = 'sam';
    expect(mergeChanges(withSam, theirs, mine)).toBeNull();
  });
});
