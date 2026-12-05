import { toAmount } from '../../domain/math';
import type { Details } from '../../domain/mutations';
import { BRANDS, CONDITIONS } from '../../domain/systems';
import { toText } from '../../domain/text';
import { Field } from '../ui/Field';
import { Options } from './Options';

/* The fields every owned item shares. */

export type DetailsDraft = { brand: string; condition: string; paid: string; value: string; notes: string };

type Stored = { brand?: string; condition?: string; paid?: unknown; value?: unknown; notes?: string };

export const detailsDraft = (record?: Stored): DetailsDraft => ({
  brand: toText(record?.brand ?? BRANDS[0]),
  condition: toText(record?.condition || 'Used'),
  paid: String(record?.paid ?? ''),
  value: String(record?.value ?? ''),
  notes: toText(record?.notes),
});

export const toDetails = (d: DetailsDraft): Details => ({
  brand: d.brand,
  condition: d.condition,
  paid: toAmount(d.paid),
  value: toAmount(d.value),
  notes: d.notes,
});

type Binding = { value: string; onChange: (event: { target: { value: string } }) => void };

export function DetailsFields({ bind, suffix }: { bind: (key: keyof DetailsDraft) => Binding; suffix: string }) {
  const money = { type: 'number', min: 0, step: 0.01, inputMode: 'decimal' } as const;
  return (
    <>
      <Field label="Brand">
        <select {...bind('brand')}><Options options={BRANDS} current={bind('brand').value} /></select>
      </Field>
      <Field label="Condition">
        <select {...bind('condition')}><Options options={CONDITIONS} current={bind('condition').value} /></select>
      </Field>
      <Field label={`Paid${suffix} ($)`}><input {...money} {...bind('paid')} /></Field>
      <Field label={`Estimated value${suffix} ($)`}><input {...money} {...bind('value')} /></Field>
      <Field label="Notes" wide><textarea rows={2} {...bind('notes')} /></Field>
    </>
  );
}
