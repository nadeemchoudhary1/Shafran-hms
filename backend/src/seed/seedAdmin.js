import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { hashPassword } from '../utils/password.js';
import { seedReferenceData } from './seedReferenceData.js';
import { logger } from '../utils/logger.js';

const MIN_PASSWORD_LENGTH = 10;

export const seedAdmin = async () => {
  if (!env.admin.email || !env.admin.password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment to run this seed');
  }
  if (env.admin.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  // Reference data (roles/permissions) must exist before an admin user can
  // have its effective permissions resolved.
  await seedReferenceData();

  const normalizedEmail = env.admin.email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    logger.info('Admin user already exists, skipping creation');
    return existing;
  }

  const passwordHash = await hashPassword(env.admin.password);
  const admin = await User.create({
    name: env.admin.name,
    email: normalizedEmail,
    role: 'admin',
    staffStatus: 'Active',
    isActive: true,
    passwordHash,
    initials: env.admin.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join(''),
  });

  // Never log the password, only that the account was created.
  logger.info({ userId: String(admin._id), email: admin.email }, 'Admin user created');
  return admin;
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedAdmin)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Admin seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Admin seed failed');
      process.exit(1);
    });
}
