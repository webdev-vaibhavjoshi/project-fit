/**
 * @file Frosted Cobalt Glass surface container card.
 */
import type { HTMLAttributes, ReactElement } from 'react';
import { cn } from '../../lib/cn';

export type CardVariant = 'glass' | 'panel' | 'highlight';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: 'sm' | 'md' | 'lg';
}

const PADDING_MAP = {
  sm: 'p-gutter-md',
  md: 'p-card-pad',
  lg: 'p-gutter-lg',
};

/**
 * Glassmorphic Cobalt card container matching screen-designs surface tokens.
 */
export function Card({
  variant = 'glass',
  padding = 'md',
  className,
  children,
  ...props
}: CardProps): ReactElement {
  return (
    <section
      className={cn(
        'rounded-card',
        variant === 'glass' && 'cobalt-card',
        variant === 'panel' && 'cobalt-panel',
        variant === 'highlight' && 'cobalt-card ring-1 ring-primary/30',
        PADDING_MAP[padding],
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}
