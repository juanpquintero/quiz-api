import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/app-error';
import type { IInstitutionService } from './institutions.types';

export class InstitutionController {
  constructor(private readonly _institutionService: IInstitutionService) {}

  public getMe = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Autenticación requerida', 'UNAUTHORIZED');
    }

    const data = await this._institutionService.getMyInstitution(
      req.user.institutionId,
      req.authAccount?.institution,
    );
    res.status(200).json({
      success: true,
      data,
    });
  };
}
