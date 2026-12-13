import rateLimit from 'express-rate-limit';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { RateLimitError } from '../errors/app-error';
import type { AuthRateLimiterMiddleware } from './middlewares.contracts';

export interface AuthRateLimiterOptions {
  windowMs?: number;
  max?: number;
}

export function createAuthRateLimiter(options?: AuthRateLimiterOptions): AuthRateLimiterMiddleware {
  return rateLimit({
    windowMs: options?.windowMs ?? env.RATE_LIMIT_WINDOW_MS,
    limit: options?.max ?? env.RATE_LIMIT_AUTH_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req: Request, _res: Response, next: NextFunction) => {
      next(
        new RateLimitError(
          'Demasiadas solicitudes de autenticación. Intenta nuevamente más tarde.',
        ),
      );
    },
  });
}

export const authRateLimiter: AuthRateLimiterMiddleware = createAuthRateLimiter();
