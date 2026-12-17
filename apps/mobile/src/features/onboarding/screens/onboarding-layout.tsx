/**
 * @file Shared Cobalt Glass step chrome (`Step N of 12`, Required/Optional label, ProgressBar).
 */
import { ArrowLeft } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { PageShell } from '../../../components/layout';
import { IconButton, ProgressBar } from '../../../components/ui';

export interface OnboardingLayoutProps {
  step: number;
  totalSteps?: number;
  required: boolean;
  onBack?: () => void;
  onSkip?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Framed onboarding step layout mirroring `screen-designs/3.*_light/code.html`.
 */
export function OnboardingStepLayout({
  step,
  totalSteps = 12,
  required,
  onBack,
  onSkip,
  children,
  footer,
}: OnboardingLayoutProps): ReactElement {
  return (
    <PageShell className="flex flex-col justify-between gap-5">
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {onBack ? (
            <IconButton
              aria-label="Back"
              onClick={onBack}
              icon={<ArrowLeft className="h-5 w-5" aria-hidden="true" />}
            />
          ) : (
            <span className="h-11 w-11 shrink-0" />
          )}
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-muted">
                Step {step} of {totalSteps}
              </span>
              <span className="font-semibold text-primary">
                {required ? 'Required' : 'Optional'}
              </span>
            </div>
            <ProgressBar
              value={step}
              max={totalSteps}
              ariaLabel={`Step ${step} of ${totalSteps}`}
            />
          </div>
          {!required && onSkip ? (
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] shrink-0 px-2 text-xs font-semibold text-primary underline underline-offset-2"
            >
              Skip
            </button>
          ) : null}
        </div>
        {children}
      </div>
      {footer ? <div className="flex flex-col gap-2.5 pt-2">{footer}</div> : null}
    </PageShell>
  );
}
