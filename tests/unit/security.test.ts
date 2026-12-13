import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env';
import { UnauthorizedError } from '../../src/shared/errors/app-error';
import {
  hashPassword,
  normalizeEmail,
  signAccessToken,
  slugifyInstitutionName,
  verifyAccessToken,
  verifyPassword,
} from '../../src/shared/utils/security.contracts';

describe('Security & Normalization Helpers', () => {
  describe('normalizeEmail', () => {
    it('trims surrounding spaces and converts email to lowercase', () => {
      expect(normalizeEmail('  Admin.User@Edu.ORG  ')).toBe('admin.user@edu.org');
    });
  });

  describe('slugifyInstitutionName', () => {
    it('normalizes accents, spaces, and punctuation into a clean lowercase slug', () => {
      expect(slugifyInstitutionName('  Universidad Politécnica del Año #1!!  ')).toBe(
        'universidad-politecnica-del-ano-1',
      );
    });

    it('collapses repeated separators and trims edge hyphens', () => {
      expect(slugifyInstitutionName('---Colegio   San---Martín---')).toBe('colegio-san-martin');
    });

    it('returns an empty string when input contains only symbols', () => {
      expect(slugifyInstitutionName('---!!!***')).toBe('');
    });
  });

  describe('hashPassword & verifyPassword', () => {
    it('hashes passwords securely and verifies matching vs non-matching passwords', async () => {
      const plain = 'SecurePass123';
      const hash = await hashPassword(plain);

      expect(hash).not.toBe(plain);
      expect(hash.startsWith('$2')).toBe(true);
      await expect(verifyPassword(plain, hash)).resolves.toBe(true);
      await expect(verifyPassword('WrongPass123', hash)).resolves.toBe(false);
    });
  });

  describe('signAccessToken & verifyAccessToken', () => {
    it('signs and verifies a valid HS256 JWT with minimal claims', () => {
      const token = signAccessToken({
        sub: 'user-123',
        role: 'ADMIN',
        institutionId: 'inst-456',
      });

      const payload = verifyAccessToken(token);
      expect(payload.sub).toBe('user-123');
      expect(payload.role).toBe('ADMIN');
      expect(payload.institutionId).toBe('inst-456');
      expect(payload.iat).toBeTypeOf('number');
      expect(payload.exp).toBeTypeOf('number');
    });

    it('rejects malformed or tampered tokens with UnauthorizedError', () => {
      expect(() => verifyAccessToken('not.a.valid.token')).toThrow(UnauthorizedError);
    });

    it('rejects tokens missing required claims', () => {
      const incompleteToken = jwt.sign({ sub: 'user-123' }, env.JWT_SECRET, {
        algorithm: 'HS256',
      });
      expect(() => verifyAccessToken(incompleteToken)).toThrow(UnauthorizedError);
    });

    it('rejects tokens with an unknown role', () => {
      const invalidRoleToken = jwt.sign(
        { sub: 'user-123', role: 'SUPERADMIN', institutionId: 'inst-456' },
        env.JWT_SECRET,
        { algorithm: 'HS256' },
      );
      expect(() => verifyAccessToken(invalidRoleToken)).toThrow(UnauthorizedError);
    });
  });
});
