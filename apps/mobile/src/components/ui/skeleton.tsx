/**
 * @file Cobalt Glass loading skeleton placeholder primitive.
 */
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface SkeletonProps {
  variant?: 'text' | 'circle' | 'card';
  className?: string;
}

/**
 * Pulsing frosted skeleton block matching card, circle, and text line geometry.
 */
export function Skeleton({ variant = 'text', className }: SkeletonProps): ReactElement {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse bg-track',
        variant === 'circle' && 'h-11 w-11 rounded-full',
        variant === 'text' && 'h-4 w-full rounded-sm',
        variant === 'card' && 'h-32 w-full rounded-card',
        className,
      )}
    />
  );
}
