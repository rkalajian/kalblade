import { toAmount } from '../../domain/math';
import type { Details } from '../../domain/mutations';
import type { Person } from '../../domain/schema';
import { BRANDS, CONDITIONS } from '../../domain/systems';
import { toText } from '../../domain/text';
import { Field } from '../ui/Field';
import { Options } from './Options';

/* The fields every owned item shares. */

export type DetailsDraft = {
  brand: string; condition: string; paid: string; value: string; notes: string; ownerId: string;
  acquired: string; source: string; loanedTo: string;
};

type Stored = {
  brand?: string; condition?: string; paid?: unknown; value?: unknown; notes?: string; ownerId?: string;
  acquired?: unknown; source?: unknown; loanedTo?: unknown;
};

/** A new record starts with `defaultOwner`; a stored one keeps its own, or none. */
export const detailsDraft = (record?: Stored, defaultOwner = ''): DetailsDraft => ({
  ownerId: toText(record ? record.ownerId : defaultOwner),
  brand: toText(record?.brand ?? BRANDS[0]),
  condition: toText(record?.condition || 'Used'),
  paid: String(record?.paid ?? ''),
  value: String(record?.value ?? ''),
  notes: toText(record?.notes),
  acquired: toText(record?.acquired),
  source: toText(record?.source),
  loanedTo: toText(record?.loanedTo),
});

export const toDetails = (d: DetailsDraft): Details => ({
  brand: d.brand,
  condition: d.condition,
  paid: toAmount(d.paid),
  value: toAmount(d.value),
  notes: d.notes,
  ownerId: d.ownerId,
  acquired: d.acquired,
  source: d.source,
  loanedTo: d.loanedTo,
});

type Binding = { value: string; onChange: (event: { target: { value: string } }) => void };

type Props = { bind: (key: keyof DetailsDraft) => Binding; suffix: string; people: Person[] };

export function DetailsFields({ bind, suffix, people }: Props) {
  const owner = bind('ownerId').value;
  const owners: [string, string][] = [['', 'No owner'], ...people.map((p): [string, string] => [p.id, p.name])];
  if (owner && !people.some((p) => p.id === owner)) owners.push([owner, '(missing person)']);
  const money = { type: 'number', min: 0, step: 0.01, inputMode: 'decimal' } as const;
  return (
    <>
      <Field label="Owner">
        <select {...bind('ownerId')}><Options options={owners} /></select>
      </Field>
      <Field label="Brand">
        <select {...bind('brand')}><Options options={BRANDS} current={bind('brand').value} /></select>
      </Field>
      <Field label="Condition">
        <select {...bind('condition')}><Options options={CONDITIONS} current={bind('condition').value} /></select>
      </Field>
      <Field label={`Paid${suffix} ($)`}><input {...money} {...bind('paid')} /></Field>
      <Field label={`Estimated value${suffix} ($)`}><input {...money} {...bind('value')} /></Field>
      <Field label="Date bought"><input type="date" {...bind('acquired')} /></Field>
      <Field label="Bought from"><input {...bind('source')} /></Field>
      <Field label="Loaned to"><input {...bind('loanedTo')} /></Field>
      <Field label="Notes" wide><textarea rows={2} {...bind('notes')} /></Field>
    </>
  );
}
