import { describe, expect, it } from 'vitest';
import { toInstitutionSummaryDTO, toUserAuthDTO } from '../../src/modules/auth/auth.mapper';
import type { InstitutionEntity, UserEntity } from '../../src/modules/auth/auth.types';
import { toInstitutionDetailDTO } from '../../src/modules/institutions/institutions.mapper';
import { toUserPublicDTO } from '../../src/modules/users/users.mapper';

const mockInstitution: InstitutionEntity = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Instituto Central',
  slug: 'instituto-central',
  isActive: true,
  createdAt: new Date('2026-12-13T06:00:00.000Z'),
  updatedAt: new Date('2026-12-13T07:00:00.000Z'),
};

const mockUser: UserEntity = {
  id: '22222222-2222-4222-8222-222222222222',
  institutionId: mockInstitution.id,
  name: 'Ana Gómez',
  email: 'ana@instituto.edu',
  passwordHash: '$2a$10$secretHashValueShouldNeverLeak',
  role: 'ADMIN',
  isActive: true,
  createdAt: new Date('2026-12-13T06:05:00.000Z'),
  updatedAt: new Date('2026-12-13T07:05:00.000Z'),
};

describe('DTO Mappers Confidentiality & Shape', () => {
  it('toUserAuthDTO maps expected fields and never exposes passwordHash', () => {
    const dto = toUserAuthDTO(mockUser);

    expect(dto).toEqual({
      id: mockUser.id,
      name: mockUser.name,
      email: mockUser.email,
      role: mockUser.role,
      institutionId: mockUser.institutionId,
    });
    expect('passwordHash' in dto).toBe(false);
    expect(JSON.stringify(dto)).not.toContain('secretHashValueShouldNeverLeak');
  });

  it('toUserPublicDTO maps expected fields with ISO createdAt and never exposes passwordHash', () => {
    const dto = toUserPublicDTO(mockUser);

    expect(dto).toEqual({
      id: mockUser.id,
      name: mockUser.name,
      email: mockUser.email,
      role: mockUser.role,
      institutionId: mockUser.institutionId,
      isActive: true,
      createdAt: '2026-12-13T06:05:00.000Z',
    });
    expect('passwordHash' in dto).toBe(false);
    expect('updatedAt' in dto).toBe(false);
  });

  it('toInstitutionSummaryDTO maps only id, name, and slug', () => {
    const dto = toInstitutionSummaryDTO(mockInstitution);

    expect(dto).toEqual({
      id: mockInstitution.id,
      name: mockInstitution.name,
      slug: mockInstitution.slug,
    });
    expect('isActive' in dto).toBe(false);
  });

  it('toInstitutionDetailDTO maps full public institution fields with ISO createdAt', () => {
    const dto = toInstitutionDetailDTO(mockInstitution);

    expect(dto).toEqual({
      id: mockInstitution.id,
      name: mockInstitution.name,
      slug: mockInstitution.slug,
      isActive: true,
      createdAt: '2026-12-13T06:00:00.000Z',
    });
    expect('updatedAt' in dto).toBe(false);
  });
});
