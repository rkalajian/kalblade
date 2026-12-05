import { Children, type ReactNode } from 'react';
import { EmptyState } from './EmptyState';

const NO_MATCH = 'Nothing matches. Clear the search or choose All generations.';

type Props = { total: number; empty: string; children: ReactNode };

export const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(min(270px,100%),1fr))] gap-3';

/** Lays out cards, or explains why there are none. `total` counts records before filtering. */
export function CardGrid({ total, empty, children }: Props) {
  if (!Children.count(children)) return <EmptyState>{total ? NO_MATCH : empty}</EmptyState>;
  return <div className={gridClass}>{children}</div>;
}
