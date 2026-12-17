/**
 * @file Inline alert and status Banner primitive for offline, AI notice, and warnings.
 */
import { AlertTriangle, CheckCircle2, Info, Sparkles, X } from 'lucide-react';
import type { ReactElement } from 'react';
import { cn } from '../../lib/cn';

export type BannerTone = 'info' | 'ai' | 'success' | 'warning' | 'danger';

export interface BannerProps {
  tone?: BannerTone;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}

const TONE_MAP: Record<BannerTone, string> = {
  info: 'bg-primary/10 border-primary/25 text-ink',
  ai: 'bg-primary/12 border-primary/30 text-ink',
  success: 'bg-success-bg border-success/30 text-ink',
  warning: 'bg-warning-bg border-warning/30 text-ink',
  danger: 'bg-danger-bg border-danger/30 text-ink',
};

/**
 * Accessible inline notification banner without overlapping inputs or action buttons.
 */
export function Banner({
  tone = 'info',
  title,
  description,
  actionLabel,
  onAction,
  onDismiss,
  className,
}: BannerProps): ReactElement {
  const Icon =
    tone === 'ai'
      ? Sparkles
      : tone === 'success'
        ? CheckCircle2
        : tone === 'warning' || tone === 'danger'
          ? AlertTriangle
          : Info;

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-DEFAULT border px-3.5 py-2.5 animate-cobalt-enter',
        TONE_MAP[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink">{title}</p>
        {description ? <p className="mt-0.5 text-xs text-ink-muted">{description}</p> : null}
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-1.5 min-h-[36px] text-xs font-bold text-primary underline underline-offset-2"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
      {onDismiss ? (
        <button
          type="button"
          aria-label="Dismiss banner"
          onClick={onDismiss}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-panel"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
