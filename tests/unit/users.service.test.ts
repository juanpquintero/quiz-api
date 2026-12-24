import { describe, expect, it, vi } from 'vitest';
import type { UserEntity } from '../../src/modules/auth/auth.types';
import { UserService } from '../../src/modules/users/users.service';
import type { IUserRepository } from '../../src/modules/users/users.types';
import { ConflictError } from '../../src/shared/errors/app-error';

function createMockUserRepo(): IUserRepository {
  return {
    findByEmail: vi.fn(),
    create: vi.fn(),
    findManyByInstitution: vi.fn(),
  };
}

describe('UserService Unit Tests', () => {
  describe('createUser', () => {
    it('creates a TEACHER/STUDENT scoped exclusively to adminInstitutionId without exposing passwordHash', async () => {
      const repo = createMockUserRepo();
      const service = new UserService(repo);
      const adminInstId = 'inst-admin-111';

      vi.mocked(repo.findByEmail).mockResolvedValue(null);
      vi.mocked(repo.create).mockImplementation(async (params) => ({
        id: 'user-created-1',
        institutionId: params.institutionId,
        name: params.name,
        email: params.email,
        passwordHash: params.passwordHash,
        role: params.role,
        isActive: true,
        createdAt: new Date('2026-12-13T06:10:00.000Z'),
        updatedAt: new Date('2026-12-13T06:10:00.000Z'),
      }));

      const dto = await service.createUser(adminInstId, {
        name: '  Prof. Miguel  ',
        email: '  MIGUEL@School.EDU ',
        password: 'Password123',
        role: 'TEACHER',
      });

      expect(repo.findByEmail).toHaveBeenCalledWith('miguel@school.edu');
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          institutionId: adminInstId,
          name: 'Prof. Miguel',
          email: 'miguel@school.edu',
          role: 'TEACHER',
        }),
      );
      expect(dto).toEqual({
        id: 'user-created-1',
        name: 'Prof. Miguel',
        email: 'miguel@school.edu',
        role: 'TEACHER',
        institutionId: adminInstId,
        isActive: true,
        createdAt: '2026-12-13T06:10:00.000Z',
      });
      expect('passwordHash' in dto).toBe(false);
    });

    it('rejects duplicate email across platform with ConflictError', async () => {
      const repo = createMockUserRepo();
      const service = new UserService(repo);

      vi.mocked(repo.findByEmail).mockResolvedValue({
        id: 'existing-1',
        institutionId: 'other-inst',
        name: 'Other User',
        email: 'taken@school.edu',
        passwordHash: 'hash',
        role: 'STUDENT',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      await expect(
        service.createUser('inst-admin-111', {
          name: 'Nuevo',
          email: 'TAKEN@school.edu',
          password: 'Password123',
          role: 'STUDENT',
        }),
      ).rejects.toThrow(ConflictError);

      expect(repo.create).not.toHaveBeenCalled();
    });
  });

  describe('listUsers', () => {
    it('queries repository with adminInstitutionId, role filter, pagination offsets, and maps DTOs', async () => {
      const repo = createMockUserRepo();
      const service = new UserService(repo);
      const adminInstId = 'inst-admin-111';

      const items: UserEntity[] = [
        {
          id: 'u-1',
          institutionId: adminInstId,
          name: 'Estudiante 1',
          email: 'est1@school.edu',
          passwordHash: 'secret-hash',
          role: 'STUDENT',
          isActive: true,
          createdAt: new Date('2026-12-13T06:20:00.000Z'),
          updatedAt: new Date('2026-12-13T06:20:00.000Z'),
        },
      ];

      vi.mocked(repo.findManyByInstitution).mockResolvedValue({ items, total: 5 });

      const result = await service.listUsers(adminInstId, {
        role: 'STUDENT',
        page: 2,
        limit: 2,
      });

      expect(repo.findManyByInstitution).toHaveBeenCalledWith({
        institutionId: adminInstId,
        role: 'STUDENT',
        skip: 2,
        take: 2,
      });
      expect(result.meta).toEqual({
        page: 2,
        limit: 2,
        total: 5,
        totalPages: 3,
      });
      expect(result.items).toHaveLength(1);
      expect('passwordHash' in result.items[0]!).toBe(false);
    });

    it('returns totalPages: 0 when institution has zero matching users', async () => {
      const repo = createMockUserRepo();
      const service = new UserService(repo);

      vi.mocked(repo.findManyByInstitution).mockResolvedValue({ items: [], total: 0 });

      const result = await service.listUsers('inst-admin-111', {
        page: 1,
        limit: 20,
      });

      expect(result.items).toEqual([]);
      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    });
  });
});
