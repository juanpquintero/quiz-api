import type {
  ManageableUserRole,
  PaginatedResult,
  PaginationQuery,
  Role,
} from '../../shared/types/common.types';
import type { UserEntity } from '../auth/auth.types';

/**
 * Inputs de casos de uso Users (operados exclusivamente por ADMIN).
 */
export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role: ManageableUserRole;
}

export interface ListUsersQuery extends PaginationQuery {
  role?: ManageableUserRole;
}

/**
 * DTO público de usuario en directorio (sin passwordHash).
 */
export interface UserPublicDTO {
  id: string;
  name: string;
  email: string;
  role: Role;
  institutionId: string;
  isActive: boolean;
  createdAt: string;
}

export interface CreateUserRecordParams {
  institutionId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: ManageableUserRole;
}

export interface FindUsersByInstitutionParams {
  institutionId: string;
  role?: ManageableUserRole;
  skip: number;
  take: number;
}

export interface IUserRepository {
  findByEmail(normalizedEmail: string): Promise<UserEntity | null>;
  create(params: CreateUserRecordParams): Promise<UserEntity>;
  findManyByInstitution(
    params: FindUsersByInstitutionParams,
  ): Promise<{ items: UserEntity[]; total: number }>;
}

export interface IUserService {
  createUser(adminInstitutionId: string, input: CreateUserInput): Promise<UserPublicDTO>;
  listUsers(
    adminInstitutionId: string,
    query: ListUsersQuery,
  ): Promise<PaginatedResult<UserPublicDTO>>;
}
