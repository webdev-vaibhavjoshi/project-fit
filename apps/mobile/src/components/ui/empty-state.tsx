/**
 * @file Empty state placeholder card with icon, message, and optional primary action.
 */
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Button } from './button';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

/**
 * Centered empty state surface used across empty meals, foods, weight, and steps lists.
 */
export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps): ReactElement {
  return (
    <div
      className={cn(
        'cobalt-card flex flex-col items-center rounded-card p-gutter-lg text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        {icon}
      </div>
      <h2 className="font-display text-base font-bold text-ink">{title}</h2>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-muted">{description}</p>
      {actionLabel && onAction ? (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
