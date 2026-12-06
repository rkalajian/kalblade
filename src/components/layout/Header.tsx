import type { ReactNode } from 'react';
import { buttonClass } from '../ui/Button';

type Props = { children?: ReactNode; link?: { href: string; label: string } };

export function Header({ children, link = { href: '/how-to/', label: 'How to use' } }: Props) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 border-b-4 border-accent pb-3">
      <h1 className="text-3xl font-bold">Beyblade Inventory</h1>
      <div className="flex flex-wrap gap-2">
        <a className={buttonClass()} href={link.href}>{link.label}</a>
        {children}
      </div>
    </header>
  );
}
