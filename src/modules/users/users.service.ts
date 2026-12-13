import { ConflictError } from '../../shared/errors/app-error';
import type { PaginatedResult } from '../../shared/types/common.types';
import { hashPassword, normalizeEmail } from '../../shared/utils/security.contracts';
import { toUserPublicDTO } from './users.mapper';
import type {
  CreateUserInput,
  IUserRepository,
  IUserService,
  ListUsersQuery,
  UserPublicDTO,
} from './users.types';

/**
 * Servicio Users: alta de TEACHER/STUDENT y consulta del directorio institucional.
 * Invariante: todo filtro y asignación usa exclusivamente adminInstitutionId del JWT.
 */
export class UserService implements IUserService {
  constructor(private readonly _userRepository: IUserRepository) {}

  public async createUser(
    adminInstitutionId: string,
    input: CreateUserInput,
  ): Promise<UserPublicDTO> {
    const normalizedEmail = normalizeEmail(input.email);
    const existingUser = await this._userRepository.findByEmail(normalizedEmail);

    if (existingUser) {
      throw new ConflictError('El correo electrónico ya está registrado', 'EMAIL_ALREADY_EXISTS');
    }

    const passwordHash = await hashPassword(input.password);

    const createdUser = await this._userRepository.create({
      institutionId: adminInstitutionId,
      name: input.name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: input.role,
    });

    return toUserPublicDTO(createdUser);
  }

  public async listUsers(
    adminInstitutionId: string,
    query: ListUsersQuery,
  ): Promise<PaginatedResult<UserPublicDTO>> {
    const skip = (query.page - 1) * query.limit;

    const { items, total } = await this._userRepository.findManyByInstitution({
      institutionId: adminInstitutionId,
      role: query.role,
      skip,
      take: query.limit,
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      items: items.map(toUserPublicDTO),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  }
}
