import { NEW_PART } from '../../domain/mutations';
import { Options } from '../forms/Options';
import { Field } from '../ui/Field';
import type { Pick } from './slotChoices';

type Props = { slot: string; options: [string, string][]; pick: Pick; onChange: (pick: Pick) => void };

/** One position in a build: choose a spare part, or name a new one. */
export function SlotField({ slot, options, pick, onChange }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <Field label={slot}>
        <select value={pick.choice} onChange={(e) => onChange({ ...pick, choice: e.target.value })}>
          <Options options={options} />
        </select>
      </Field>
      {pick.choice === NEW_PART && (
        <input
          autoFocus
          placeholder={`Name of new ${slot}`}
          aria-label={`Name of new ${slot}`}
          value={pick.newName}
          onChange={(e) => onChange({ ...pick, newName: e.target.value })}
        />
      )}
    </div>
  );
}
