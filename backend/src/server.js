import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { logger } from './utils/logger.js';

let server;

const start = async () => {
  try {
    await connectDB();
  } catch (err) {
    logger.error('Could not connect to MongoDB, shutting down');
    process.exit(1);
  }

  server = app.listen(env.port, () => {
    logger.info(`Shafran HMS API listening on port ${env.port} [${env.nodeEnv}]`);
  });
};

const shutdown = async (signal) => {
  logger.info(`${signal} received, shutting down gracefully`);

  if (server) {
    server.close(async () => {
      await disconnectDB();
      logger.info('Shutdown complete');
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }

  // Force-exit if shutdown hangs.
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});

start();
