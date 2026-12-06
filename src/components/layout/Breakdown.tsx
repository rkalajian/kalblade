import { mostValuable, valueByFamily } from '../../domain/insights';
import { formatMoney } from '../../domain/math';
import type { Inventory } from '../../domain/schema';

/** Where the estimated value sits, for people with more than a handful of items. */
export function Breakdown({ inventory, owner }: { inventory: Inventory; owner?: string }) {
  const byFamily = valueByFamily(inventory, owner);
  const top = mostValuable(inventory, owner);
  if (!byFamily.length) return null;
  return (
    <details className="mb-4 rounded-lg border border-line bg-panel px-4 py-2">
      <summary className="min-h-6 cursor-pointer font-semibold">Value breakdown</summary>
      <div className="grid gap-6 py-3 sm:grid-cols-2">
        <section aria-labelledby="by-generation">
          <h2 id="by-generation" className="mb-1 text-lg font-bold">By generation</h2>
          <ul>
            {byFamily.map((row) => (
              <li key={row.family} className="flex justify-between gap-3">
                <span>{row.name}</span>
                <span className="tabular-nums">{formatMoney(row.value)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="most-valuable">
          <h2 id="most-valuable" className="mb-1 text-lg font-bold">Most valuable</h2>
          <ol>
            {top.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span>{item.name} <span className="text-sm text-muted">({item.kind})</span></span>
                <span className="tabular-nums">{formatMoney(item.value)}{item.each && ' each'}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </details>
  );
}
