import type { Gear, Part, System, Top } from '../domain/schema';
import { TopForm } from './beyblades/TopForm';
import type { FormProps } from './forms/RecordForm';
import { GearForm } from './gear/GearForm';
import { PartForm } from './parts/PartForm';
import { SystemForm } from './systems/SystemForm';

/** What is being added or edited. No record means a new one. */
export type Editing =
  | { tab: 'tops'; record?: Top }
  | { tab: 'parts'; record?: Part }
  | { tab: 'stadium' | 'accessory'; record?: Gear }
  | { tab: 'systems'; record?: System };

export function Editor({ editing, ...props }: Omit<FormProps<never>, 'record'> & { editing: Editing }) {
  switch (editing.tab) {
    case 'tops':
      return <TopForm {...props} record={editing.record} />;
    case 'parts':
      return <PartForm {...props} record={editing.record} />;
    case 'systems':
      return <SystemForm {...props} record={editing.record} />;
    default:
      return <GearForm {...props} kind={editing.tab} record={editing.record} />;
  }
}
