import { createId, deletePerson, savePerson } from '../../domain/mutations';
import type { Person } from '../../domain/schema';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { Field, FieldGrid } from '../ui/Field';

export function PersonForm({ record, onSubmit, onClose }: FormProps<Person>) {
  const { draft, bind } = useDraft(() => ({ name: record?.name ?? '' }));
  return (
    <RecordForm
      title={record ? 'Edit person' : 'Add person'}
      name={draft.name}
      onSubmit={onSubmit}
      onClose={onClose}
      onSave={(inv) => savePerson(inv, { id: record?.id, name: draft.name }, createId)}
      onDelete={record && ((inv) => deletePerson(inv, record.id))}
    >
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
      </FieldGrid>
    </RecordForm>
  );
}
