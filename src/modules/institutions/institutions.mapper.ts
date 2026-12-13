import type { InstitutionEntity } from '../auth/auth.types';
import type { InstitutionDetailDTO } from './institutions.types';

export function toInstitutionDetailDTO(institution: InstitutionEntity): InstitutionDetailDTO {
  return {
    id: institution.id,
    name: institution.name,
    slug: institution.slug,
    isActive: institution.isActive,
    createdAt: institution.createdAt.toISOString(),
  };
}
