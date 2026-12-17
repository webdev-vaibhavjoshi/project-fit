/**
 * @file Cobalt Glass DatePicker built on Radix Popover with keyboard-accessible calendar grid.
 */
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { cn } from '../../lib/cn';

export interface DatePickerProps {
  /** ISO YYYY-MM-DD local date string. */
  value: string;
  onValueChange: (isoDate: string) => void;
  label?: string;
  maxDate?: string;
  minDate?: string;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

function parseIsoParts(iso: string): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return {
    year: Number.isFinite(y) && y ? y : 2026,
    month: Number.isFinite(m) && m ? m - 1 : 0,
    day: Number.isFinite(d) && d ? d : 1,
  };
}

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  const mm = String(monthZeroBased + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function formatReadable(iso: string): string {
  const { year, month, day } = parseIsoParts(iso);
  const dt = new Date(Date.UTC(year, month, day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/**
 * Accessible calendar popover date selector using local YYYY-MM-DD dates.
 */
export function DatePicker({
  value,
  onValueChange,
  label,
  maxDate,
  minDate,
  className,
}: DatePickerProps): ReactElement {
  const initial = parseIsoParts(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const monthTitle = useMemo(() => {
    const dt = new Date(Date.UTC(viewYear, viewMonth, 1));
    return new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{ day: number; iso: string } | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, iso: toIsoDate(viewYear, viewMonth, d) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number): void => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label ? <span className="text-xs font-semibold text-ink-muted">{label}</span> : null}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={
              label ? `${label}: ${formatReadable(value)}` : `Select date: ${formatReadable(value)}`
            }
            className="cobalt-control inline-flex min-h-[44px] items-center justify-between gap-2 rounded-full px-4 text-xs font-semibold text-ink focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{formatReadable(value)}</span>
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={8}
            className="cobalt-sheet z-50 w-72 rounded-lg p-3.5 shadow-xl focus:outline-none animate-cobalt-enter"
          >
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-panel"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="text-xs font-bold text-ink">{monthTitle}</span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-panel"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-semibold text-ink-muted">
              {WEEKDAYS.map((day) => (
                <span key={day} className="py-1">
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((cell, idx) => {
                if (!cell) return <span key={`empty-${idx}`} />;
                const isSelected = cell.iso === value;
                const isDisabled =
                  (Boolean(minDate) && cell.iso < (minDate as string)) ||
                  (Boolean(maxDate) && cell.iso > (maxDate as string));
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isDisabled}
                    aria-label={formatReadable(cell.iso)}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onValueChange(cell.iso);
                      setOpen(false);
                    }}
                    className={cn(
                      'inline-flex h-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors',
                      isSelected
                        ? 'cobalt-tab-active'
                        : 'text-ink hover:bg-panel disabled:opacity-35',
                    )}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
