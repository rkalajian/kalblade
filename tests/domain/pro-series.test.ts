import { describe, expect, it } from 'vitest';
import { emptyInventory } from '../../src/domain/schema';
import { familyName, findSystem, slotsInFamily } from '../../src/domain/systems';

describe('Burst Pro Series', () => {
  const inv = emptyInventory();

  it('is built from five positions, the second half of each two-part piece being optional', () => {
    expect(findSystem(inv, 'bpro')).toMatchObject({ name: 'Burst: Pro Series', fam: 'BurstPro' });
    expect(findSystem(inv, 'bpro')!.slots).toEqual([
      { n: 'Energy Layer', opt: false },
      { n: 'Layer Ring', opt: true },
      { n: 'Forge Disc', opt: false },
      { n: 'Disc Frame', opt: true },
      { n: 'Performance Tip', opt: false },
    ]);
  });

  it('keeps its parts apart from other Burst systems', () => {
    expect(familyName('BurstPro')).toBe('Burst Pro Series');
    expect(slotsInFamily(inv, 'BurstPro')).toHaveLength(5);
    expect(slotsInFamily(inv, 'Burst')).not.toContain('Performance Tip');
  });
});
