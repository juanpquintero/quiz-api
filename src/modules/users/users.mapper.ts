import type { UserEntity } from '../auth/auth.types';
import type { UserPublicDTO } from './users.types';

/**
 * Mapper puro de User -> UserPublicDTO.
 * Invariante: jamás exponer passwordHash.
 */
export function toUserPublicDTO(user: UserEntity): UserPublicDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    institutionId: user.institutionId,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}
