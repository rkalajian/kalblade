import { describe, expect, it } from 'vitest';
import { mostValuable, valueByFamily } from '../../src/domain/insights';
import { addParts } from '../../src/domain/mutations';
import { filterGear, filterParts, filterTops } from '../../src/domain/search';
import { sample } from '../fixtures/inventory';

const plain = { query: '', family: '' };
let n = 0;
const id = () => `new${++n}`;

describe('valueByFamily', () => {
  it('adds up value per generation, counting a priced Beyblade instead of its parts', () => {
    const inv = sample();
    inv.systems.push({ id: 's', name: 'Own', fam: 'Z', slots: [{ n: 'A' }] });
    inv.tops.push({ id: 't3', name: 'Zed', sys: 's', value: 7, slots: {} });
    const rows = valueByFamily(inv);
    expect(rows.find((r) => r.family === 'Z')?.value).toBe(7);
    // The priced Beyblade covers one of the three Dran Sword copies, so two are counted on their own.
    expect(rows.find((r) => r.family === 'X')!.value).toBe(50 + 2 * 10);
    expect(rows[0]!.family).toBe('X');
  });
  it('leaves out generations with nothing to show', () => {
    expect(valueByFamily({ ...sample(), parts: [], tops: [], gear: [] })).toEqual([]);
  });
  it('follows the owner filter', () => {
    const inv = sample();
    inv.people = [{ id: 'sam', name: 'Sam' }];
    inv.gear[0]!.ownerId = 'sam';
    expect(valueByFamily(inv, 'sam').map((r) => r.value)).toEqual([10]);
  });
});

describe('mostValuable', () => {
  it('lists the highest values first and skips unpriced items', () => {
    const rows = mostValuable(sample());
    expect(rows.map((r) => r.name)).toEqual(['Second', 'Dran Sword', 'First', 'Bowl']);
    expect(rows[1]).toMatchObject({ kind: 'Part', each: true, value: 10 });
  });
  it('respects the limit', () => {
    expect(mostValuable(sample(), '', 1)).toHaveLength(1);
  });
});

describe('sorting', () => {
  it('orders by value with unpriced last, in both directions', () => {
    const inv = sample();
    expect(filterParts(inv, { ...plain, sort: 'value-desc' }).map((p) => p.name)).toEqual(['Dran Sword', '3-60']);
    expect(filterParts(inv, { ...plain, sort: 'value-asc' }).map((p) => p.name)).toEqual(['Dran Sword', '3-60']);
    expect(filterTops(inv, { ...plain, sort: 'value-desc' }).map((t) => t.name)).toEqual(['Second', 'First']);
    expect(filterTops(inv, { ...plain, sort: 'value-asc' }).map((t) => t.name)).toEqual(['First', 'Second']);
  });
  it('orders by name, either way', () => {
    const inv = sample();
    expect(filterTops(inv, { ...plain, sort: 'name-desc' }).map((t) => t.name)).toEqual(['Second', 'First']);
    expect(filterGear(inv, 'stadium', { ...plain, sort: 'name' }).map((g) => g.name)).toEqual(['Bowl']);
  });
  it('searches who has an item on loan', () => {
    const inv = sample();
    inv.parts[1]!.loanedTo = 'Alex';
    expect(filterParts(inv, { ...plain, query: 'alex' }).map((p) => p.name)).toEqual(['3-60']);
  });
});

describe('addParts', () => {
  const base = { fam: 'X', slot: 'Blade', brand: 'Hasbro', condition: 'Used', ownerId: '' };
  it('adds one part per line and ignores blank lines', () => {
    const r = addParts(sample(), { ...base, names: 'Alpha\r\n\r\n  Beta  \n' }, id);
    expect(r.ok && r.inventory.parts.slice(2).map((p) => [p.name, p.qty, p.slot])).toEqual([['Alpha', 1, 'Blade'], ['Beta', 1, 'Blade']]);
  });
  it('adds a copy to a matching part, and counts repeats in the list', () => {
    const r = addParts(sample(), { ...base, names: 'dran sword\nGamma\ngamma' }, id);
    expect(r.ok && r.inventory.parts.find((p) => p.id === 'p1')!.qty).toBe(4);
    expect(r.ok && r.inventory.parts.find((p) => p.name === 'Gamma')!.qty).toBe(2);
  });
  it('refuses nothing to add, too many, or no type', () => {
    expect(addParts(sample(), { ...base, names: ' \n ' }, id).ok).toBe(false);
    expect(addParts(sample(), { ...base, names: Array(101).fill('a').join('\n') }, id).ok).toBe(false);
    expect(addParts(sample(), { ...base, slot: '', names: 'a' }, id).ok).toBe(false);
  });
});
