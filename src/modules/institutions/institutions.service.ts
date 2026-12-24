import { ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import type { InstitutionEntity } from '../auth/auth.types';
import { toInstitutionDetailDTO } from './institutions.mapper';
import type {
  IInstitutionRepository,
  IInstitutionService,
  InstitutionDetailDTO,
} from './institutions.types';

export class InstitutionService implements IInstitutionService {
  constructor(private readonly _institutionRepository: IInstitutionRepository) {}

  public async getMyInstitution(
    institutionId: string,
    preloadedInstitution?: InstitutionEntity,
  ): Promise<InstitutionDetailDTO> {
    const institution =
      preloadedInstitution ?? (await this._institutionRepository.findById(institutionId));

    if (!institution) {
      throw new NotFoundError('Institución no encontrada');
    }

    if (!institution.isActive) {
      throw new ForbiddenError(
        'La institución se encuentra inactiva',
        'ACCOUNT_OR_INSTITUTION_INACTIVE',
      );
    }

    return toInstitutionDetailDTO(institution);
  }
}
