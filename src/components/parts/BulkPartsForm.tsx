import { addParts, createId, MAX_BULK } from '../../domain/mutations';
import { BRANDS, CONDITIONS, families, familyName, slotsInFamily } from '../../domain/systems';
import { detailsDraft } from '../forms/details';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';
import type { Part } from '../../domain/schema';

/** Adds many parts of one type at once, one name per line. */
export function BulkPartsForm({ inventory, defaultFamily, defaultOwner, onSubmit, onClose }: Omit<FormProps<Part>, 'record'>) {
  const { draft, setDraft, bind } = useDraft(() => {
    const fam = defaultFamily || 'X';
    return { ...detailsDraft(undefined, defaultOwner), names: '', fam, slot: slotsInFamily(inventory, fam)[0] ?? '' };
  });
  const familyOptions = families(inventory).map((f): [string, string] => [f, familyName(f)]);

  return (
    <RecordForm
      title="Add many parts"
      name="parts"
      onSubmit={onSubmit}
      onClose={onClose}
      onSave={(inv) => addParts(inv, draft, createId)}
    >
      <Hint>
        One name per line, up to {MAX_BULK}. They share the generation, type, brand, condition and owner below.
        A name already in Parts gains one copy. Prices, photos and notes can be added to each part afterwards.
      </Hint>
      <FieldGrid>
        <Field label="Names, one per line" wide><textarea required rows={6} {...bind('names')} /></Field>
        <Field label="Generation">
          <select
            value={draft.fam}
            onChange={(e) => {
              const fam = e.target.value;
              setDraft((d) => ({ ...d, fam, slot: slotsInFamily(inventory, fam)[0] ?? '' }));
            }}
          >
            <Options options={familyOptions} current={draft.fam} />
          </select>
        </Field>
        <Field label="Part type">
          <select {...bind('slot')}><Options options={slotsInFamily(inventory, draft.fam)} current={draft.slot} /></select>
        </Field>
        <Field label="Brand"><select {...bind('brand')}><Options options={BRANDS} current={draft.brand} /></select></Field>
        <Field label="Condition">
          <select {...bind('condition')}><Options options={CONDITIONS} current={draft.condition} /></select>
        </Field>
        <Field label="Owner">
          <select {...bind('ownerId')}>
            <Options options={[['', 'No owner'], ...inventory.people.map((p): [string, string] => [p.id, p.name])]} current={draft.ownerId} />
          </select>
        </Field>
      </FieldGrid>
    </RecordForm>
  );
}
