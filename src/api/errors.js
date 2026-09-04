// Normalized error types every API call can throw — components branch on
// these instead of re-implementing status-code handling per call site
// (§7/§31). Messages are always the backend's own `message` (already
// written to be user-safe — see backend/README.md) or a generic
// fallback; never a raw stack trace.

export class ApiError extends Error {
  constructor({ status, message, errors, data }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    // Zod validation errors, when present, come back from the backend's
    // validate() middleware as an array of { field: "body.name", message }
    // — see fieldErrorMap() below to turn that into a { name: message }
    // map for binding directly to form fields.
    this.errors = errors
    this.data = data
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
    super('Could not reach the server. Check your connection and try again.')
    this.name = 'NetworkError'
    this.cause = cause
  }
}

export class TimeoutError extends Error {
  constructor() {
    super('The request took too long and was cancelled. Please try again.')
    this.name = 'TimeoutError'
  }
}

// One place to turn any thrown error into a message safe to show a user
// — never a raw stack trace or internal detail (§7/§30).
export const getErrorMessage = (err) => {
  if (err instanceof ApiError || err instanceof NetworkError || err instanceof TimeoutError) return err.message
  return 'Something went wrong. Please try again.'
}
