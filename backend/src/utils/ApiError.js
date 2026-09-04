export class ApiError extends Error {
  constructor(statusCode, message, errors, data) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    // Extra structured payload for a non-validation error the client needs
    // to act on — e.g. the duplicate-patient candidate on a 409.
    this.data = data;
    Error.captureStackTrace(this, this.constructor);
  }
}
