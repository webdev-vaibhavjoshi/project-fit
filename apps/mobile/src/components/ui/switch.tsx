/**
 * @file Accessible Cobalt Glass toggle Switch built with Radix Switch.
 */
import * as RadixSwitch from '@radix-ui/react-switch';
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  ariaLabel: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible toggle switch meeting >=44px hit target width/padding.
 */
export function Switch({
  checked,
  onCheckedChange,
  ariaLabel,
  disabled = false,
  className,
}: SwitchProps): ReactElement {
  return (
    <RadixSwitch.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cn(
        'relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50',
        checked ? 'bg-primary' : 'cobalt-track',
        className,
      )}
    >
      <RadixSwitch.Thumb
        className={cn(
          'pointer-events-none block h-6 w-6 rounded-full bg-bar-dot shadow-sm transition-transform duration-150',
          checked ? 'translate-x-6' : 'translate-x-0',
        )}
      />
    </RadixSwitch.Root>
  );
}
