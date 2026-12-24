import type { UserWithInstitutionEntity } from '../../modules/auth/auth.types';
import type { AuthenticatedUser } from './common.types';

declare global {
  namespace Express {
    interface Request {
      id?: string;
      user?: AuthenticatedUser;
      authAccount?: UserWithInstitutionEntity;
    }
  }
}

export {};
