import type { Deck, Gear, Part, Person, System, Top } from '../domain/schema';
import { TopForm } from './beyblades/TopForm';
import { DeckForm } from './decks/DeckForm';
import type { FormProps } from './forms/RecordForm';
import { GearForm } from './gear/GearForm';
import { BulkPartsForm } from './parts/BulkPartsForm';
import { PartForm } from './parts/PartForm';
import { PersonForm } from './people/PersonForm';
import { SystemForm } from './systems/SystemForm';

/** What is being added or edited. No record means a new one. */
export type Editing =
  | { tab: 'tops'; record?: Top }
  | { tab: 'decks'; record?: Deck }
  | { tab: 'parts'; record?: Part; bulk?: boolean }
  | { tab: 'stadium' | 'accessory'; record?: Gear }
  | { tab: 'systems'; record?: System }
  | { tab: 'people'; record?: Person };

export function Editor({ editing, ...props }: Omit<FormProps<never>, 'record'> & { editing: Editing }) {
  switch (editing.tab) {
    case 'tops':
      return <TopForm {...props} record={editing.record} />;
    case 'decks':
      return <DeckForm {...props} record={editing.record} />;
    case 'parts':
      return editing.bulk ? <BulkPartsForm {...props} /> : <PartForm {...props} record={editing.record} />;
    case 'systems':
      return <SystemForm {...props} record={editing.record} />;
    case 'people':
      return <PersonForm {...props} record={editing.record} />;
    default:
      return <GearForm {...props} kind={editing.tab} record={editing.record} />;
  }
}
