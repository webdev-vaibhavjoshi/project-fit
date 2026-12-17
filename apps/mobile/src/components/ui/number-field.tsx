/**
 * @file Numeric input field with unit label and optional 44px stepper controls.
 */
import { forwardRef, useId, type InputHTMLAttributes, type ReactElement } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface NumberFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange'
> {
  label?: string;
  unit?: string;
  value: number | string;
  onValueChange?: (value: string) => void;
  step?: number;
  min?: number;
  max?: number;
  showSteppers?: boolean;
  error?: string;
  aiHighlighted?: boolean;
}

/**
 * Numeric input field with tabular numerals, unit suffix, and optional increment/decrement steppers.
 */
export const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(function NumberField(
  {
    label,
    unit,
    value,
    onValueChange,
    step = 1,
    min,
    max,
    showSteppers = false,
    error,
    aiHighlighted = false,
    id,
    className,
    ...props
  },
  ref,
): ReactElement {
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const adjust = (delta: number): void => {
    const current = Number(value) || 0;
    let next = Math.round((current + delta) * 1000) / 1000;
    if (typeof min === 'number') next = Math.max(min, next);
    if (typeof max === 'number') next = Math.min(max, next);
    onValueChange?.(String(next));
  };

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={fieldId} className="text-xs font-semibold text-ink-muted">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          'cobalt-panel flex min-h-[46px] items-center gap-1.5 rounded-DEFAULT px-2.5 focus-within:border-primary',
          aiHighlighted && 'ring-2 ring-primary/50',
          error && 'border-danger ring-2 ring-danger/30',
        )}
      >
        {showSteppers ? (
          <button
            type="button"
            aria-label={`Decrease ${label ?? 'value'}`}
            onClick={() => adjust(-step)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-panel active:scale-95"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
        <input
          ref={ref}
          id={fieldId}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onValueChange?.(e.target.value)}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-w-0 flex-1 bg-transparent py-2.5 text-sm font-semibold tabular-nums text-ink focus:outline-none',
            showSteppers && 'text-center',
            className,
          )}
          {...props}
        />
        {unit ? (
          <span className="shrink-0 pr-1 text-xs font-medium text-ink-muted">{unit}</span>
        ) : null}
        {showSteppers ? (
          <button
            type="button"
            aria-label={`Increase ${label ?? 'value'}`}
            onClick={() => adjust(step)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-panel active:scale-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
});
