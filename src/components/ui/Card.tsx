import type { ReactNode } from 'react';
import { soldPricesUrl } from '../../domain/market';
import { toText } from '../../domain/text';
import { Button } from './Button';

type Props = {
  title: string;
  meta: (string | false | undefined)[];
  notes?: string;
  footer: ReactNode;
  children?: ReactNode;
  /** For things that can be bought and sold. */
  priced?: boolean;
};

export function Card({ title, meta, notes, footer, children, priced }: Props) {
  return (
    <article className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-4 wrap-anywhere">
      <div>
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="text-sm text-muted">{meta.filter(Boolean).join(' · ')}</p>
      </div>
      {children}
      {!!notes && <p className="text-sm text-muted">{toText(notes)}</p>}
      {priced && (
        <a
          href={soldPricesUrl(title)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Check sold prices for ${title} on eBay (opens in a new tab)`}
          className="self-start py-1 text-sm underline"
        >
          Check sold prices
        </a>
      )}
      <footer className="mt-auto flex items-center justify-between gap-2 pt-1">{footer}</footer>
    </article>
  );
}

export function EditFooter({ label, name, onEdit }: { label: string; name: string; onEdit: () => void }) {
  return (
    <>
      <b>{label}</b>
      <Button onClick={onEdit} aria-label={`Edit ${name}`}>Edit</Button>
    </>
  );
}

/** The signature element: a build drawn as its stack of parts, top to bottom. */
export function PartStack({ rows }: { rows: { slot: string; detail: string }[] }) {
  return (
    <ul className="border-l-4 border-steel pl-3">
      {rows.map(({ slot, detail }) => (
        <li key={slot} className="flex justify-between gap-3">
          <span className="text-muted">{slot}</span>
          <span className="text-right">{detail}</span>
        </li>
      ))}
    </ul>
  );
}
