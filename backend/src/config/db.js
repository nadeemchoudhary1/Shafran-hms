import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';
import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
// NOT using mongoose.set('sanitizeFilter', true): it treats any
// server-constructed operator object (e.g. { $gte, $lte } for a date
// range, { $in } for a batch lookup) as untrusted unless individually
// wrapped in mongoose.trusted(), which broke legitimate range/$in queries
// built from already-validated input. Injection protection is handled
// upstream instead — express-mongo-sanitize strips any `$`/`.`-prefixed
// key from req.body/query/params before a request reaches a service, and
// every field is additionally type/shape-checked by zod — so no
// attacker-controlled value can reach a query builder as a raw operator
// object in the first place.

export const connectDB = async () => {
  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('error', (err) => logger.error({ err: err.message }, 'MongoDB connection error'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));

  try {
    await mongoose.connect(env.mongodbUri, { serverSelectionTimeoutMS: 10_000 });
  } catch (err) {
    logger.error({ err: err.message }, 'Initial MongoDB connection failed');
    throw err;
  }
};

export const disconnectDB = async () => {
  await mongoose.connection.close();
};

export const getDbState = () => mongoose.connection.readyState;
