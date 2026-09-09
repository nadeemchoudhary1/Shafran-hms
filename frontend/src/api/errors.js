// Normalized error types every API call can throw — components branch on
// these instead of re-implementing status-code handling per call site
// (§7/§31). Messages are always the backend's own `message` (already
// written to be user-safe — see backend/README.md) or a generic
// fallback; never a raw stack trace.

import { translate } from '../i18n/I18nContext.jsx'

export class ApiError extends Error {
  constructor({ status, message, errors, data, errorCode, params }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    // Zod validation errors, when present, come back from the backend's
    // validate() middleware as an array of { field: "body.name", message }
    // — see fieldErrorMap() below to turn that into a { name: message }
    // map for binding directly to form fields.
    this.errors = errors
    this.data = data
    // Stable, language-neutral identifier from the backend (§ i18n) —
    // e.g. 'INVALID_CREDENTIALS', or a generic 'HTTP_404' fallback the
    // backend always supplies even when no specific code was set for
    // that throw site. `params` carries interpolation values (e.g.
    // { field: 'quantity' } for INVALID_FIELD_VALUE).
    this.errorCode = errorCode
    this.params = params
  }

  /** { field: message } map, with the body./query./params. prefix stripped. */
  fieldErrorMap() {
    if (!Array.isArray(this.errors)) return {}
    const map = {}
    for (const { field, message } of this.errors) {
      const key = field?.replace(/^(body|query|params)\./, '') || field
      if (key && !map[key]) map[key] = message
    }
    return map
  }

  get isValidation() { return this.status === 400 || this.status === 422 }
  get isUnauthorized() { return this.status === 401 }
  get isForbidden() { return this.status === 403 }
  get isNotFound() { return this.status === 404 }
  get isConflict() { return this.status === 409 }
  get isRateLimited() { return this.status === 429 }
}

export class NetworkError extends Error {
  constructor(cause) {
    super(translate('errors.network') || 'Could not reach the server. Check your connection and try again.')
    this.name = 'NetworkError'
    this.cause = cause
  }
}

export class TimeoutError extends Error {
  constructor() {
    super(translate('errors.timeout') || 'The request took too long and was cancelled. Please try again.')
    this.name = 'TimeoutError'
  }
}

// One place to turn any thrown error into a message safe to show a user
// — never a raw stack trace or internal detail (§7/§30). Localized: the
// backend always attaches a stable `errorCode` (a specific one, or a
// generic 'HTTP_<status>' fallback — see errorHandler.js) that gets
// translated into the caller's current language via the module-level
// `translate()` accessor, so no individual page has to thread `t`
// through error handling itself. Falls back to the backend's own raw
// `message` only if no locale entry exists for that code yet — every
// existing call site (getErrorMessage(err)) keeps working unchanged.
export const getErrorMessage = (err) => {
  if (err instanceof ApiError) {
    if (err.errorCode) {
      const localized = translate(`errors.${err.errorCode}`, err.params)
      if (localized) return localized
    }
    return err.message
  }
  if (err instanceof NetworkError || err instanceof TimeoutError) return err.message
  return translate('errors.unknown') || 'Something went wrong. Please try again.'
}
