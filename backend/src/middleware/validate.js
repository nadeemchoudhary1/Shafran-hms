import { ApiError } from '../utils/ApiError.js';

/**
 * Reusable validation middleware factory. Each module's own validation.js
 * builds zod schemas and passes them here — this is the foundation only,
 * no module-specific schemas live in this file.
 *
 * Usage: router.post('/', validate({ body: createPatientSchema }), controller.create)
 */
export const validate = (schemas = {}) => (req, res, next) => {
  const fieldErrors = [];

  for (const key of ['body', 'query', 'params']) {
    const schema = schemas[key];
    if (!schema) continue;

    const result = schema.safeParse(req[key]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        fieldErrors.push({ field: `${key}.${issue.path.join('.')}`, message: issue.message });
      }
    } else {
      req[key] = result.data;
    }
  }

  if (fieldErrors.length > 0) {
    // Field-level `message` strings above stay zod's own English text —
    // out of scope for this pass (hundreds of per-schema custom messages
    // across the codebase). Only the top-level summary message gets a
    // stable errorCode; per-field messages still fall back to English on
    // the frontend, same as before.
    return next(new ApiError(400, 'Validation failed', fieldErrors, undefined, 'VALIDATION_ERROR'));
  }

  next();
};
