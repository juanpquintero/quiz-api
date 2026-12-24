import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../shared/errors/app-error';
import {
  hashPassword,
  normalizeEmail,
  signAccessToken,
  slugifyInstitutionName,
  verifyPassword,
} from '../../shared/utils/security.contracts';
import { toInstitutionSummaryDTO, toUserAuthDTO } from './auth.mapper';
import type {
  IAuthRepository,
  IAuthService,
  LoginInput,
  LoginResponseDTO,
  RegisterInstitutionAdminInput,
  RegisterResponseDTO,
  UserAuthDTO,
  UserWithInstitutionEntity,
} from './auth.types';

/**
 * Servicio Auth: invariantes de registro público atómico, login y perfil propio.
 * Prohibido importar Request/Response de Express en esta capa.
 */
export class AuthService implements IAuthService {
  constructor(private readonly _authRepository: IAuthRepository) {}

  public async registerInstitutionAdmin(
    input: RegisterInstitutionAdminInput,
  ): Promise<RegisterResponseDTO> {
    const normalizedEmail = normalizeEmail(input.email);
    const trimmedInstitutionName = input.institutionName.trim();
    const institutionSlug = slugifyInstitutionName(trimmedInstitutionName);

    if (institutionSlug.length === 0) {
      throw new BadRequestError(
        'El nombre de la institución debe generar un identificador válido',
        'BAD_REQUEST',
      );
    }

    const [existingUser, existingInstitution] = await Promise.all([
      this._authRepository.findUserByEmail(normalizedEmail),
      this._authRepository.findInstitutionBySlug(institutionSlug),
    ]);

    if (existingUser) {
      throw new ConflictError('El correo electrónico ya está registrado', 'EMAIL_ALREADY_EXISTS');
    }

    if (existingInstitution) {
      throw new ConflictError(
        'Ya existe una institución registrada con un nombre equivalente',
        'INSTITUTION_ALREADY_EXISTS',
      );
    }

    const passwordHash = await hashPassword(input.password);

    const { institution, adminUser } = await this._authRepository.createInstitutionWithAdmin({
      institutionName: trimmedInstitutionName,
      institutionSlug,
      adminName: input.name.trim(),
      adminEmail: normalizedEmail,
      passwordHash,
    });

    const accessToken = signAccessToken({
      sub: adminUser.id,
      role: adminUser.role,
      institutionId: institution.id,
    });

    return {
      accessToken,
      institution: toInstitutionSummaryDTO(institution),
      user: toUserAuthDTO(adminUser),
    };
  }

  public async login(input: LoginInput): Promise<LoginResponseDTO> {
    const normalizedEmail = normalizeEmail(input.email);
    const userWithInstitution =
      await this._authRepository.findUserWithInstitutionByEmail(normalizedEmail);

    if (!userWithInstitution) {
      throw new UnauthorizedError('Credenciales inválidas', 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await verifyPassword(input.password, userWithInstitution.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Credenciales inválidas', 'INVALID_CREDENTIALS');
    }

    if (!userWithInstitution.isActive || !userWithInstitution.institution.isActive) {
      throw new ForbiddenError(
        'La cuenta o la institución se encuentra inactiva',
        'ACCOUNT_OR_INSTITUTION_INACTIVE',
      );
    }

    const accessToken = signAccessToken({
      sub: userWithInstitution.id,
      role: userWithInstitution.role,
      institutionId: userWithInstitution.institutionId,
    });

    return {
      accessToken,
      user: toUserAuthDTO(userWithInstitution),
    };
  }

  public async getProfile(
    userId: string,
    preloadedAccount?: UserWithInstitutionEntity,
  ): Promise<UserAuthDTO> {
    const userWithInstitution =
      preloadedAccount ?? (await this._authRepository.findUserWithInstitutionById(userId));

    if (!userWithInstitution) {
      throw new UnauthorizedError('Usuario no encontrado', 'UNAUTHORIZED');
    }

    if (!userWithInstitution.isActive || !userWithInstitution.institution.isActive) {
      throw new ForbiddenError(
        'La cuenta o la institución se encuentra inactiva',
        'ACCOUNT_OR_INSTITUTION_INACTIVE',
      );
    }

    return toUserAuthDTO(userWithInstitution);
  }
}
