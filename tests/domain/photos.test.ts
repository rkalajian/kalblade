import { describe, expect, it } from 'vitest';
import { savePart } from '../../src/domain/mutations';
import { fitWithin, isPhotoId, photoIds, photosOf } from '../../src/domain/photos';
import { sample } from '../fixtures/inventory';

describe('photos', () => {
  it('reads only well-formed entries from a record', () => {
    const photos = [{ id: 'abc', alt: 'Front' }, { id: '../x' }, 'nope', null, { id: 'def' }];
    expect(photosOf({ photos })).toEqual([{ id: 'abc', alt: 'Front' }, { id: 'def' }]);
    expect(photosOf({ photos: 'x' })).toEqual([]);
    expect(photosOf({})).toEqual([]);
  });
  it.each(['', '../a', 'a/b', 'a.jpg', 'x'.repeat(65)])('refuses the id %o', (id) => expect(isPhotoId(id)).toBe(false));
  it('lists every photo any record refers to', () => {
    const inv = sample();
    inv.tops[0]!.photos = [{ id: 'one' }];
    inv.gear[0]!.photos = [{ id: 'two' }];
    expect([...photoIds(inv)]).toEqual(['one', 'two']);
  });
  it('shrinks the long side without enlarging', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(300, 5000, 1600)).toEqual({ width: 96, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
  it('saves photos on a record and leaves them alone when none are given', () => {
    const base = { brand: '', condition: '', paid: null, value: null, notes: '', ownerId: '' };
    const input = { ...base, id: 'p1', name: 'Dran Sword', fam: 'X', slot: 'Blade', color: '', qty: 3 };
    const first = savePart(sample(), { ...input, photos: [{ id: 'abc' }] }, () => 'n');
    if (!first.ok) throw new Error(first.error);
    expect(first.inventory.parts[0]!.photos).toEqual([{ id: 'abc' }]);
    const second = savePart(first.inventory, input, () => 'n');
    expect(second.ok && second.inventory.parts[0]!.photos).toEqual([{ id: 'abc' }]);
  });
});
