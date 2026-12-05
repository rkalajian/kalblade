import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseInventory } from '../../src/domain/schema';
import { BUILTIN_SYSTEMS } from '../../src/domain/systems';
import { totalOf } from '../../src/domain/math';
import { sample, withPart, withTop } from '../fixtures/inventory';

describe('parseInventory', () => {
  it('accepts a normal file', () => expect(parseInventory(sample())).toEqual(sample()));
  it('rejects a missing collection', () => expect(parseInventory({ parts: [], tops: [], gear: [] })).toBeNull());
  it.each([{ qty: 0 }, { qty: 1.5 }, { id: 'a b' }, { name: 3 }, { fam: '' }, { slot: undefined }])(
    'rejects part %o', (o) => expect(parseInventory(withPart(o))).toBeNull());
  it('keeps odd optional values and unknown fields', () => {
    const odd = parseInventory(withPart({ value: '5', notes: null, extra: 1, qty: 2 }))!;
    expect(odd.parts[0]).toMatchObject({ extra: 1, notes: null });
    expect(totalOf(odd, 'value')).toBe(10);
  });
  it('accepts any whole quantity the old app did', () => expect(parseInventory(withPart({ qty: 1e16 }))).not.toBeNull());
  it('accepts array slots, as before', () => expect(parseInventory(withTop({ slots: [] }))).not.toBeNull());
  it('keeps the last of duplicate ids', () => {
    const file = sample();
    file.gear.push({ ...file.gear[0]!, name: 'Newer' });
    expect(parseInventory(file)!.gear.map((g) => g.name)).toEqual(['Newer']);
  });
});

describe('policy compatibility', () => {
  it('keeps Zod from compiling validators with eval', () => expect(z.config().jitless).toBe(true));
});

describe('built-in systems', () => {
  it('keeps ids', () => expect(BUILTIN_SYSTEMS.map((s) => s.id)).toEqual(
    ['pl', 'pleg', 'hms', 'mf', 'm4d', 'mzg', 'bs', 'bcz', 'bgt', 'bsk', 'bdb', 'bqd', 'bpro', 'bprogt', 'bx', 'cx', 'cxx']));
});
