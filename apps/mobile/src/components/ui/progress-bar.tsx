/**
 * @file SVG-backed progress bar primitive using Cobalt Glass semantic macro/status colors.
 */
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export type ProgressTone =
  'primary' | 'protein' | 'carbs' | 'fat' | 'water' | 'success' | 'warning' | 'danger';

export interface ProgressBarProps {
  value: number;
  max: number;
  tone?: ProgressTone;
  ariaLabel?: string;
  height?: 'sm' | 'md';
  className?: string;
}

const FILL_CLASSES: Record<ProgressTone, string> = {
  primary: 'fill-primary',
  protein: 'fill-protein',
  carbs: 'fill-carbs',
  fat: 'fill-fat',
  water: 'fill-water',
  success: 'fill-success',
  warning: 'fill-warning',
  danger: 'fill-danger',
};

/**
 * Horizontal progress bar rendered in crisp SVG without inline CSS styles.
 */
export function ProgressBar({
  value,
  max,
  tone = 'primary',
  ariaLabel = 'Progress',
  height = 'sm',
  className,
}: ProgressBarProps): ReactElement {
  const safeMax = max > 0 ? max : 1;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));

  return (
    <div
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={Math.round(value)}
      className={cn('w-full overflow-hidden rounded-full cobalt-track', className)}
    >
      <svg
        viewBox="0 0 100 6"
        preserveAspectRatio="none"
        className={cn('block w-full', height === 'md' ? 'h-2' : 'h-1.5')}
        aria-hidden="true"
      >
        <rect
          x="0"
          y="0"
          width={pct}
          height="6"
          rx="3"
          className={cn(FILL_CLASSES[tone], 'transition-all duration-300')}
        />
      </svg>
    </div>
  );
}
