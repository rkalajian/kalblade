import { describe, expect, it } from 'vitest';
import { mergeBackup, parseBackup, toBackup } from '../../src/domain/backup';
import { emptyInventory } from '../../src/domain/schema';
import { sample } from '../fixtures/inventory';

describe('backup', () => {
  it('round-trips', () => expect(parseBackup(toBackup(sample()))).toEqual(sample()));
  it.each(['nope', '{}', 'null'])('rejects %s', (text) => expect(parseBackup(text)).toBeNull());
  it('merges by id and keeps other records', () => {
    const incoming = { ...emptyInventory(), gear: [{ id: 'g1', name: 'Renamed', qty: 1 }, { id: 'g2', name: 'New', qty: 1 }] };
    const { inventory, count } = mergeBackup(sample(), incoming);
    expect(count).toBe(2);
    expect(inventory.gear.map((g) => g.name)).toEqual(['Renamed', 'New']);
    expect(inventory.parts).toHaveLength(2);
  });
});
