import type { AuthenticatedUser } from './common.types';

declare global {
  namespace Express {
    interface Request {
      id?: string;
      user?: AuthenticatedUser;
    }
  }
}

export {};
