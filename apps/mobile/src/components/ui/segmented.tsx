/**
 * @file Segmented control built on Radix Tabs with accessible keyboard navigation.
 */
import * as Tabs from '@radix-ui/react-tabs';
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: ReadonlyArray<SegmentedOption<T>>;
  ariaLabel: string;
  className?: string;
}

/**
 * Pill segmented switcher styled with Cobalt Glass panel + primary active pill.
 */
export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  className,
}: SegmentedProps<T>): ReactElement {
  return (
    <Tabs.Root value={value} onValueChange={(next) => onValueChange(next as T)}>
      <Tabs.List
        aria-label={ariaLabel}
        className={cn(
          'cobalt-panel grid w-full auto-cols-fr grid-flow-col gap-1 rounded-full p-1',
          className,
        )}
      >
        {options.map((opt) => (
          <Tabs.Trigger
            key={opt.value}
            value={opt.value}
            className={cn(
              'min-h-[44px] rounded-full px-3 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              value === opt.value ? 'cobalt-tab-active shadow-sm' : 'text-ink-muted hover:text-ink',
            )}
          >
            {opt.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs.Root>
  );
}
