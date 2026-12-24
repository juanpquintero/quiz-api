import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error';
import type { Role } from '../types/common.types';
import type { AuthorizeRolesMiddlewareFactory } from './middlewares.contracts';

export const authorizeRoles: AuthorizeRolesMiddlewareFactory = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Autenticación requerida', 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('No tienes permisos para realizar esta acción', 'FORBIDDEN_ROLE'));
      return;
    }

    next();
  };
};
