import { prisma } from '../../config/database';
import { ConflictError } from '../../shared/errors/app-error';
import {
  getPrismaUniqueConstraintTargets,
  isPrismaUniqueConstraintError,
} from '../../shared/utils/prisma-errors';
import type {
  CreateInstitutionWithAdminParams,
  IAuthRepository,
  InstitutionEntity,
  UserEntity,
  UserWithInstitutionEntity,
} from './auth.types';

/**
 * Repositorio Auth (Acceso a datos vía Prisma).
 * Ejecuta createInstitutionWithAdmin dentro de prisma.$transaction.
 */
export class AuthRepository implements IAuthRepository {
  public async findUserByEmail(normalizedEmail: string): Promise<UserEntity | null> {
    return prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
  }

  public async findInstitutionBySlug(slug: string): Promise<InstitutionEntity | null> {
    return prisma.institution.findUnique({
      where: { slug },
    });
  }

  public async findUserWithInstitutionByEmail(
    normalizedEmail: string,
  ): Promise<UserWithInstitutionEntity | null> {
    return prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { institution: true },
    });
  }

  public async findUserWithInstitutionById(
    userId: string,
  ): Promise<UserWithInstitutionEntity | null> {
    return prisma.user.findUnique({
      where: { id: userId },
      include: { institution: true },
    });
  }

  public async createInstitutionWithAdmin(
    params: CreateInstitutionWithAdminParams,
  ): Promise<{ institution: InstitutionEntity; adminUser: UserEntity }> {
    try {
      return await prisma.$transaction(async (tx) => {
        const institution = await tx.institution.create({
          data: {
            name: params.institutionName,
            slug: params.institutionSlug,
            isActive: true,
          },
        });

        const adminUser = await tx.user.create({
          data: {
            institutionId: institution.id,
            name: params.adminName,
            email: params.adminEmail,
            passwordHash: params.passwordHash,
            role: 'ADMIN',
            isActive: true,
          },
        });

        return { institution, adminUser };
      });
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        const targets = getPrismaUniqueConstraintTargets(error);
        if (targets.some((target) => target.includes('email'))) {
          throw new ConflictError(
            'El correo electrónico ya está registrado',
            'EMAIL_ALREADY_EXISTS',
          );
        }
        if (targets.some((target) => target.includes('slug'))) {
          throw new ConflictError(
            'Ya existe una institución registrada con un nombre equivalente',
            'INSTITUTION_ALREADY_EXISTS',
          );
        }
        throw new ConflictError(
          'El correo electrónico o la institución ya se encuentran registrados',
          'EMAIL_OR_INSTITUTION_EXISTS',
        );
      }
      throw error;
    }
  }
}
