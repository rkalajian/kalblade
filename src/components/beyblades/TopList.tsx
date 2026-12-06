import { formatMoney, topSum } from '../../domain/math';
import { personName } from '../../domain/people';
import { NOT_APPLICABLE, type Inventory, type Top } from '../../domain/schema';
import { filterTops, type Filter } from '../../domain/search';
import { findSystem } from '../../domain/systems';
import { toText } from '../../domain/text';
import { Card, EditFooter, PartStack } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

type Props = { inventory: Inventory; filter: Filter; onEdit: (top: Top) => void };

function TopCard({ inventory, top, onEdit }: { inventory: Inventory; top: Top; onEdit: (top: Top) => void }) {
  const system = findSystem(inventory, top.sys);
  const slotNames = system ? system.slots.map((s) => s.n) : Object.keys(top.slots);
  const missing = system?.slots.filter((s) => !s.opt && !top.slots[s.n]).length ?? 0;
  const detail = (id?: string) =>
    inventory.parts.find((p) => p.id === id)?.name ?? (id === NOT_APPLICABLE ? 'built into another part' : '—');

  return (
    <Card
      priced
      record={top}
      title={top.name}
      meta={[top.ownerId && `Owner: ${personName(inventory, top.ownerId)}`, system?.name, top.brand, top.condition, !!top.loanedTo && `Loaned to ${toText(top.loanedTo)}`, !!top.spin && top.spin !== 'Unknown' && `${top.spin} spin`]}
      notes={top.notes}
      footer={<EditFooter label={`Value ${formatMoney(topSum(inventory, top, 'value'))}`} name={top.name} onEdit={() => onEdit(top)} />}
    >
      <PartStack rows={slotNames.map((slot) => ({ slot, detail: detail(top.slots[slot]) }))} />
      {missing > 0 && (
        <p className="font-semibold text-danger">{missing} required part{missing > 1 ? 's' : ''} not listed</p>
      )}
    </Card>
  );
}

export function TopList({ inventory, filter, onEdit }: Props) {
  return (
    <CardGrid
      total={inventory.tops.length}
      empty="No Beyblades yet. Choose Add Beyblade and name its parts as you go. They are added to Parts for you."
    >
      {filterTops(inventory, filter).map((top) => <TopCard key={top.id} inventory={inventory} top={top} onEdit={onEdit} />)}
    </CardGrid>
  );
}
