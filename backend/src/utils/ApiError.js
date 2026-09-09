export class ApiError extends Error {
  // `errorCode` is optional and additive (§ i18n backend error-code
  // strategy) — a stable, language-neutral identifier (e.g.
  // 'INVALID_CREDENTIALS') the frontend can map to a localized string via
  // `t('errors.' + errorCode)`. `message` remains the authoritative
  // English text for any consumer that doesn't localize (existing
  // frontend fallback, logs, API clients outside this app) — never
  // removed or made conditional on errorCode being set.
  constructor(statusCode, message, errors, data, errorCode) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    // Extra structured payload for a non-validation error the client needs
    // to act on — e.g. the duplicate-patient candidate on a 409.
    this.data = data;
    this.errorCode = errorCode;
    Error.captureStackTrace(this, this.constructor);
  }
}
