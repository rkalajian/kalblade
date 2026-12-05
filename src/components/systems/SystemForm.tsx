import { useId, useState } from 'react';
import { createId, deleteSystem, saveSystem, systemInUse } from '../../domain/mutations';
import type { System } from '../../domain/schema';
import { families } from '../../domain/systems';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';

export function SystemForm({ inventory, record, onSubmit, onClose }: FormProps<System>) {
  const listId = useId();
  const { draft, bind } = useDraft(() => ({
    name: record?.name ?? '',
    fam: record?.fam ?? '',
    slotsText: record?.slots.map((s) => s.n + (s.opt ? '?' : '')).join('\n') ?? '',
  }));
  // Decided once, so the form does not change while its own save is in flight.
  const [inUse] = useState(() => !!record && systemInUse(inventory, record.id));

  return (
    <RecordForm
      title={record ? 'Edit system' : 'Add system'}
      name={draft.name}
      onSubmit={onSubmit}
      onClose={onClose}
      onSave={inUse ? null : (inv) => saveSystem(inv, { ...draft, id: record?.id }, createId)}
      onDelete={record && ((inv) => deleteSystem(inv, record.id))}
    >
      <Hint>
        For new releases or layouts that are not built in. Use an existing generation code (Plastic, HMS, Metal, Burst, BurstPro, X)
        to share spare parts with it, or type a new one.
      </Hint>
      <datalist id={listId}>{families(inventory).map((f) => <option key={f} value={f} />)}</datalist>
      <FieldGrid>
        <Field label="System name" wide><input required disabled={inUse} {...bind('name')} /></Field>
        <Field label="Generation" wide><input required disabled={inUse} list={listId} {...bind('fam')} /></Field>
        <Field label="Part types, one per line, top to bottom. End optional ones with ?" wide>
          <textarea rows={6} disabled={inUse} {...bind('slotsText')} />
        </Field>
      </FieldGrid>
      {inUse && <Hint>Beyblades use this system, so it cannot be changed.</Hint>}
    </RecordForm>
  );
}
