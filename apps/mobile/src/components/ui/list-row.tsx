/**
 * @file Interactive ListRow primitive with swipe-to-reveal or tap-to-delete affordance.
 */
import { Trash2 } from 'lucide-react';
import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  className?: string;
}

/**
 * Row item with >=44px height, optional press handler, and horizontal swipe-to-reveal delete.
 */
export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  onPress,
  onDelete,
  deleteLabel = 'Delete item',
  className,
}: ListRowProps): ReactElement {
  const startXRef = useRef<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  return (
    <div
      className={cn(
        'cobalt-panel flex min-h-[56px] items-center justify-between gap-3 rounded-md px-3.5 py-2.5 transition-colors',
        className,
      )}
      onPointerDown={(e) => {
        startXRef.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (!onDelete || startXRef.current === null) return;
        const delta = e.clientX - startXRef.current;
        if (delta < -36) setRevealed(true);
        if (delta > 36) setRevealed(false);
        startXRef.current = null;
      }}
    >
      <button
        type="button"
        onClick={onPress}
        disabled={!onPress}
        className={cn(
          'flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-primary',
          !onPress && 'cursor-default',
        )}
      >
        {leading ? <span className="shrink-0">{leading}</span> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{title}</span>
          {subtitle ? (
            <span className="block truncate text-xs text-ink-muted">{subtitle}</span>
          ) : null}
        </span>
        {trailing ? <span className="shrink-0 text-right">{trailing}</span> : null}
      </button>

      {onDelete && revealed ? (
        <button
          type="button"
          aria-label={deleteLabel}
          onClick={() => {
            setRevealed(false);
            onDelete();
          }}
          className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-DEFAULT bg-danger text-primary-fg animate-cobalt-enter"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
