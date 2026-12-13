import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import pinoHttp from 'pino-http';
import { prisma } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { createAuthRouter } from './modules/auth/auth.routes';
import { createInstitutionsRouter } from './modules/institutions/institutions.routes';
import { createUsersRouter } from './modules/users/users.routes';
import { NotFoundError, ServiceUnavailableError } from './shared/errors/app-error';
import { errorHandler } from './shared/middlewares/error-handler.middleware';
import {
  createAuthRateLimiter,
  type AuthRateLimiterOptions,
} from './shared/middlewares/rate-limiter.middleware';
import { requestIdMiddleware } from './shared/middlewares/request-id.middleware';
import { asyncHandler } from './shared/utils/async-handler';

export interface CreateAppOptions {
  authRateLimit?: AuthRateLimiterOptions;
}

/**
 * Contrato de construcción de la aplicación Express (para reutilizar en server.ts y Supertest).
 */
export function createApp(options?: CreateAppOptions): Express {
  const app = express();

  app.use(requestIdMiddleware);
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => (typeof req.id === 'string' ? req.id : 'unknown'),
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(',').map((o) => o.trim()),
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.get(
    '/health',
    asyncHandler(async (_req, res) => {
      try {
        await prisma.$queryRaw`SELECT 1`;
      } catch {
        throw new ServiceUnavailableError('Base de datos no disponible');
      }

      res.status(200).json({
        success: true,
        data: {
          status: 'ok',
          database: 'up',
        },
      });
    }),
  );

  const authRateLimiter = createAuthRateLimiter(options?.authRateLimit);

  app.use('/api/v1/auth', createAuthRouter(authRateLimiter));
  app.use('/api/v1/institutions', createInstitutionsRouter());
  app.use('/api/v1/users', createUsersRouter());

  app.use((_req, _res, next) => {
    next(new NotFoundError('Ruta no encontrada'));
  });

  app.use(errorHandler);

  return app;
}
