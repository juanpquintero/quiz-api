import { prisma } from '../../config/database';
import type { InstitutionEntity } from '../auth/auth.types';
import type { IInstitutionRepository } from './institutions.types';

export class InstitutionRepository implements IInstitutionRepository {
  public async findById(institutionId: string): Promise<InstitutionEntity | null> {
    return prisma.institution.findUnique({
      where: { id: institutionId },
    });
  }
}
