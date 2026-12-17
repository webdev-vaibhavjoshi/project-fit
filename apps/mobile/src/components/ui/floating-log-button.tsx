/**
 * @file Floating primary Log button positioned cleanly above the bottom TabBar.
 */
import { Sparkles } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface FloatingLogButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
}

/**
 * Primary Cobalt pill floating action button opening quick-log sheets.
 */
export function FloatingLogButton({
  label = 'Log',
  className,
  type = 'button',
  ...props
}: FloatingLogButtonProps): ReactElement {
  return (
    <button
      type={type}
      className={cn(
        'cobalt-fab inline-flex min-h-[48px] items-center gap-2 rounded-full px-5 text-sm font-semibold transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        className,
      )}
      {...props}
    >
      <Sparkles className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
