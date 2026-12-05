import type { ReactNode } from 'react';

export function Header({ children }: { children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b-4 border-accent pb-3">
      <h1 className="text-3xl font-bold">Beyblade Inventory</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </header>
  );
}
