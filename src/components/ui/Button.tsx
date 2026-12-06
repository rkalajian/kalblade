import type { ComponentProps } from 'react';

type Variant = 'primary' | 'default' | 'danger';

const VARIANTS: Record<Variant, string> = {
  default: 'border-line bg-panel enabled:hover:border-steel',
  primary: 'border-accent bg-accent text-bg enabled:hover:brightness-110',
  danger: 'border-line bg-panel text-danger enabled:hover:border-danger',
};

export const buttonClass = (variant: Variant = 'default') =>
  'inline-flex min-h-10 items-center justify-center rounded-md border px-4 py-2 font-semibold '
  + 'transition disabled:opacity-50 ' + VARIANTS[variant];

type Props = ComponentProps<'button'> & { variant?: Variant };

export function Button({ variant, className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${buttonClass(variant)} ${className}`} {...props} />;
}
