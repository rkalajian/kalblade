import { summarize } from '../../domain/math';
import type { Inventory } from '../../domain/schema';

export function Summary({ inventory, owner }: { inventory: Inventory; owner?: string }) {
  return (
    <dl className="my-5 flex flex-wrap gap-x-8 gap-y-3">
      {summarize(inventory, owner).map(({ value, label }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-display text-2xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
