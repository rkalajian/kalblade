import type { ReactNode } from 'react';
import { buttonClass } from '../ui/Button';

type Props = { children?: ReactNode; link?: { href: string; label: string } };

export function Header({ children, link = { href: '/how-to/', label: 'How to use' } }: Props) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b-4 border-accent pb-3">
      <h1>
        <a href="/" className="inline-block rounded">
          <img src="/kalblade-logo.webp" width="137" height="80" alt="Kalblade: Beyblade Inventory" className="h-20 w-auto sm:h-24" />
        </a>
      </h1>
      <div className="flex flex-wrap gap-2">
        <a className={buttonClass()} href={link.href}>{link.label}</a>
        {children}
      </div>
    </header>
  );
}
