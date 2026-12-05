/**
 * eBay's search page for completed, sold listings. A plain link: nothing is fetched or stored,
 * and the name reaches eBay only when the user follows it.
 */
export function soldPricesUrl(name: string): string {
  const term = name.trim();
  const url = new URL('https://www.ebay.com/sch/i.html');
  url.search = new URLSearchParams({
    _nkw: /beyblade/i.test(term) ? term : `Beyblade ${term}`,
    LH_Sold: '1',
    LH_Complete: '1',
  }).toString();
  return url.toString();
}
