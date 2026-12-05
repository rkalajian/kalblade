import { createId, deleteTop, saveTop } from '../../domain/mutations';
import type { Inventory, Top } from '../../domain/schema';
import { allSystems, BUILTIN_SYSTEMS, findSystem, SPINS } from '../../domain/systems';
import { DetailsFields, detailsDraft, toDetails } from '../forms/details';
import { Options } from '../forms/Options';
import { RecordForm, type FormProps } from '../forms/RecordForm';
import { useDraft } from '../forms/useDraft';
import { Field, FieldGrid, Hint } from '../ui/Field';
import { initialPicks, NO_PICK, slotOptions } from './slotChoices';
import { SlotField } from './SlotField';

function startingSystem(inventory: Inventory, record: Top | undefined, family: string) {
  if (record) return findSystem(inventory, record.sys) ?? BUILTIN_SYSTEMS[0]!;
  return allSystems(inventory).find((s) => s.fam === family) ?? findSystem(inventory, 'bx')!;
}

export function TopForm({ inventory, record, defaultFamily, onSubmit, onClose }: FormProps<Top>) {
  const { draft, setDraft, bind } = useDraft(() => {
    const system = startingSystem(inventory, record, defaultFamily);
    return {
      ...detailsDraft(record),
      name: record?.name ?? '',
      sys: system.id,
      spin: record?.spin ?? 'Right',
      picks: initialPicks(inventory, system, record),
    };
  });
  const system = findSystem(inventory, draft.sys) ?? BUILTIN_SYSTEMS[0]!;

  const chooseSystem = (id: string) => {
    const next = findSystem(inventory, id)!;
    setDraft((d) => ({ ...d, sys: id, picks: initialPicks(inventory, next, record) }));
  };

  return (
    <RecordForm
      title={record ? 'Edit Beyblade' : 'Add Beyblade'}
      name={draft.name}
      onSubmit={onSubmit}
      onClose={onClose}
      onSave={(inv) => saveTop(inv, {
        ...toDetails(draft),
        id: record?.id,
        name: draft.name,
        sys: system.id,
        spin: draft.spin,
        picks: system.slots.map(({ n }) => ({ slot: n, ...(draft.picks[n] ?? NO_PICK) })),
      }, createId)}
      onDelete={record && ((inv) => deleteTop(inv, record.id))}
    >
      {record && <Hint>Deleting a Beyblade takes it apart. Its parts stay in Parts as spares.</Hint>}
      <FieldGrid>
        <Field label="Name" wide><input required {...bind('name')} /></Field>
        <Field label="System">
          <select value={system.id} onChange={(e) => chooseSystem(e.target.value)}>
            <Options options={allSystems(inventory).map((s): [string, string] => [s.id, s.name])} />
          </select>
        </Field>
        <Field label="Spin direction">
          <select {...bind('spin')}><Options options={SPINS} current={draft.spin} /></select>
        </Field>
      </FieldGrid>

      <h3 className="text-lg font-bold">Parts</h3>
      <Hint>Only spare parts are listed. A typed name uses a matching spare, or adds one to Parts.</Hint>
      <FieldGrid>
        {system.slots.map((slot) => (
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
      <FieldGrid><DetailsFields bind={bind} suffix=" for whole top" /></FieldGrid>
    </RecordForm>
  );
}
