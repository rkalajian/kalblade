import type { Inventory } from '../../src/domain/schema';

export function sample(): Inventory {
  return {
    parts: [
      { id: 'p1', name: 'Dran Sword', fam: 'X', slot: 'Blade', qty: 3, value: 10, paid: 4, brand: 'Hasbro' },
      { id: 'p2', name: '3-60', fam: 'X', slot: 'Ratchet', qty: 1, value: null, paid: null },
    ],
    tops: [
      { id: 't1', name: 'First', sys: 'bx', slots: { Blade: 'p1', Ratchet: 'p2', Bit: '__na' } },
      { id: 't2', name: 'Second', sys: 'bx', value: 50, slots: { Blade: 'p1' } },
    ],
    gear: [{ id: 'g1', name: 'Bowl', kind: 'stadium', qty: 2, value: 5 }],
    systems: [],
    people: [],
    decks: [],
  };
}

const only = (collection: string, record: object) => ({
  parts: [], tops: [], gear: [], systems: [], [collection]: [record],
});
export const withPart = (o: object) => only('parts', { id: 'p', name: 'P', fam: 'X', slot: 'Blade', qty: 1, ...o });
export const withTop = (o: object) => only('tops', { id: 't', name: 'T', sys: 'bx', slots: {}, ...o });
