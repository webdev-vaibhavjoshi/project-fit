/**
 * @file Typed application error class and canonical error codes shared by mobile and API.
 */

export const ErrorCode = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  REFRESH_REUSE_DETECTED: 'REFRESH_REUSE_DETECTED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  OTP_INVALID: 'OTP_INVALID',
  OTP_EXPIRED: 'OTP_EXPIRED',
  OTP_LOCKED: 'OTP_LOCKED',
  AI_MISSING_KEY: 'AI_MISSING_KEY',
  AI_RATE_LIMITED: 'AI_RATE_LIMITED',
  AI_FAILED: 'AI_FAILED',
  AI_IMPLAUSIBLE_NUTRITION: 'AI_IMPLAUSIBLE_NUTRITION',
  OFFLINE: 'OFFLINE',
  STORAGE_ERROR: 'STORAGE_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCodeType = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * Structured error carrying a stable domain code, HTTP status, and retry hint.
 */
export class AppError extends Error {
  public readonly code: ErrorCodeType;
  public readonly httpStatus: number;
  public readonly retryable: boolean;
  public readonly details?: Record<string, unknown>;

  constructor(opts: {
    code: ErrorCodeType;
    message: string;
    httpStatus?: number;
    retryable?: boolean;
    details?: Record<string, unknown>;
    cause?: unknown;
  }) {
    super(opts.message, { cause: opts.cause });
    this.name = 'AppError';
    this.code = opts.code;
    this.httpStatus = opts.httpStatus ?? 400;
    this.retryable = opts.retryable ?? false;
    this.details = opts.details;
  }
}

/**
 * Convert an unknown thrown value into a normalized AppError without swallowing context.
 */
export function toAppError(err: unknown, fallbackMessage = 'Unexpected error'): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof Error) {
    return new AppError({
      code: ErrorCode.INTERNAL_ERROR,
      message: err.message || fallbackMessage,
      httpStatus: 500,
      cause: err,
    });
  }
  return new AppError({
    code: ErrorCode.INTERNAL_ERROR,
    message: fallbackMessage,
    httpStatus: 500,
    cause: err,
  });
}
