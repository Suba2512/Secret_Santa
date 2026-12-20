/**
 * Centralised, user-safe error handling.
 * Never surfaces stack traces, raw provider errors, HTTP debug data, or internal identifiers.
 */

export class SafeError extends Error {
  readonly code: string;
  readonly fieldErrors: Record<string, string>;
  readonly status?: number;
  readonly recoverable: boolean;

  constructor(
    code: string,
    message: string,
    options?: {
      fieldErrors?: Record<string, string>;
      status?: number;
      recoverable?: boolean;
    },
  ) {
    super(message);
    this.name = 'SafeError';
    this.code = code;
    this.fieldErrors = options?.fieldErrors ?? {};
    this.status = options?.status;
    this.recoverable = options?.recoverable ?? true;
  }
}

const KNOWN_CODE_MESSAGES: Record<string, string> = {
  OFFLINE:
    "No connection to the kingdom. Your changes are safe on this device. We'll reconnect when the network returns.",
  TIMEOUT: 'The connection is taking longer than expected. Please try again.',
  UNAUTHORIZED: 'Your session has ended. Please sign in again to continue.',
  FORBIDDEN: "You don't have permission to open that chamber.",
  NOT_FOUND: "We couldn't find what you were looking for.",
  SERVICE_UNAVAILABLE:
    'Our magical delivery service is temporarily unavailable. Please try again shortly.',
  INVALID_CREDENTIALS: 'That email or password does not match our ledger.',
  EMAIL_EXISTS: 'An account with this email is already registered.',
  EMAIL_UNVERIFIED: 'Please verify your email address before signing in.',
  EXPIRED_CODE: 'That verification code has expired. Request a new one to continue.',
  INVALID_CODE: 'That code does not look right. Double-check your email and try again.',
  NOT_ENOUGH_PARTICIPANTS:
    'At least three guests are needed before the Secret Santa circle can be woven.',
  IMPOSSIBLE_EXCLUSIONS:
    'Those restrictions leave someone without a valid match. Relax an exclusion and try again.',
  ALREADY_DRAWN: 'Assignments have already been sealed for this exchange.',
  EXCHANGE_COMPLETED: 'This exchange has already concluded.',
  EXCHANGE_CLOSED: 'This exchange is no longer accepting new guests.',
  EXCHANGE_FULL: 'This exchange has reached its guest limit.',
  ALREADY_JOINED: 'You are already part of this exchange.',
  INVALID_INVITE: 'No exchange matches that invitation code.',
  NO_ASSIGNMENT: 'This chamber unlocks once Secret Santa matching is complete.',
  DEDICATION_EXISTS: 'You have already sealed a song dedication for this exchange.',
  UNSUPPORTED_MUSIC_PROVIDER:
    "That music link isn't supported yet. Try Spotify, Apple Music, or YouTube.",
  INVALID_STATUS_TRANSITION: 'That gift stage cannot move directly to the selected step.',
  TOO_MANY_REQUESTS: 'Too many attempts right now. Pause a moment and try again.',
};

export function toSafeError(raw: unknown): SafeError {
  if (raw instanceof SafeError) {
    return raw;
  }

  // Handle Cognito-style error objects strictly by code/name without exposing raw messages.
  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as { name?: string; code?: string; status?: number };
    const code = obj.code ?? obj.name ?? '';

    switch (code) {
      case 'NotAuthorizedException':
      case 'UserNotFoundException':
        return new SafeError('INVALID_CREDENTIALS', KNOWN_CODE_MESSAGES.INVALID_CREDENTIALS, {
          status: 401,
        });
      case 'UsernameExistsException':
        return new SafeError('EMAIL_EXISTS', KNOWN_CODE_MESSAGES.EMAIL_EXISTS, {
          status: 409,
          fieldErrors: { email: 'Try signing in instead.' },
        });
      case 'UserNotConfirmedException':
        return new SafeError('EMAIL_UNVERIFIED', KNOWN_CODE_MESSAGES.EMAIL_UNVERIFIED, {
          status: 403,
        });
      case 'ExpiredCodeException':
        return new SafeError('EXPIRED_CODE', KNOWN_CODE_MESSAGES.EXPIRED_CODE, { status: 400 });
      case 'CodeMismatchException':
        return new SafeError('INVALID_CODE', KNOWN_CODE_MESSAGES.INVALID_CODE, { status: 400 });
      case 'LimitExceededException':
      case 'TooManyRequestsException':
        return new SafeError('TOO_MANY_REQUESTS', KNOWN_CODE_MESSAGES.TOO_MANY_REQUESTS, {
          status: 429,
        });
      case 'InvalidPasswordException':
        return new SafeError(
          'WEAK_PASSWORD',
          'Choose a stronger password with at least 8 characters, a number, and an uppercase letter.',
          {
            status: 400,
            fieldErrors: {
              password: 'Use 8+ characters with an uppercase letter and a number.',
            },
          },
        );
      case 'AbortError':
        return new SafeError('TIMEOUT', KNOWN_CODE_MESSAGES.TIMEOUT, { status: 408 });
      case 'NetworkError':
        return new SafeError('OFFLINE', KNOWN_CODE_MESSAGES.OFFLINE, { status: 0 });
    }

    if (code && KNOWN_CODE_MESSAGES[code]) {
      return new SafeError(code, KNOWN_CODE_MESSAGES[code], { status: obj.status });
    }
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return new SafeError('OFFLINE', KNOWN_CODE_MESSAGES.OFFLINE, { status: 0 });
  }

  return new SafeError('UNKNOWN', 'Something went wrong while opening this destination. Please try again.');
}

export function getSafeMessageByCode(code: string, fallback?: string): string {
  return (
    KNOWN_CODE_MESSAGES[code] ??
    fallback ??
    'Our magical delivery service is temporarily unavailable. Please try again shortly.'
  );
}
