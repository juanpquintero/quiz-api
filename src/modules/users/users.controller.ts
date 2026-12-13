import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/app-error';
import type { CreateUserInput, IUserService, ListUsersQuery } from './users.types';

export class UserController {
  constructor(private readonly _userService: IUserService) {}

  public create = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Autenticación requerida', 'UNAUTHORIZED');
    }

    const input = req.body as CreateUserInput;
    const data = await this._userService.createUser(req.user.institutionId, input);
    res.status(201).json({
      success: true,
      data,
    });
  };

  public list = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError('Autenticación requerida', 'UNAUTHORIZED');
    }

    const query = req.query as unknown as ListUsersQuery;
    const result = await this._userService.listUsers(req.user.institutionId, query);
    res.status(200).json({
      success: true,
      data: result.items,
      meta: result.meta,
    });
  };
}
