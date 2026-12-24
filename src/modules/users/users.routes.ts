import { Router } from 'express';
import { authenticate } from '../../shared/middlewares/authenticate.middleware';
import { authorizeRoles } from '../../shared/middlewares/authorize-roles.middleware';
import { validateRequest } from '../../shared/middlewares/validate-request.middleware';
import { asyncHandler } from '../../shared/utils/async-handler';
import { UserController } from './users.controller';
import { UserRepository } from './users.repository';
import { createUserBodySchema, listUsersQuerySchema } from './users.schemas';
import { UserService } from './users.service';

/**
 * Rutas del módulo Users (exclusivas para ADMIN):
 * - POST /api/v1/users (authenticate + authorizeRoles('ADMIN') + validateRequest -> create)
 * - GET  /api/v1/users (authenticate + authorizeRoles('ADMIN') + validateRequest -> list)
 */
export function createUsersRouter(): Router {
  const router = Router();
  const userRepository = new UserRepository();
  const userService = new UserService(userRepository);
  const userController = new UserController(userService);

  router.post(
    '/',
    authenticate,
    authorizeRoles('ADMIN'),
    validateRequest({ body: createUserBodySchema }),
    asyncHandler(userController.create),
  );

  router.get(
    '/',
    authenticate,
    authorizeRoles('ADMIN'),
    validateRequest({ query: listUsersQuerySchema }),
    asyncHandler(userController.list),
  );

  return router;
}
