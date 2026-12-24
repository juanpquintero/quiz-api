import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../src/modules/auth/auth.service';
import type {
  IAuthRepository,
  InstitutionEntity,
  UserEntity,
  UserWithInstitutionEntity,
} from '../../src/modules/auth/auth.types';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../src/shared/errors/app-error';
import { hashPassword, verifyAccessToken } from '../../src/shared/utils/security.contracts';

function createMockRepo(): IAuthRepository {
  return {
    findUserByEmail: vi.fn(),
    findInstitutionBySlug: vi.fn(),
    findUserWithInstitutionByEmail: vi.fn(),
    findUserWithInstitutionById: vi.fn(),
    createInstitutionWithAdmin: vi.fn(),
  };
}

const activeInstitution: InstitutionEntity = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Colegio Norte',
  slug: 'colegio-norte',
  isActive: true,
  createdAt: new Date('2026-12-13T06:00:00.000Z'),
  updatedAt: new Date('2026-12-13T06:00:00.000Z'),
};

describe('AuthService Unit Tests', () => {
  describe('registerInstitutionAdmin', () => {
    it('registers institution + ADMIN atomically, hashes password, and returns JWT + DTOs', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      vi.mocked(repo.findUserByEmail).mockResolvedValue(null);
      vi.mocked(repo.findInstitutionBySlug).mockResolvedValue(null);

      const createdAdmin: UserEntity = {
        id: '22222222-2222-4222-8222-222222222222',
        institutionId: activeInstitution.id,
        name: 'Laura Pérez',
        email: 'laura@colegionorte.edu',
        passwordHash: 'hashed-value',
        role: 'ADMIN',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(repo.createInstitutionWithAdmin).mockResolvedValue({
        institution: activeInstitution,
        adminUser: createdAdmin,
      });

      const result = await service.registerInstitutionAdmin({
        institutionName: '  Colegio Norte  ',
        name: '  Laura Pérez  ',
        email: '  LAURA@ColegioNorte.EDU ',
        password: 'Password123',
      });

      expect(repo.findUserByEmail).toHaveBeenCalledWith('laura@colegionorte.edu');
      expect(repo.findInstitutionBySlug).toHaveBeenCalledWith('colegio-norte');
      expect(repo.createInstitutionWithAdmin).toHaveBeenCalledTimes(1);

      const createArg = vi.mocked(repo.createInstitutionWithAdmin).mock.calls[0]?.[0];
      expect(createArg?.institutionName).toBe('Colegio Norte');
      expect(createArg?.institutionSlug).toBe('colegio-norte');
      expect(createArg?.adminEmail).toBe('laura@colegionorte.edu');
      expect(createArg?.passwordHash).not.toBe('Password123');

      const claims = verifyAccessToken(result.accessToken);
      expect(claims.sub).toBe(createdAdmin.id);
      expect(claims.role).toBe('ADMIN');
      expect(claims.institutionId).toBe(activeInstitution.id);
      expect('passwordHash' in result.user).toBe(false);
    });

    it('rejects institutionName that produces an empty slug', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      await expect(
        service.registerInstitutionAdmin({
          institutionName: '---!!!',
          name: 'Admin',
          email: 'admin@test.edu',
          password: 'Password123',
        }),
      ).rejects.toThrow(BadRequestError);

      expect(repo.createInstitutionWithAdmin).not.toHaveBeenCalled();
    });

    it('rejects duplicate email with ConflictError before transaction', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      vi.mocked(repo.findUserByEmail).mockResolvedValue({
        id: 'existing-user',
        institutionId: activeInstitution.id,
        name: 'Existing',
        email: 'laura@colegionorte.edu',
        passwordHash: 'hash',
        role: 'ADMIN',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      vi.mocked(repo.findInstitutionBySlug).mockResolvedValue(null);

      await expect(
        service.registerInstitutionAdmin({
          institutionName: 'Colegio Sur',
          name: 'Laura',
          email: 'LAURA@colegionorte.edu',
          password: 'Password123',
        }),
      ).rejects.toThrow(ConflictError);

      expect(repo.createInstitutionWithAdmin).not.toHaveBeenCalled();
    });

    it('rejects duplicate institution slug with ConflictError before transaction', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      vi.mocked(repo.findUserByEmail).mockResolvedValue(null);
      vi.mocked(repo.findInstitutionBySlug).mockResolvedValue(activeInstitution);

      await expect(
        service.registerInstitutionAdmin({
          institutionName: 'Colegio Nórte',
          name: 'Carlos',
          email: 'carlos@nuevo.edu',
          password: 'Password123',
        }),
      ).rejects.toThrow(ConflictError);

      expect(repo.createInstitutionWithAdmin).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('authenticates an active user in an active institution', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);
      const passwordHash = await hashPassword('Password123');

      const userWithInst: UserWithInstitutionEntity = {
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Profe Uno',
        email: 'profe@colegionorte.edu',
        passwordHash,
        role: 'TEACHER',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      };

      vi.mocked(repo.findUserWithInstitutionByEmail).mockResolvedValue(userWithInst);

      const res = await service.login({
        email: '  PROFE@ColegioNorte.edu ',
        password: 'Password123',
      });

      expect(repo.findUserWithInstitutionByEmail).toHaveBeenCalledWith('profe@colegionorte.edu');
      expect(res.user.role).toBe('TEACHER');
      expect(verifyAccessToken(res.accessToken).sub).toBe('user-1');
    });

    it('returns identical generic UnauthorizedError when email does not exist or password mismatches', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);
      const passwordHash = await hashPassword('CorrectPass123');

      vi.mocked(repo.findUserWithInstitutionByEmail).mockResolvedValueOnce(null);

      let notFoundError: unknown;
      try {
        await service.login({ email: 'missing@test.edu', password: 'Any' });
      } catch (err) {
        notFoundError = err;
      }

      vi.mocked(repo.findUserWithInstitutionByEmail).mockResolvedValueOnce({
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'User',
        email: 'user@test.edu',
        passwordHash,
        role: 'STUDENT',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      });

      let wrongPassError: unknown;
      try {
        await service.login({ email: 'user@test.edu', password: 'WrongPassword1' });
      } catch (err) {
        wrongPassError = err;
      }

      expect(notFoundError).toBeInstanceOf(UnauthorizedError);
      expect(wrongPassError).toBeInstanceOf(UnauthorizedError);
      expect((notFoundError as UnauthorizedError).code).toBe('INVALID_CREDENTIALS');
      expect((wrongPassError as UnauthorizedError).code).toBe('INVALID_CREDENTIALS');
      expect((notFoundError as UnauthorizedError).message).toBe(
        (wrongPassError as UnauthorizedError).message,
      );
    });

    it('blocks login with ForbiddenError when user is inactive', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);
      const passwordHash = await hashPassword('Password123');

      vi.mocked(repo.findUserWithInstitutionByEmail).mockResolvedValue({
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Inactive User',
        email: 'inactive@test.edu',
        passwordHash,
        role: 'STUDENT',
        isActive: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      });

      await expect(
        service.login({ email: 'inactive@test.edu', password: 'Password123' }),
      ).rejects.toThrow(ForbiddenError);
    });

    it('blocks login with ForbiddenError when institution is inactive', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);
      const passwordHash = await hashPassword('Password123');

      vi.mocked(repo.findUserWithInstitutionByEmail).mockResolvedValue({
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Active User',
        email: 'user@inactive-inst.edu',
        passwordHash,
        role: 'ADMIN',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: { ...activeInstitution, isActive: false },
      });

      await expect(
        service.login({ email: 'user@inactive-inst.edu', password: 'Password123' }),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('getProfile', () => {
    it('returns UserAuthDTO when user and institution are active', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      vi.mocked(repo.findUserWithInstitutionById).mockResolvedValue({
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Student One',
        email: 'student@test.edu',
        passwordHash: 'secret',
        role: 'STUDENT',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      });

      const profile = await service.getProfile('user-1');
      expect(profile).toEqual({
        id: 'user-1',
        name: 'Student One',
        email: 'student@test.edu',
        role: 'STUDENT',
        institutionId: activeInstitution.id,
      });
    });

    it('reuses the preloaded account without querying the repository again', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);
      const preloadedAccount: UserWithInstitutionEntity = {
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Student One',
        email: 'student@test.edu',
        passwordHash: 'secret',
        role: 'STUDENT',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      };

      const profile = await service.getProfile('user-1', preloadedAccount);

      expect(repo.findUserWithInstitutionById).not.toHaveBeenCalled();
      expect(profile).toEqual({
        id: 'user-1',
        name: 'Student One',
        email: 'student@test.edu',
        role: 'STUDENT',
        institutionId: activeInstitution.id,
      });
    });

    it('rejects deactivated user or institution with ForbiddenError', async () => {
      const repo = createMockRepo();
      const service = new AuthService(repo);

      vi.mocked(repo.findUserWithInstitutionById).mockResolvedValue({
        id: 'user-1',
        institutionId: activeInstitution.id,
        name: 'Student One',
        email: 'student@test.edu',
        passwordHash: 'secret',
        role: 'STUDENT',
        isActive: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        institution: activeInstitution,
      });

      await expect(service.getProfile('user-1')).rejects.toThrow(ForbiddenError);
    });
  });
});
