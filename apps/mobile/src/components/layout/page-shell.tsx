/**
 * @file Mobile-first layout wrappers (`PageShell` and `HeaderBar`) with safe-area insets.
 */
import { ArrowLeft } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from '../ui';

export interface PageShellProps {
  children: ReactNode;
  bottomDock?: ReactNode;
  className?: string;
}

/**
 * Centered max-w-md Cobalt Glass mobile shell handling safe insets and bottom dock clearance.
 */
export function PageShell({ children, bottomDock, className }: PageShellProps): ReactElement {
  return (
    <div className="safe-top mx-auto flex min-h-screen w-full max-w-md flex-col px-page-margin">
      <main className={cn('flex-1 pt-3 pb-tab-bar-clear', className)}>{children}</main>
      {bottomDock ? (
        <div className="safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-md flex-col items-end gap-2.5 px-page-margin pb-3">
          <div className="pointer-events-auto flex w-full flex-col items-end gap-2.5">
            {bottomDock}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export interface HeaderBarProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: ReactNode;
  className?: string;
}

/**
 * Standard top screen header with optional back action and trailing controls.
 */
export function HeaderBar({
  title,
  subtitle,
  onBack,
  rightSlot,
  className,
}: HeaderBarProps): ReactElement {
  return (
    <header className={cn('mb-4 flex items-center justify-between gap-3', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {onBack ? (
          <IconButton
            aria-label="Go back"
            onClick={onBack}
            icon={<ArrowLeft className="h-5 w-5" aria-hidden="true" />}
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold tracking-tight text-ink">
            {title}
          </h1>
          {subtitle ? <p className="truncate text-xs text-ink-muted">{subtitle}</p> : null}
        </div>
      </div>
      {rightSlot ? <div className="flex shrink-0 items-center gap-2">{rightSlot}</div> : null}
    </header>
  );
}
