/**
 * @file Selectable pill chip primitive for meal slots, tags, and filters.
 */
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  icon?: ReactNode;
}

/**
 * Cobalt pill chip with accessible `aria-pressed` state and >=44px height.
 */
export function Chip({
  selected = false,
  icon,
  children,
  className,
  type = 'button',
  ...props
}: ChipProps): ReactElement {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        'inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        selected ? 'cobalt-tab-active shadow-sm' : 'cobalt-panel text-ink hover:border-primary/40',
        className,
      )}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}
