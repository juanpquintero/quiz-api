import type { NextFunction, Request, Response } from 'express';
import { AuthRepository } from '../../modules/auth/auth.repository';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error';
import { asyncHandler } from '../utils/async-handler';
import { verifyAccessToken } from '../utils/security.contracts';
import type { AuthenticateMiddleware } from './middlewares.contracts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const authRepository = new AuthRepository();

/**
 * Valida el JWT y revalida en base de datos (a través del repositorio) que el usuario exista
 * y que tanto el usuario como su institución permanezcan activos.
 * - `401 UNAUTHORIZED` si el usuario no existe.
 * - `403 ACCOUNT_OR_INSTITUTION_INACTIVE` si el usuario o la institución están inactivos.
 *
 * Adjunta la cuenta cargada en `req.authAccount` para que los servicios downstream puedan
 * reutilizarla sin volver a consultar la BD.
 */
export const authenticate: AuthenticateMiddleware = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.header('authorization');
    if (!authHeader) {
      throw new UnauthorizedError('Token de autenticación requerido', 'UNAUTHORIZED');
    }

    const [scheme, token, ...rest] = authHeader.trim().split(/\s+/);
    if (scheme !== 'Bearer' || !token || rest.length > 0) {
      throw new UnauthorizedError('Formato de cabecera Authorization inválido', 'UNAUTHORIZED');
    }

    const payload = verifyAccessToken(token);

    if (!UUID_REGEX.test(payload.sub)) {
      throw new UnauthorizedError('Token con claims inválidos', 'UNAUTHORIZED');
    }

    const user = await authRepository.findUserWithInstitutionById(payload.sub);

    if (!user) {
      throw new UnauthorizedError('Usuario no encontrado', 'UNAUTHORIZED');
    }

    if (!user.isActive || !user.institution.isActive) {
      throw new ForbiddenError(
        'La cuenta o la institución se encuentra inactiva',
        'ACCOUNT_OR_INSTITUTION_INACTIVE',
      );
    }

    req.user = {
      userId: user.id,
      role: user.role,
      institutionId: user.institutionId,
    };
    req.authAccount = user;

    next();
  },
);
