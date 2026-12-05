import type { ReactNode } from 'react';

export function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-sm font-semibold ${wide ? 'col-span-full' : ''}`}>
      {label}
      <span className="contents text-base font-normal">{children}</span>
    </label>
  );
}

export const FieldGrid = ({ children }: { children: ReactNode }) => (
  <div className="my-3 grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] gap-3">{children}</div>
);

export const Hint = ({ children }: { children: ReactNode }) => <p className="my-2 text-sm text-muted">{children}</p>;
