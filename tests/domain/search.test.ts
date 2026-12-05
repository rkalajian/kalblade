import { describe, expect, it } from 'vitest';
import { filterGear, filterParts, filterSystems, filterTops } from '../../src/domain/search';
import { sample } from '../fixtures/inventory';

const all = { query: '', family: '' };
const names = (records: { name: string }[]) => records.map((r) => r.name);

describe('filtering', () => {
  it('finds a Beyblade by one of its parts', () =>
    expect(names(filterTops(sample(), { query: ' 3-60 ', family: '' }))).toEqual(['First']));
  it('filters Beyblades by generation', () =>
    expect(filterTops(sample(), { query: '', family: 'Burst' })).toEqual([]));
  it('sorts records by name', () => expect(names(filterParts(sample(), all))).toEqual(['3-60', 'Dran Sword']));
  it('shows gear without a generation under any generation', () => {
    expect(filterGear(sample(), 'stadium', { query: '', family: 'Burst' })).toHaveLength(1);
    expect(filterGear(sample(), 'accessory', all)).toEqual([]);
  });
  it('keeps systems in their defined order and matches part types', () => {
    expect(filterSystems(sample(), all)[0]!.id).toBe('pl');
    expect(filterSystems(sample(), { query: 'lock chip', family: '' }).map((s) => s.id)).toEqual(['cx', 'cxx']);
  });
});
