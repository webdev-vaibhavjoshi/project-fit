/**
 * @file Form text input primitive with label, hint, error, and AI marker support.
 */
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  aiHighlighted?: boolean;
}

/**
 * Cobalt Glass text input with accessible label, error association, and >=44px height.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    leftAdornment,
    rightAdornment,
    aiHighlighted = false,
    id,
    className,
    ...props
  },
  ref,
): ReactElement {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descId = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={inputId} className="text-xs font-semibold text-ink-muted">
          {label}
        </label>
      ) : null}
      <div
        className={cn(
          'cobalt-panel flex min-h-[46px] items-center gap-2 rounded-DEFAULT px-3.5 transition-colors focus-within:border-primary',
          aiHighlighted && 'ring-2 ring-primary/50',
          error && 'border-danger ring-2 ring-danger/30',
        )}
      >
        {leftAdornment ? <span className="shrink-0 text-ink-muted">{leftAdornment}</span> : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={descId}
          className={cn(
            'min-w-0 flex-1 bg-transparent py-2.5 text-sm font-medium text-ink placeholder:text-ink-muted/70 focus:outline-none',
            className,
          )}
          {...props}
        />
        {rightAdornment ? <span className="shrink-0">{rightAdornment}</span> : null}
      </div>
      {error ? (
        <p id={`${inputId}-err`} className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
});
