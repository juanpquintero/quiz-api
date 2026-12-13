import type {
  InstitutionEntity,
  InstitutionSummaryDTO,
  UserAuthDTO,
  UserEntity,
} from './auth.types';

/**
 * Mappers puros de Auth.
 * Invariante: jamás incluir passwordHash ni propiedades internas.
 */
export function toUserAuthDTO(user: UserEntity): UserAuthDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    institutionId: user.institutionId,
  };
}

export function toInstitutionSummaryDTO(institution: InstitutionEntity): InstitutionSummaryDTO {
  return {
    id: institution.id,
    name: institution.name,
    slug: institution.slug,
  };
}
