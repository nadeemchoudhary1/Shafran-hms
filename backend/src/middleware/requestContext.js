import { runWithRequestContext } from '../utils/requestContext.js';

/**
 * Captures request-scoped metadata (requestId from pino-http's req.id,
 * ip, userAgent) into AsyncLocalStorage so auditService can enrich a log
 * entry written deep inside a service call, without every service
 * function needing a `req` parameter. Must run after pinoHttp (needs
 * req.id) and before the routes.
 */
export const requestContext = (req, res, next) => {
  runWithRequestContext(
    {
      requestId: req.id,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    },
    next,
  );
};
