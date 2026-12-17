/**
 * @file Circular KPI progress ring starting at 12 o'clock with Cobalt Glass tokens.
 */
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type RingTone = 'primary' | 'water' | 'success' | 'warning' | 'danger';

export interface RingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  tone?: RingTone;
  ariaLabel?: string;
  children?: ReactNode;
  className?: string;
}

const STROKE_CLASSES: Record<RingTone, string> = {
  primary: 'stroke-primary',
  water: 'stroke-water',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
};

/**
 * SVG progress donut ring centered over optional KPI value children.
 */
export function Ring({
  value,
  max,
  size = 128,
  strokeWidth = 10,
  tone = 'primary',
  ariaLabel = 'Goal completion',
  children,
  className,
}: RingProps): ReactElement {
  const half = size / 2;
  const radius = half - strokeWidth;
  const circumference = 2 * Math.PI * radius;
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.max(0, Math.min(1, value / safeMax));
  const filled = ratio * circumference;

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel}
        className="shrink-0"
      >
        <circle
          cx={half}
          cy={half}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-track"
        />
        <circle
          cx={half}
          cy={half}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${half} ${half})`}
          className={cn(STROKE_CLASSES[tone], 'transition-all duration-300')}
        />
      </svg>
      {children ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
