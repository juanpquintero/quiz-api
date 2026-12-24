import type { Role } from '../../shared/types/common.types';

/**
 * Entidades mínimas del dominio Auth (desacopladas de Prisma).
 */
export interface InstitutionEntity {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserEntity {
  id: string;
  institutionId: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithInstitutionEntity extends UserEntity {
  institution: InstitutionEntity;
}

/**
 * Inputs de casos de uso Auth.
 */
export interface RegisterInstitutionAdminInput {
  institutionName: string;
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

/**
 * DTOs públicos de respuesta Auth.
 */
export interface UserAuthDTO {
  id: string;
  name: string;
  email: string;
  role: Role;
  institutionId: string;
}

export interface InstitutionSummaryDTO {
  id: string;
  name: string;
  slug: string;
}

export interface RegisterResponseDTO {
  accessToken: string;
  institution: InstitutionSummaryDTO;
  user: UserAuthDTO;
}

export interface LoginResponseDTO {
  accessToken: string;
  user: UserAuthDTO;
}

/**
 * Contratos de Repositorio y Servicio para Auth.
 */
export interface CreateInstitutionWithAdminParams {
  institutionName: string;
  institutionSlug: string;
  adminName: string;
  adminEmail: string;
  passwordHash: string;
}

export interface IAuthRepository {
  findUserByEmail(normalizedEmail: string): Promise<UserEntity | null>;
  findInstitutionBySlug(slug: string): Promise<InstitutionEntity | null>;
  findUserWithInstitutionByEmail(
    normalizedEmail: string,
  ): Promise<UserWithInstitutionEntity | null>;
  findUserWithInstitutionById(userId: string): Promise<UserWithInstitutionEntity | null>;
  createInstitutionWithAdmin(
    params: CreateInstitutionWithAdminParams,
  ): Promise<{ institution: InstitutionEntity; adminUser: UserEntity }>;
}

export interface IAuthService {
  registerInstitutionAdmin(input: RegisterInstitutionAdminInput): Promise<RegisterResponseDTO>;
  login(input: LoginInput): Promise<LoginResponseDTO>;
  getProfile(userId: string, preloadedAccount?: UserWithInstitutionEntity): Promise<UserAuthDTO>;
}
