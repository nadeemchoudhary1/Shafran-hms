import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/ApiResponse.js';
import { ApiError } from '../utils/ApiError.js';

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let statusCode = 500;
  let message = 'Internal server error';
  let errors;
  let data;
  // Stable, language-neutral code for the frontend to localize (§ i18n
  // backend error-code strategy) — additive only, `message` above stays
  // the authoritative English fallback for any consumer not using it.
  let errorCode = 'INTERNAL_ERROR';
  let params;

  if (err instanceof ApiError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
    data = err.data;
    // Falls back to a generic per-status code when a specific throw site
    // hasn't been given one yet — never leaves errorCode undefined, so
    // the frontend always has something stable to translate.
    errorCode = err.errorCode || `HTTP_${statusCode}`;
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    errorCode = 'VALIDATION_ERROR';
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for field "${err.path}"`;
    errorCode = 'INVALID_FIELD_VALUE';
    params = { field: err.path };
  } else if (err.code === 11000) {
    statusCode = 409;
    message = 'Duplicate value for a unique field';
    errors = Object.keys(err.keyPattern || {}).map((field) => ({ field, message: 'Already exists' }));
    errorCode = 'DUPLICATE_VALUE';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body too large';
    errorCode = 'REQUEST_TOO_LARGE';
  } else if (err instanceof multer.MulterError) {
    statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the maximum allowed size' : 'File upload error';
    errorCode = err.code === 'LIMIT_FILE_SIZE' ? 'FILE_TOO_LARGE' : 'FILE_UPLOAD_ERROR';
  } else if (err instanceof SyntaxError && 'body' in err) {
    statusCode = 400;
    message = 'Malformed JSON body';
    errorCode = 'MALFORMED_JSON';
  } else {
    errorCode = `HTTP_${statusCode}`;
  }

  logger.error({ err: err.message, stack: err.stack, statusCode, path: req.originalUrl }, 'Request error');

  sendError(res, {
    statusCode,
    message,
    errors,
    data,
    errorCode,
    params,
    ...(env.isProduction ? {} : { stack: err.stack }),
  });
};
