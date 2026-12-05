import type { Inventory, System } from '../../domain/schema';
import { filterSystems, type Filter } from '../../domain/search';
import { allSystems, familyName } from '../../domain/systems';
import { Card, EditFooter, PartStack } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

type Props = { inventory: Inventory; filter: Filter; onEdit: (system: System) => void };

export function SystemList({ inventory, filter, onEdit }: Props) {
  const own = new Set(inventory.systems.map((s) => s.id));
  return (
    <CardGrid total={allSystems(inventory).length} empty="">
      {filterSystems(inventory, filter).map((system) => (
        <Card
          key={system.id}
          title={system.name}
          meta={[familyName(system.fam)]}
          footer={own.has(system.id)
            ? <EditFooter label="Your system" name={system.name} onEdit={() => onEdit(system)} />
            : <b>Built in</b>}
        >
          <PartStack rows={system.slots.map((s) => ({ slot: s.n, detail: s.opt ? 'optional' : '' }))} />
        </Card>
      ))}
    </CardGrid>
  );
}
