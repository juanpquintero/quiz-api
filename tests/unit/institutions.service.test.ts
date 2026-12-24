import { describe, expect, it, vi } from 'vitest';
import { InstitutionService } from '../../src/modules/institutions/institutions.service';
import type { IInstitutionRepository } from '../../src/modules/institutions/institutions.types';
import { ForbiddenError, NotFoundError } from '../../src/shared/errors/app-error';

describe('InstitutionService Unit Tests', () => {
  it('returns InstitutionDetailDTO for an active institution', async () => {
    const repo: IInstitutionRepository = {
      findById: vi.fn().mockResolvedValue({
        id: 'inst-1',
        name: 'Academia Alpha',
        slug: 'academia-alpha',
        isActive: true,
        createdAt: new Date('2026-12-13T06:00:00.000Z'),
        updatedAt: new Date('2026-12-13T06:00:00.000Z'),
      }),
    };
    const service = new InstitutionService(repo);

    const dto = await service.getMyInstitution('inst-1');
    expect(dto).toEqual({
      id: 'inst-1',
      name: 'Academia Alpha',
      slug: 'academia-alpha',
      isActive: true,
      createdAt: '2026-12-13T06:00:00.000Z',
    });
  });

  it('throws NotFoundError when institution does not exist', async () => {
    const repo: IInstitutionRepository = {
      findById: vi.fn().mockResolvedValue(null),
    };
    const service = new InstitutionService(repo);

    await expect(service.getMyInstitution('missing-inst')).rejects.toThrow(NotFoundError);
  });

  it('reuses the preloaded institution without querying the repository again', async () => {
    const repo: IInstitutionRepository = {
      findById: vi.fn(),
    };
    const service = new InstitutionService(repo);
    const preloadedInstitution = {
      id: 'inst-1',
      name: 'Academia Alpha',
      slug: 'academia-alpha',
      isActive: true,
      createdAt: new Date('2026-12-13T06:00:00.000Z'),
      updatedAt: new Date('2026-12-13T06:00:00.000Z'),
    };

    const dto = await service.getMyInstitution('inst-1', preloadedInstitution);

    expect(repo.findById).not.toHaveBeenCalled();
    expect(dto).toEqual({
      id: 'inst-1',
      name: 'Academia Alpha',
      slug: 'academia-alpha',
      isActive: true,
      createdAt: '2026-12-13T06:00:00.000Z',
    });
  });

  it('throws ForbiddenError when institution is inactive', async () => {
    const repo: IInstitutionRepository = {
      findById: vi.fn().mockResolvedValue({
        id: 'inst-1',
        name: 'Academia Alpha',
        slug: 'academia-alpha',
        isActive: false,
        createdAt: new Date('2026-12-13T06:00:00.000Z'),
        updatedAt: new Date('2026-12-13T06:00:00.000Z'),
      }),
    };
    const service = new InstitutionService(repo);

    await expect(service.getMyInstitution('inst-1')).rejects.toThrow(ForbiddenError);
  });
});
