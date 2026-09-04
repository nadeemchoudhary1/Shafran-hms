import dotenv from 'dotenv';
import { parseDurationMs } from '../utils/parseDuration.js';

dotenv.config();

const required = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];

const missing = required.filter((key) => !process.env[key]);
if (missing.length > 0) {
  // eslint-disable-next-line no-console
  console.error(`Missing required environment variable(s): ${missing.join(', ')}`);
  process.exit(1);
}

const parseOrigins = (value) =>
  (value || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,

  mongodbUri: process.env.MONGODB_URI,

  clientOrigins: parseOrigins(process.env.CLIENT_URL) || [],

  requestBodyLimit: process.env.REQUEST_BODY_LIMIT || '1mb',

  rateLimit: {
    windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_MAX) || 300,
  },

  loginRateLimit: {
    windowMs: Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
  },

  // Deliberately separate from loginRateLimit (§20 of the Step 13 task
  // brief) — a legitimate admin doing a batch of role/permission/status
  // changes needs a much higher allowance than a login-guessing attempt,
  // but sensitive user-management actions still shouldn't share the
  // 300/15min general API limit.
  adminActionRateLimit: {
    windowMs: Number(process.env.ADMIN_ACTION_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: Number(process.env.ADMIN_ACTION_RATE_LIMIT_MAX) || 60,
  },

  jwt: {
    // Distinct secrets so rotating one doesn't force rotating the other.
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresInMs: parseDurationMs(process.env.JWT_REFRESH_EXPIRES_IN, 7 * 86_400_000),
  },

  // Failed-login account lockout (independent of the IP-based rate limiter).
  accountLockout: {
    maxAttempts: Number(process.env.ACCOUNT_LOCKOUT_MAX_ATTEMPTS) || 5,
    durationMs: parseDurationMs(process.env.ACCOUNT_LOCKOUT_DURATION, 15 * 60 * 1000),
  },

  admin: {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: process.env.ADMIN_NAME || 'System Administrator',
  },

  // Not in `required` above — most of the app (auth, patients,
  // appointments, consultations, lab) has nothing to do with file
  // storage. Firebase Admin SDK initialization is lazy (see
  // config/firebase.js) and fails clearly only when a route that
  // actually needs Storage is hit with these unset, per FILE-STORAGE.md.
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    // .env files can't hold real newlines in a single-line value, so the
    // private key is stored with literal "\n" escape sequences and
    // converted back to real newlines here.
    privateKey: process.env.FIREBASE_PRIVATE_KEY ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : undefined,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
  },

  radiologyFile: {
    maxSizeMb: Number(process.env.MAX_RADIOLOGY_FILE_SIZE_MB) || 10,
  },

  pharmacy: {
    nearExpiryDays: Number(process.env.PHARMACY_NEAR_EXPIRY_DAYS) || 90,
  },
};
