import { describe, expect, it } from 'vitest';
import { formatMoney, spareCount, summarize, topSum, totalOf, unpricedCount, usedCount } from '../../src/domain/math';
import { sample } from '../fixtures/inventory';

const inv = sample();
const [p1] = inv.parts;
const [t1, t2] = inv.tops;

describe('inventory math', () => {
  it('derives used and spare counts', () => {
    expect(usedCount(inv, 'p1')).toBe(2);
    expect(spareCount(inv, p1!)).toBe(1);
    expect(spareCount(inv, p1!, 't1')).toBe(2);
  });
  it('lets a whole-top figure replace its parts', () => {
    expect(topSum(inv, t1!, 'value')).toBe(10);
    expect(topSum(inv, t2!, 'value')).toBe(50);
  });
  it('totals without double counting', () => {
    expect(totalOf(inv, 'value')).toBe(80);
    expect(totalOf(inv, 'paid')).toBe(12);
    expect(unpricedCount(inv)).toBe(1);
  });
  it('formats money', () => {
    expect(formatMoney(null)).toBe('not set');
    expect(formatMoney(1234.5)).toBe('$1,234.50');
  });
  it('summarizes in the original order', () => {
    expect(summarize(inv)).toEqual([
      { value: '2', label: 'built Beyblades' }, { value: '1', label: 'spare parts' },
      { value: '2', label: 'stadiums' }, { value: '0', label: 'accessories' },
      { value: '$80.00', label: 'estimated value' }, { value: '$12.00', label: 'paid' },
      { value: '1', label: 'items with no value' },
    ]);
  });
});
