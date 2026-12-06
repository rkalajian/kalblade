import { formatMoney, spareCount } from '../../domain/math';
import { personName } from '../../domain/people';
import type { Inventory, Part } from '../../domain/schema';
import { filterParts, type Filter } from '../../domain/search';
import { familyName } from '../../domain/systems';
import { toText } from '../../domain/text';
import { Card, EditFooter } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

type Props = { inventory: Inventory; filter: Filter; onEdit: (part: Part) => void };

export function PartList({ inventory, filter, onEdit }: Props) {
  const usage = (part: Part) => {
    const names = inventory.tops.filter((t) => Object.values(t.slots).includes(part.id)).map((t) => t.name);
    const owned = `Own ${part.qty}, ${spareCount(inventory, part)} spare`;
    return names.length ? `${owned}. In: ${names.join(', ')}` : owned;
  };
  return (
    <CardGrid total={inventory.parts.length} empty="No parts yet. Add loose parts here, or add them while building a Beyblade.">
      {filterParts(inventory, filter).map((part) => (
        <Card
          priced
          record={part}
          key={part.id}
          title={part.name}
          meta={[part.ownerId && `Owner: ${personName(inventory, part.ownerId)}`, familyName(part.fam), part.slot, part.color, part.brand, part.condition, !!part.loanedTo && `Loaned to ${toText(part.loanedTo)}`]}
          notes={part.notes}
          footer={<EditFooter label={`Value each ${formatMoney(part.value)}`} name={part.name} onEdit={() => onEdit(part)} />}
        >
          <p>{usage(part)}</p>
        </Card>
      ))}
    </CardGrid>
  );
}
