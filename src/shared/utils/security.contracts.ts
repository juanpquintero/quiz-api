import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { UnauthorizedError } from '../errors/app-error';
import type { JwtPayload, Role } from '../types/common.types';

const VALID_ROLES: ReadonlySet<string> = new Set<Role>(['ADMIN', 'TEACHER', 'STUDENT']);

/**
 * Normaliza correos electrónicos eliminando espacios extremos y pasando a minúsculas.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Normaliza el nombre de institución a un slug URL-safe en minúsculas y sin diacríticos.
 */
export function slugifyInstitutionName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Hashea una contraseña en texto plano usando bcryptjs con el factor de coste configurado.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, env.BCRYPT_SALT_ROUNDS);
}

/**
 * Verifica una contraseña en texto plano contra un hash bcryptjs almacenado.
 */
export async function verifyPassword(
  plainPassword: string,
  passwordHash: string,
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}

/**
 * Firma un token de acceso JWT (HS256) con los claims mínimos autorizados.
 */
export function signAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/**
 * Verifica y decodifica un token JWT (HS256), validando la estructura de claims requerida.
 */
export function verifyAccessToken(token: string): JwtPayload {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
    });
  } catch {
    throw new UnauthorizedError('Token inválido o expirado', 'UNAUTHORIZED');
  }

  if (typeof decoded !== 'object' || decoded === null) {
    throw new UnauthorizedError('Token inválido', 'UNAUTHORIZED');
  }

  const record = decoded as Record<string, unknown>;
  if (
    typeof record.sub !== 'string' ||
    record.sub.length === 0 ||
    typeof record.institutionId !== 'string' ||
    record.institutionId.length === 0 ||
    typeof record.role !== 'string' ||
    !VALID_ROLES.has(record.role)
  ) {
    throw new UnauthorizedError('Token con claims inválidos', 'UNAUTHORIZED');
  }

  return {
    sub: record.sub,
    role: record.role as Role,
    institutionId: record.institutionId,
    ...(typeof record.iat === 'number' ? { iat: record.iat } : {}),
    ...(typeof record.exp === 'number' ? { exp: record.exp } : {}),
  };
}
