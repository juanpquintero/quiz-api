import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/app-error';
import { verifyAccessToken } from '../utils/security.contracts';
import type { AuthenticateMiddleware } from './middlewares.contracts';

export const authenticate: AuthenticateMiddleware = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  const authHeader = req.header('authorization');
  if (!authHeader) {
    next(new UnauthorizedError('Token de autenticación requerido', 'UNAUTHORIZED'));
    return;
  }

  const [scheme, token, ...rest] = authHeader.trim().split(/\s+/);
  if (scheme !== 'Bearer' || !token || rest.length > 0) {
    next(new UnauthorizedError('Formato de cabecera Authorization inválido', 'UNAUTHORIZED'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      userId: payload.sub,
      role: payload.role,
      institutionId: payload.institutionId,
    };
    next();
  } catch (error) {
    next(error);
  }
};
