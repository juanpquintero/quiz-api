import type { Server } from 'node:http';
import { createApp } from './app';
import { disconnectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';

/**
 * Punto de entrada HTTP: arranque del servidor y graceful shutdown.
 */
export function startServer(): Server {
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'quiz-api HTTP server listening');
  });

  const shutdown = (signal: NodeJS.Signals): void => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close((err) => {
      if (err) {
        logger.error({ err }, 'Error closing HTTP server');
        process.exit(1);
      }

      void disconnectDatabase()
        .then(() => {
          logger.info('Database disconnected cleanly');
          process.exit(0);
        })
        .catch((dbErr: unknown) => {
          logger.error({ err: dbErr }, 'Error disconnecting database');
          process.exit(1);
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  return server;
}

if (require.main === module) {
  startServer();
}
