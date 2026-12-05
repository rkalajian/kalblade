import { usedCount } from '../../domain/math';
import { createId, deletePart, savePart } from '../../domain/mutations';
import type { Part } from '../../domain/schema';
import { families, familyName, slotsInFamily } from '../../domain/systems';
import { toText } from '../../domain/text';
import { DetailsFields, detailsDraft, toDetails } from '../forms/details';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { PhotoField } from '../photos/PhotoField';
import { usePhotoDraft } from '../photos/usePhotoDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';

export function PartForm({ inventory, record, defaultFamily, defaultOwner, onSubmit, onClose }: FormProps<Part>) {
  const { draft, setDraft, bind } = useDraft(() => {
    const fam = record?.fam || defaultFamily || 'X';
    return {
      ...detailsDraft(record, defaultOwner),
      name: record?.name ?? '',
      fam,
      slot: record?.slot || slotsInFamily(inventory, fam)[0] || '',
      color: toText(record?.color),
      qty: String(record?.qty ?? 1),
    };
  });
  const locked = !!record && usedCount(inventory, record.id) > 0;
  const familyOptions = families(inventory).map((f): [string, string] => [f, familyName(f)]);

  const photos = usePhotoDraft(record);

  return (
    <RecordForm
      title={record ? 'Edit part' : 'Add part'}
      name={draft.name}
      onSubmit={photos.submitWith(onSubmit)}
      onClose={onClose}
      onSave={(inv) => savePart(inv, { ...draft, ...toDetails(draft), photos: photos.value, id: record?.id, qty: Number(draft.qty) }, createId)}
      onDelete={record && ((inv) => deletePart(inv, record.id))}
    >
      {locked && <Hint>This part is in a Beyblade, so its generation and type are locked.</Hint>}
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
        <Field label="Generation">
          <select
            disabled={locked}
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
          <select disabled={locked} {...bind('slot')}>
            <Options options={slotsInFamily(inventory, draft.fam)} current={draft.slot} />
          </select>
        </Field>
        <Field label="Color or variant"><input {...bind('color')} /></Field>
        <Field label="How many you own"><input type="number" min={1} step={1} required {...bind('qty')} /></Field>
        <DetailsFields people={inventory.people} bind={bind} suffix=" each" />
      </FieldGrid>
      <PhotoField photos={photos} />
    </RecordForm>
  );
}
