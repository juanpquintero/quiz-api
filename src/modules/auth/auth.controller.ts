import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/app-error';
import type { IAuthService, LoginInput, RegisterInstitutionAdminInput } from './auth.types';

/**
 * Adaptador HTTP para /api/v1/auth.
 * Prohibido contener lógica de negocio o llamadas directas a Prisma.
 */
export class AuthController {
  constructor(private readonly _authService: IAuthService) {}

  public register = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as RegisterInstitutionAdminInput;
    const data = await this._authService.registerInstitutionAdmin(input);
    res.status(201).json({
      success: true,
      data,
    });
  };

  public login = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const input = req.body as LoginInput;
    const data = await this._authService.login(input);
    res.status(200).json({
      success: true,
      data,
    });
  };

  public me = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Autenticación requerida', 'UNAUTHORIZED');
    }
    const data = await this._authService.getProfile(req.user.userId, req.authAccount);
    res.status(200).json({
      success: true,
      data,
    });
  };
}
