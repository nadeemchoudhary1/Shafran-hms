export const sendSuccess = (res, { statusCode = 200, data = {} } = {}) =>
  res.status(statusCode).json({ success: true, data });

// `errorCode`/`params` are additive (§ i18n) — existing consumers that
// only read `message`/`errors` are unaffected; a frontend that wants a
// localized message can prefer `errorCode` (+ `params` for
// interpolation) when present and fall back to `message` otherwise.
export const sendError = (res, { statusCode = 500, message = 'Something went wrong', errors, data, errorCode, params, stack } = {}) =>
  res.status(statusCode).json({
    success: false,
    message,
    ...(errorCode ? { errorCode } : {}),
    ...(params ? { params } : {}),
    ...(errors ? { errors } : {}),
    ...(data !== undefined ? { data } : {}),
    ...(stack ? { stack } : {}),
  });
