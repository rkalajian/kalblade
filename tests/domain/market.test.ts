import { describe, expect, it } from 'vitest';
import { soldPricesUrl } from '../../src/domain/market';

const query = (name: string) => new URL(soldPricesUrl(name)).searchParams;

describe('soldPricesUrl', () => {
  it('searches eBay for completed, sold listings', () => {
    const url = new URL(soldPricesUrl('Dran Sword'));
    expect(url.origin + url.pathname).toBe('https://www.ebay.com/sch/i.html');
    expect(Object.fromEntries(url.searchParams)).toEqual({ _nkw: 'Beyblade Dran Sword', LH_Sold: '1', LH_Complete: '1' });
  });

  it('does not repeat the word Beyblade', () => {
    expect(query('  beyblade X Dran Sword ').get('_nkw')).toBe('beyblade X Dran Sword');
  });

  it('keeps a name from adding its own parameters', () => {
    const params = query('A&LH_Sold=0#x');
    expect(params.get('_nkw')).toBe('Beyblade A&LH_Sold=0#x');
    expect(params.getAll('LH_Sold')).toEqual(['1']);
  });
});
