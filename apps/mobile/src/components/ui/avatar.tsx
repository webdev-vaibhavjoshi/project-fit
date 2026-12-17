/**
 * @file User avatar primitive with photo URL or computed initials fallback.
 */
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-11 w-11 text-sm',
  lg: 'h-14 w-14 text-base',
};

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NT';
  if (parts.length === 1) return (parts[0] ?? 'N').slice(0, 2).toUpperCase();
  return `${(parts[0]?.[0] ?? '').toUpperCase()}${(parts[parts.length - 1]?.[0] ?? '').toUpperCase()}`;
}

/**
 * Circular user avatar showing initials when no profile image is supplied.
 */
export function Avatar({ name, src, size = 'md', className }: AvatarProps): ReactElement {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn(
          'shrink-0 rounded-full object-cover ring-2 ring-surface-border',
          SIZE_MAP[size],
          className,
        )}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-display font-bold text-primary ring-1 ring-surface-border',
        SIZE_MAP[size],
        className,
      )}
    >
      {initialsFrom(name)}
    </span>
  );
}
