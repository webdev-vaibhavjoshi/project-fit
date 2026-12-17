/**
 * @file Accessible circular >=44x44px icon-only button primitive.
 */
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type IconButtonVariant = 'control' | 'primary' | 'ghost' | 'danger';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Mandatory accessible label for screen readers. */
  'aria-label': string;
  icon: ReactNode;
  variant?: IconButtonVariant;
  size?: 'md' | 'lg';
}

const VARIANT_STYLES: Record<IconButtonVariant, string> = {
  control: 'cobalt-control text-ink',
  primary: 'bg-primary text-primary-fg',
  ghost: 'bg-transparent text-ink hover:bg-panel',
  danger: 'bg-danger-bg text-danger border border-panel-border',
};

/**
 * Icon-only circular button enforcing >= 44x44px hit area and `aria-label`.
 */
export function IconButton({
  icon,
  variant = 'control',
  size = 'md',
  className,
  type = 'button',
  ...props
}: IconButtonProps): ReactElement {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        size === 'lg' ? 'h-12 w-12' : 'h-11 w-11',
        VARIANT_STYLES[variant],
        className,
      )}
      {...props}
    >
      {icon}
    </button>
  );
}
