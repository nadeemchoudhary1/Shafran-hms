import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { Permission } from '../models/Permission.js';
import { Role } from '../models/Role.js';
import { PERMISSIONS, ROLE_KEYS, ROLE_LABELS, ROLE_DEFAULT_PERMISSIONS } from '../config/permissionCatalog.js';
import { logger } from '../utils/logger.js';

export const seedReferenceData = async () => {
  await Promise.all(
    PERMISSIONS.map((p) =>
      Permission.findOneAndUpdate({ key: p.key }, p, { upsert: true, new: true, setDefaultsOnInsert: true }),
    ),
  );

  await Promise.all(
    ROLE_KEYS.map((key) =>
      Role.findOneAndUpdate(
        { key },
        {
          key,
          label: ROLE_LABELS[key],
          defaultPermissions: ROLE_DEFAULT_PERMISSIONS[key] || [],
          protected: key === 'admin',
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ),
    ),
  );

  logger.info(`Seeded ${PERMISSIONS.length} permissions and ${ROLE_KEYS.length} roles`);
};

const isMainModule = import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(seedReferenceData)
    .then(() => disconnectDB())
    .then(() => {
      logger.info('Reference data seed complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error({ err: err.message }, 'Reference data seed failed');
      process.exit(1);
    });
}
