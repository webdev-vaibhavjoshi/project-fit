/**
 * @file Top-anchored transient Toast notification system with Undo and dismiss support.
 */
import { create } from 'zustand';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, type ReactElement } from 'react';
import { cn } from '../../lib/cn';

export type ToastTone = 'default' | 'success' | 'warning' | 'danger';

export interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
}

interface ToastStore {
  queue: ToastItem[];
  push: (toast: Omit<ToastItem, 'id' | 'durationMs'> & { durationMs?: number }) => string;
  dismiss: (id: string) => void;
  clearAll: () => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  queue: [],
  push: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const durationMs = toast.durationMs ?? (toast.tone === 'danger' ? 4500 : 2500);
    set((state) => ({
      queue: [...state.queue, { ...toast, id, durationMs }],
    }));
    return id;
  },
  dismiss: (id) => set((state) => ({ queue: state.queue.filter((t) => t.id !== id) })),
  clearAll: () => set({ queue: [] }),
}));

/**
 * Enqueue a top toast from any hook or service helper.
 */
export function showToast(
  message: string,
  options?: {
    tone?: ToastTone;
    actionLabel?: string;
    onAction?: () => void;
    durationMs?: number;
  },
): string {
  return useToastStore.getState().push({
    message,
    tone: options?.tone ?? 'default',
    actionLabel: options?.actionLabel,
    onAction: options?.onAction,
    durationMs: options?.durationMs,
  });
}

const TONE_CLASS: Record<ToastTone, string> = {
  default: 'cobalt-control text-ink',
  success: 'bg-primary text-primary-fg',
  warning: 'bg-warning-bg text-warning border border-panel-border',
  danger: 'bg-danger-bg text-danger border border-danger/30',
};

/**
 * Global top-centered Toast viewport showing one active toast at a time above sheets.
 */
export function ToastViewport(): ReactElement | null {
  const active = useToastStore((s) => s.queue[0]);
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => dismiss(active.id), active.durationMs);
    return () => window.clearTimeout(timer);
  }, [active, dismiss]);

  if (!active) return null;

  const Icon =
    active.tone === 'success'
      ? CheckCircle2
      : active.tone === 'danger' || active.tone === 'warning'
        ? AlertCircle
        : Info;

  return (
    <div
      className="safe-top pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center px-4"
      role={active.tone === 'danger' ? 'alert' : 'status'}
      aria-live={active.tone === 'danger' ? 'assertive' : 'polite'}
    >
      <div
        className={cn(
          'pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-full px-4 py-2 text-xs font-semibold shadow-lg animate-cobalt-enter',
          TONE_CLASS[active.tone],
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{active.message}</span>
        {active.actionLabel && active.onAction ? (
          <button
            type="button"
            onClick={() => {
              active.onAction?.();
              dismiss(active.id);
            }}
            className="min-h-[36px] shrink-0 rounded-full px-2.5 text-xs font-bold underline underline-offset-2 focus-visible:outline-2"
          >
            {active.actionLabel}
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={() => dismiss(active.id)}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:opacity-80 focus-visible:outline-2"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
