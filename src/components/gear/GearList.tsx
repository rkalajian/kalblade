import { formatMoney } from '../../domain/math';
import type { Gear, Inventory } from '../../domain/schema';
import { personName } from '../../domain/people';
import { filterGear, type Filter } from '../../domain/search';
import { familyName } from '../../domain/systems';
import { toText } from '../../domain/text';
import { Card, EditFooter } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

export type GearKind = 'stadium' | 'accessory';
type Props = { kind: GearKind; inventory: Inventory; filter: Filter; onEdit: (gear: Gear) => void };

const EMPTY: Record<GearKind, string> = {
  stadium: 'No stadiums yet.',
  accessory: 'No launchers, grips or other accessories yet.',
};

export function GearList({ kind, inventory, filter, onEdit }: Props) {
  return (
    <CardGrid total={inventory.gear.filter((g) => g.kind === kind).length} empty={EMPTY[kind]}>
      {filterGear(inventory, kind, filter).map((gear) => (
        <Card
          priced
          record={gear}
          key={gear.id}
          title={gear.name}
          meta={[gear.ownerId && `Owner: ${personName(inventory, gear.ownerId)}`, gear.cat, familyName(gear.fam), gear.brand, gear.condition, !!gear.loanedTo && `Loaned to ${toText(gear.loanedTo)}`]}
          notes={gear.notes}
          footer={<EditFooter label={`Value each ${formatMoney(gear.value)}`} name={gear.name} onEdit={() => onEdit(gear)} />}
        >
          <p>Own {gear.qty}</p>
        </Card>
      ))}
    </CardGrid>
  );
}
