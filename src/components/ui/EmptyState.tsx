import type { ReactNode } from 'react';

export const EmptyState = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-line bg-panel px-5 py-8">{children}</div>
);
