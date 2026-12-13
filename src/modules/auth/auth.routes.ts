import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/authenticate.middleware';
import type { AuthRateLimiterMiddleware } from '../../shared/middlewares/middlewares.contracts';
import { authRateLimiter as defaultAuthRateLimiter } from '../../shared/middlewares/rate-limiter.middleware';
import { validateRequest } from '../../shared/middlewares/validate-request.middleware';
import { asyncHandler } from '../../shared/utils/async-handler';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { loginBodySchema, registerBodySchema } from './auth.schemas';
import { AuthService } from './auth.service';

/**
 * Rutas del módulo Auth:
 * - POST /api/v1/auth/register (authRateLimiter + validateRequest -> register)
 * - POST /api/v1/auth/login    (authRateLimiter + validateRequest -> login)
 * - GET  /api/v1/auth/me       (authenticate -> me)
 */
export function createAuthRouter(
  rateLimiter: AuthRateLimiterMiddleware = defaultAuthRateLimiter,
): Router {
  const router = Router();
  const authRepository = new AuthRepository();
  const authService = new AuthService(authRepository);
  const authController = new AuthController(authService);

  router.post(
    '/register',
    rateLimiter,
    validateRequest({ body: registerBodySchema }),
    asyncHandler(authController.register),
  );

  router.post(
    '/login',
    rateLimiter,
    validateRequest({ body: loginBodySchema }),
    asyncHandler(authController.login),
  );

  router.get('/me', authenticate, asyncHandler(authController.me));

  return router;
}
