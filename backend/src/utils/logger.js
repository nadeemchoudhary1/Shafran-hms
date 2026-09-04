import pino from 'pino';
import { env } from '../config/env.js';

// pino-http's default request/response serializers log the FULL headers
// object — without this, every request line included a live
// `Authorization: Bearer <JWT>` and the raw refresh-token cookie in
// plaintext (confirmed present in this project's own dev logs). §21 of
// the Step 15 security hardening pass: "Never log: access tokens,
// refresh tokens". Redaction is applied at the base logger so it covers
// both pino-http's auto-generated req/res log lines and any manual
// `logger.info({ req }, ...)`-style call that might include headers.
// Exported (in addition to being used below) purely so
// test/security-hardening.test.js can verify this exact configuration
// against a captured stream, rather than a hand-copied duplicate that
// could silently drift out of sync with the real one.
export const redactConfigForTest = {
  paths: [
    'req.headers.authorization',
    'req.headers.cookie',
    'res.headers["set-cookie"]',
    // Defense in depth for any ad-hoc call site that logs a body
    // containing one of these field names directly.
    '*.password',
    '*.passwordHash',
    '*.tempPassword',
    '*.pin',
    '*.token',
    '*.accessToken',
    '*.refreshToken',
  ],
  censor: '[redacted]',
};

export const logger = pino({
  level: env.isProduction ? 'info' : 'debug',
  redact: redactConfigForTest,
});
