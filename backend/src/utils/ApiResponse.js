export const sendSuccess = (res, { statusCode = 200, data = {} } = {}) =>
  res.status(statusCode).json({ success: true, data });

export const sendError = (res, { statusCode = 500, message = 'Something went wrong', errors, data, stack } = {}) =>
  res.status(statusCode).json({
    success: false,
    message,
    ...(errors ? { errors } : {}),
    ...(data !== undefined ? { data } : {}),
    ...(stack ? { stack } : {}),
  });
