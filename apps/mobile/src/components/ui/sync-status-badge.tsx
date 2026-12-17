/**
 * @file Presentational SyncStatusBadge indicating offline/syncing/synced/error health states.
 */
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface SyncStatusBadgeProps {
  status: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  pendingCount?: number;
  onRetry?: () => void;
  className?: string;
}

/**
 * Compact frosted status pill displaying offline, syncing, synced, or error sync states.
 */
export function SyncStatusBadge({
  status,
  pendingCount = 0,
  onRetry,
  className,
}: SyncStatusBadgeProps): ReactElement {
  const isError = status === 'error';
  const isOffline = status === 'offline';
  const isSyncing = status === 'syncing';

  const label = isSyncing
    ? 'Syncing…'
    : isOffline
      ? `Offline${pendingCount > 0 ? ` · ${pendingCount}` : ''}`
      : isError
        ? 'Sync error'
        : status === 'synced'
          ? 'Synced'
          : pendingCount > 0
            ? `${pendingCount} local`
            : 'Local';

  const Icon = isOffline ? CloudOff : isError ? AlertCircle : isSyncing ? RefreshCw : CheckCircle2;

  return (
    <button
      type="button"
      onClick={onRetry}
      disabled={!onRetry}
      aria-label={`Sync status: ${label}`}
      className={cn(
        'inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition-colors',
        isError
          ? 'bg-danger-bg text-danger'
          : isOffline
            ? 'bg-warning-bg text-warning'
            : status === 'synced'
              ? 'bg-success-bg text-success'
              : 'cobalt-panel text-ink-muted',
        className,
      )}
    >
      <Icon className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin')} aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
