import { prisma } from '../../config/database';
import { ConflictError } from '../../shared/errors/app-error';
import { isPrismaUniqueConstraintError } from '../../shared/utils/prisma-errors';
import type { UserEntity } from '../auth/auth.types';
import type {
  CreateUserRecordParams,
  FindUsersByInstitutionParams,
  IUserRepository,
} from './users.types';

export class UserRepository implements IUserRepository {
  public async findByEmail(normalizedEmail: string): Promise<UserEntity | null> {
    return prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
  }

  public async create(params: CreateUserRecordParams): Promise<UserEntity> {
    try {
      return await prisma.user.create({
        data: {
          institutionId: params.institutionId,
          name: params.name,
          email: params.email,
          passwordHash: params.passwordHash,
          role: params.role,
          isActive: true,
        },
      });
    } catch (error) {
      if (isPrismaUniqueConstraintError(error)) {
        throw new ConflictError('El correo electrónico ya está registrado', 'EMAIL_ALREADY_EXISTS');
      }
      throw error;
    }
  }

  public async findManyByInstitution(
    params: FindUsersByInstitutionParams,
  ): Promise<{ items: UserEntity[]; total: number }> {
    const where = {
      institutionId: params.institutionId,
      ...(params.role ? { role: params.role } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.user.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: params.skip,
        take: params.take,
      }),
      prisma.user.count({ where }),
    ]);

    return { items, total };
  }
}
