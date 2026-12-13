import { ForbiddenError, NotFoundError } from '../../shared/errors/app-error';
import { toInstitutionDetailDTO } from './institutions.mapper';
import type {
  IInstitutionRepository,
  IInstitutionService,
  InstitutionDetailDTO,
} from './institutions.types';

export class InstitutionService implements IInstitutionService {
  constructor(private readonly _institutionRepository: IInstitutionRepository) {}

  public async getMyInstitution(institutionId: string): Promise<InstitutionDetailDTO> {
    const institution = await this._institutionRepository.findById(institutionId);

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
