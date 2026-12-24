import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/authenticate.middleware';
import {
  createAuthRateLimiter,
  type AuthRateLimiterOptions,
} from '../../shared/middlewares/rate-limiter.middleware';
import { validateRequest } from '../../shared/middlewares/validate-request.middleware';
import { asyncHandler } from '../../shared/utils/async-handler';
import { AuthController } from './auth.controller';
import { AuthRepository } from './auth.repository';
import { loginBodySchema, registerBodySchema } from './auth.schemas';
import { AuthService } from './auth.service';

/**
 * Rutas del módulo Auth:
 * - POST /api/v1/auth/register (registerRateLimiter + validateRequest -> register)
 * - POST /api/v1/auth/login    (loginRateLimiter + validateRequest -> login)
 * - GET  /api/v1/auth/me       (authenticate -> me)
 *
 * Cada endpoint público de autenticación tiene su propio rate limiter dedicado.
 */
export function createAuthRouter(rateLimitOptions?: AuthRateLimiterOptions): Router {
  const router = Router();
  const registerRateLimiter = createAuthRateLimiter(rateLimitOptions);
  const loginRateLimiter = createAuthRateLimiter(rateLimitOptions);
  const authRepository = new AuthRepository();
  const authService = new AuthService(authRepository);
  const authController = new AuthController(authService);

  router.post(
    '/register',
    registerRateLimiter,
    validateRequest({ body: registerBodySchema }),
    asyncHandler(authController.register),
  );

  router.post(
    '/login',
    loginRateLimiter,
    validateRequest({ body: loginBodySchema }),
    asyncHandler(authController.login),
  );

  router.get('/me', authenticate, asyncHandler(authController.me));

  return router;
}
