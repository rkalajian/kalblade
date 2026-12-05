import { createId, deleteTop, saveTop } from '../../domain/mutations';
import type { Inventory, Top } from '../../domain/schema';
import { allSystems, findSystem, SPINS } from '../../domain/systems';
import { DetailsFields, detailsDraft, toDetails } from '../forms/details';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { PhotoField } from '../photos/PhotoField';
import { usePhotoDraft } from '../photos/usePhotoDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';
import { initialPicks, NO_PICK, slotOptions } from './slotChoices';
import { SlotField } from './SlotField';

const newTopSystem = (inventory: Inventory, family: string): string =>
  allSystems(inventory).find((s) => s.fam === family)?.id ?? 'bx';

export function TopForm({ inventory, record, defaultFamily, defaultOwner, onSubmit, onClose }: FormProps<Top>) {
  const { draft, setDraft, bind } = useDraft(() => {
    const sys = record?.sys ?? newTopSystem(inventory, defaultFamily);
    const system = findSystem(inventory, sys);
    return {
      ...detailsDraft(record, defaultOwner),
      name: record?.name ?? '',
      sys,
      spin: record?.spin ?? 'Right',
      picks: system ? initialPicks(system, record) : {},
    };
  });
  const system = findSystem(inventory, draft.sys);
  const systemOptions = allSystems(inventory).map((s): [string, string] => [s.id, s.name]);
  if (record && !findSystem(inventory, record.sys)) systemOptions.unshift([record.sys, '(missing system)']);

  const chooseSystem = (id: string) => {
    const next = findSystem(inventory, id);
    setDraft((d) => ({ ...d, sys: id, picks: next ? initialPicks(next, record) : {} }));
  };

  const photos = usePhotoDraft(record);

  return (
    <RecordForm
      title={record ? 'Edit Beyblade' : 'Add Beyblade'}
      name={draft.name}
      onSubmit={photos.submitWith(onSubmit)}
      onClose={onClose}
      onSave={(inv) => saveTop(inv, {
        ...toDetails(draft), photos: photos.value,
        id: record?.id,
        name: draft.name,
        sys: draft.sys,
        spin: draft.spin,
        picks: (system?.slots ?? []).map(({ n }) => ({ slot: n, ...(draft.picks[n] ?? NO_PICK) })),
      }, createId)}
      onDelete={record && ((inv) => deleteTop(inv, record.id))}
    >
      {record && <Hint>Deleting a Beyblade takes it apart. Its parts stay in Parts as spares.</Hint>}
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
        <Field label="System">
          <select value={draft.sys} onChange={(e) => chooseSystem(e.target.value)}>
            <Options options={systemOptions} />
          </select>
        </Field>
        <Field label="Spin direction">
          <select {...bind('spin')}><Options options={SPINS} current={draft.spin} /></select>
        </Field>
      </FieldGrid>

      <h3 className="text-lg font-bold">Parts</h3>
      {inventory.people.length > 0 && <Hint>Whoever owns this Beyblade owns the parts in it.</Hint>}
      <Hint>
        {system
          ? 'Only spare parts are listed. A typed name uses a matching spare, or adds one to Parts.'
          : 'This Beyblade\u2019s system no longer exists. Saving keeps its parts as they are. Choose another system to set them again.'}
      </Hint>
      <FieldGrid>
        {system?.slots.map((slot) => (
          <SlotField
            key={`${system.id}:${slot.n}`}
            slot={slot.n}
            options={slotOptions(inventory, system, slot, record)}
            pick={draft.picks[slot.n] ?? NO_PICK}
            onChange={(pick) => setDraft((d) => ({ ...d, picks: { ...d.picks, [slot.n]: pick } }))}
          />
        ))}
      </FieldGrid>

      <Hint>Leave paid and value empty to add up the parts. Fill them in to price the whole top instead.</Hint>
      <FieldGrid><DetailsFields people={inventory.people} bind={bind} suffix=" for whole top" /></FieldGrid>
      <PhotoField photos={photos} />
    </RecordForm>
  );
}
