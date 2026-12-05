import { ownedCount } from '../../domain/people';
import type { Inventory, Person } from '../../domain/schema';
import { filterPeople, type Filter } from '../../domain/search';
import { Card, EditFooter } from '../ui/Card';
import { CardGrid } from '../ui/CardGrid';

type Props = { inventory: Inventory; filter: Filter; onEdit: (person: Person) => void };

export function PeopleList({ inventory, filter, onEdit }: Props) {
  return (
    <CardGrid
      total={inventory.people.length}
      empty="No people yet. Add the people in your household to say who owns what."
    >
      {filterPeople(inventory, filter).map((person) => {
        const count = ownedCount(inventory, person.id);
        const label = `Owns ${count} record${count === 1 ? '' : 's'}`;
        return (
          <Card
            key={person.id}
            title={person.name}
            meta={[]}
            footer={<EditFooter label={label} name={person.name} onEdit={() => onEdit(person)} />}
          />
        );
      })}
    </CardGrid>
  );
}
