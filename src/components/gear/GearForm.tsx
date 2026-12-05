import { createId, deleteGear, saveGear } from '../../domain/mutations';
import type { Gear } from '../../domain/schema';
import { ACCESSORY_CATEGORIES, families, familyName } from '../../domain/systems';
import { toText } from '../../domain/text';
import { DetailsFields, detailsDraft, toDetails } from '../forms/details';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { PhotoField } from '../photos/PhotoField';
import { usePhotoDraft } from '../photos/usePhotoDraft';
import { Field, FieldGrid } from '../ui/Field';
import type { GearKind } from './GearList';

export function GearForm({ kind, inventory, record, defaultFamily, defaultOwner, onSubmit, onClose }: FormProps<Gear> & { kind: GearKind }) {
  const isStadium = kind === 'stadium';
  const { draft, bind } = useDraft(() => ({
    ...detailsDraft(record, defaultOwner),
    name: record?.name ?? '',
    cat: toText(record?.cat ?? (isStadium ? '' : ACCESSORY_CATEGORIES[0])),
    fam: record?.fam ?? defaultFamily,
    qty: String(record?.qty ?? 1),
  }));
  const familyOptions: [string, string][] = [
    ['', 'Any generation'],
    ...families(inventory).map((f): [string, string] => [f, familyName(f)]),
  ];

  const photos = usePhotoDraft(record);

  return (
    <RecordForm
      title={`${record ? 'Edit' : 'Add'} ${kind}`}
      name={draft.name}
      onSubmit={photos.submitWith(onSubmit)}
      onClose={onClose}
      onSave={(inv) => saveGear(inv, { ...draft, ...toDetails(draft), photos: photos.value, kind, id: record?.id, qty: Number(draft.qty) }, createId)}
      onDelete={record && ((inv) => deleteGear(inv, record.id))}
    >
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
        <Field label={isStadium ? 'Type or size' : 'Category'}>
          {isStadium
            ? <input {...bind('cat')} />
            : <select {...bind('cat')}><Options options={ACCESSORY_CATEGORIES} current={draft.cat} /></select>}
        </Field>
        <Field label="Generation"><select {...bind('fam')}><Options options={familyOptions} current={draft.fam} /></select></Field>
        <Field label="How many you own"><input type="number" min={1} step={1} required {...bind('qty')} /></Field>
        <DetailsFields people={inventory.people} bind={bind} suffix=" each" />
      </FieldGrid>
      <PhotoField photos={photos} />
    </RecordForm>
  );
}
