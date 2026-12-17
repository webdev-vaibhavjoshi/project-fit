/**
 * @file Semantic pill badge component using Cobalt Glass status and macro tokens.
 */
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type BadgeTone =
  'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'protein' | 'carbs' | 'fat' | 'water';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  icon?: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'cobalt-panel text-ink-muted',
  primary: 'bg-primary/15 text-primary',
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
  protein: 'bg-protein/15 text-protein',
  carbs: 'bg-carbs/15 text-carbs',
  fat: 'bg-fat/15 text-fat',
  water: 'bg-water/15 text-water',
};

/**
 * Compact status/semantic pill badge.
 */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
  ...props
}: BadgeProps): ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-tight',
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}
