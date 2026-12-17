/**
 * @file Accessible Cobalt Glass slide-up BottomSheet built with Radix Dialog.
 */
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactElement, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from './icon-button';

export interface BottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Mobile bottom sheet modal with frosted backdrop, drag handle, and accessible close control.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: BottomSheetProps): ReactElement {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="cobalt-scrim fixed inset-0 z-40" />
        <RadixDialog.Content
          className={cn(
            'cobalt-sheet safe-bottom fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88vh] w-full max-w-md flex-col rounded-t-card px-page-margin pt-3 focus:outline-none animate-cobalt-enter',
            className,
          )}
        >
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-track" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3 pb-3">
            <div className="min-w-0">
              <RadixDialog.Title className="font-display text-lg font-bold tracking-tight text-ink">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="mt-0.5 text-xs text-ink-muted">
                  {description}
                </RadixDialog.Description>
              ) : (
                <RadixDialog.Description className="sr-only">{title}</RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close asChild>
              <IconButton
                aria-label="Close sheet"
                variant="ghost"
                icon={<X className="h-5 w-5" aria-hidden="true" />}
              />
            </RadixDialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto pb-4">{children}</div>
          {footer ? <div className="border-t border-panel-border pt-3">{footer}</div> : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
