import type { InstitutionEntity } from '../auth/auth.types';

/**
 * DTO de detalle institucional para GET /api/v1/institutions/me.
 */
export interface InstitutionDetailDTO {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  createdAt: string;
}

export interface IInstitutionRepository {
  findById(institutionId: string): Promise<InstitutionEntity | null>;
}

export interface IInstitutionService {
  getMyInstitution(
    institutionId: string,
    preloadedInstitution?: InstitutionEntity,
  ): Promise<InstitutionDetailDTO>;
}
