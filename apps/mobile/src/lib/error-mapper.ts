/**
 * @file Centralized AppError-to-UI message mapper per architecture conventions.
 */
import { ErrorCode, toAppError } from '@nutritrack/shared';

export interface UiErrorMessage {
  title: string;
  description: string;
  retryable: boolean;
}

const CODE_COPY: Partial<Record<string, UiErrorMessage>> = {
  [ErrorCode.UNAUTHORIZED]: {
    title: 'Session expired',
    description: 'Sign in again to resume syncing your account.',
    retryable: false,
  },
  [ErrorCode.RATE_LIMITED]: {
    title: 'Rate limit reached',
    description: 'Too many requests in a short window. Try again shortly.',
    retryable: true,
  },
  [ErrorCode.AI_RATE_LIMITED]: {
    title: 'Gemini limit reached',
    description: 'Free-tier quota reached. Log manually or retry in a minute.',
    retryable: true,
  },
  [ErrorCode.AI_FAILED]: {
    title: "Couldn't estimate meal",
    description: 'Adjust the meal description or enter nutrition manually.',
    retryable: true,
  },
  [ErrorCode.AI_MISSING_KEY]: {
    title: 'Gemini API key needed',
    description: 'Add your Google AI Studio key in Settings -> Smart Log.',
    retryable: false,
  },
  [ErrorCode.AI_IMPLAUSIBLE_NUTRITION]: {
    title: 'Nutrition check failed',
    description: 'Estimated macros did not match calories. Review or enter manually.',
    retryable: true,
  },
  [ErrorCode.OFFLINE]: {
    title: 'You are offline',
    description: 'Changes are saved locally and will sync when back online.',
    retryable: true,
  },
  [ErrorCode.OTP_INVALID]: {
    title: 'Invalid verification code',
    description: 'Check the 6-digit code from your email and try again.',
    retryable: true,
  },
  [ErrorCode.OTP_EXPIRED]: {
    title: 'Code expired',
    description: 'Request a fresh verification code to continue.',
    retryable: true,
  },
};

/**
 * Convert an unknown thrown value into user-facing copy without exposing internals.
 */
export function mapErrorToUi(error: unknown): UiErrorMessage {
  const appErr = toAppError(error);
  const mapped = CODE_COPY[appErr.code];
  if (mapped) return mapped;
  return {
    title: appErr.httpStatus >= 500 ? 'Something went wrong' : 'Action needed',
    description: appErr.message,
    retryable: appErr.retryable,
  };
}
