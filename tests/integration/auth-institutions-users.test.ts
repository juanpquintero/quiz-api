import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { disconnectDatabase, prisma } from '../../src/config/database';
import { env } from '../../src/config/env';

interface RegisterData {
  accessToken: string;
  institution: { id: string; name: string; slug: string };
  user: { id: string; name: string; email: string; role: string; institutionId: string };
}

interface LoginData {
  accessToken: string;
  user: { id: string; name: string; email: string; role: string; institutionId: string };
}

interface UserPublicItem {
  id: string;
  name: string;
  email: string;
  role: string;
  institutionId: string;
  isActive: boolean;
  createdAt: string;
}

async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE users, institutions RESTART IDENTITY CASCADE');
}

describe('Requerimiento 1 — Registro Institucional, Acceso y Gestión de Integrantes (E2E)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await disconnectDatabase();
  });

  describe('1. Registro Público de Institución y Administrador (POST /api/v1/auth/register)', () => {
    it('creates an active institution and ADMIN atomically, returns JWT, and omits passwordHash', async () => {
      const res = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Universidad Nacional Demo',
        name: 'Laura Martínez',
        email: '  LAURA@UniDemo.EDU ',
        password: 'Password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      const data = res.body.data as RegisterData;
      expect(data.accessToken).toBeTypeOf('string');
      expect(data.institution).toEqual({
        id: expect.any(String),
        name: 'Universidad Nacional Demo',
        slug: 'universidad-nacional-demo',
      });
      expect(data.user).toEqual({
        id: expect.any(String),
        name: 'Laura Martínez',
        email: 'laura@unidemo.edu',
        role: 'ADMIN',
        institutionId: data.institution.id,
      });
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(JSON.stringify(res.body)).not.toContain('Password123');

      const dbInst = await prisma.institution.findUnique({ where: { id: data.institution.id } });
      const dbUser = await prisma.user.findUnique({ where: { id: data.user.id } });
      expect(dbInst?.isActive).toBe(true);
      expect(dbUser?.isActive).toBe(true);
      expect(dbUser?.role).toBe('ADMIN');
    });

    it('guarantees atomicity when duplicate email or duplicate institution occurs', async () => {
      await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Alfa',
        name: 'Admin Alfa',
        email: 'admin@alfa.edu',
        password: 'Password123',
      });

      const emailConflictRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Beta',
        name: 'Admin Beta',
        email: 'ADMIN@ALFA.EDU',
        password: 'Password123',
      });

      expect(emailConflictRes.status).toBe(409);
      expect(emailConflictRes.body.success).toBe(false);
      expect(emailConflictRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');

      const betaInst = await prisma.institution.findUnique({ where: { slug: 'colegio-beta' } });
      expect(betaInst).toBeNull();

      const instConflictRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: '  Colegio   Álfá!! ',
        name: 'Otro Admin',
        email: 'otro@beta.edu',
        password: 'Password123',
      });

      expect(instConflictRes.status).toBe(409);
      expect(instConflictRes.body.error.code).toBe('INSTITUTION_ALREADY_EXISTS');

      const otroUser = await prisma.user.findUnique({ where: { email: 'otro@beta.edu' } });
      expect(otroUser).toBeNull();
    });

    it('rejects attempts to pass role or institutionId on public registration', async () => {
      const roleRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Gamma',
        name: 'Intruso',
        email: 'intruso@gamma.edu',
        password: 'Password123',
        role: 'TEACHER',
      });

      expect(roleRes.status).toBe(400);
      expect(roleRes.body.error.code).toBe('VALIDATION_ERROR');

      const instIdRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Gamma',
        name: 'Intruso',
        email: 'intruso2@gamma.edu',
        password: 'Password123',
        institutionId: '11111111-1111-4111-8111-111111111111',
      });

      expect(instIdRes.status).toBe(400);
      expect(instIdRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects missing fields, invalid email, weak password, and symbol-only institutionName', async () => {
      const invalidFieldsRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'A',
        name: '',
        email: 'not-an-email',
        password: 'weak',
      });

      expect(invalidFieldsRes.status).toBe(400);
      expect(invalidFieldsRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(invalidFieldsRes.body.error.details.length).toBeGreaterThanOrEqual(3);

      const symbolsOnlyRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: '---!!!',
        name: 'Nombre Válido',
        email: 'valido@test.edu',
        password: 'Password123',
      });

      expect(symbolsOnlyRes.status).toBe(400);
      expect(symbolsOnlyRes.body.error.code).toBe('BAD_REQUEST');
    });
  });

  describe('2. Inicio de Sesión (POST /api/v1/auth/login)', () => {
    it('allows ADMIN, TEACHER, and STUDENT to log in and normalizes email', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Instituto Central',
        name: 'Admin Central',
        email: 'admin@central.edu',
        password: 'Password123',
      });
      const adminToken = (regRes.body.data as RegisterData).accessToken;

      await request(app).post('/api/v1/users').set('Authorization', `Bearer ${adminToken}`).send({
        name: 'Profe Central',
        email: 'profe@central.edu',
        password: 'Password123',
        role: 'TEACHER',
      });

      await request(app).post('/api/v1/users').set('Authorization', `Bearer ${adminToken}`).send({
        name: 'Estudiante Central',
        email: 'estudiante@central.edu',
        password: 'Password123',
        role: 'STUDENT',
      });

      for (const account of [
        { email: '  ADMIN@CENTRAL.EDU ', expectedRole: 'ADMIN' },
        { email: 'profe@central.edu', expectedRole: 'TEACHER' },
        { email: 'estudiante@central.edu', expectedRole: 'STUDENT' },
      ]) {
        const loginRes = await request(app).post('/api/v1/auth/login').send({
          email: account.email,
          password: 'Password123',
        });

        expect(loginRes.status).toBe(200);
        const loginData = loginRes.body.data as LoginData;
        expect(loginData.accessToken).toBeTypeOf('string');
        expect(loginData.user.role).toBe(account.expectedRole);
        expect(JSON.stringify(loginRes.body)).not.toContain('passwordHash');
      }
    });

    it('returns identical generic 401 INVALID_CREDENTIALS for nonexistent email and wrong password', async () => {
      await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Instituto Central',
        name: 'Admin Central',
        email: 'admin@central.edu',
        password: 'Password123',
      });

      const unknownRes = await request(app).post('/api/v1/auth/login').send({
        email: 'noexiste@central.edu',
        password: 'Password123',
      });

      const wrongPassRes = await request(app).post('/api/v1/auth/login').send({
        email: 'admin@central.edu',
        password: 'WrongPassword1',
      });

      expect(unknownRes.status).toBe(401);
      expect(wrongPassRes.status).toBe(401);
      expect(unknownRes.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(wrongPassRes.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(unknownRes.body.error.message).toBe(wrongPassRes.body.error.message);
    });

    it('blocks login with 403 when user or institution is inactive', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Instituto Delta',
        name: 'Admin Delta',
        email: 'admin@delta.edu',
        password: 'Password123',
      });
      const data = regRes.body.data as RegisterData;

      await prisma.user.update({
        where: { id: data.user.id },
        data: { isActive: false },
      });

      const inactiveUserRes = await request(app).post('/api/v1/auth/login').send({
        email: 'admin@delta.edu',
        password: 'Password123',
      });
      expect(inactiveUserRes.status).toBe(403);
      expect(inactiveUserRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');

      await prisma.user.update({
        where: { id: data.user.id },
        data: { isActive: true },
      });
      await prisma.institution.update({
        where: { id: data.institution.id },
        data: { isActive: false },
      });

      const inactiveInstRes = await request(app).post('/api/v1/auth/login').send({
        email: 'admin@delta.edu',
        password: 'Password123',
      });
      expect(inactiveInstRes.status).toBe(403);
      expect(inactiveInstRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');
    });

    it('enforces rate limiting with 429 RATE_LIMIT_EXCEEDED on auth endpoints', async () => {
      const limitedApp = createApp({ authRateLimit: { windowMs: 60_000, max: 3 } });

      for (let i = 0; i < 3; i += 1) {
        const res = await request(limitedApp).post('/api/v1/auth/login').send({
          email: 'nobody@test.edu',
          password: 'Password123',
        });
        expect(res.status).toBe(401);
      }

      const blockedRes = await request(limitedApp).post('/api/v1/auth/login').send({
        email: 'nobody@test.edu',
        password: 'Password123',
      });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.success).toBe(false);
      expect(blockedRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
      expect(blockedRes.body.error.traceId).toBeTruthy();
    });

    it('uses independent rate limiters for register and login', async () => {
      const limitedApp = createApp({ authRateLimit: { windowMs: 60_000, max: 1 } });

      const registerRes = await request(limitedApp).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Límite',
        name: 'Admin Límite',
        email: 'admin@limite.edu',
        password: 'Password123',
      });
      expect(registerRes.status).toBe(201);

      const firstLoginRes = await request(limitedApp).post('/api/v1/auth/login').send({
        email: 'nobody@limite.edu',
        password: 'Password123',
      });
      expect(firstLoginRes.status).toBe(401);

      const secondLoginRes = await request(limitedApp).post('/api/v1/auth/login').send({
        email: 'nobody@limite.edu',
        password: 'Password123',
      });
      expect(secondLoginRes.status).toBe(429);
      expect(secondLoginRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');

      const secondRegisterRes = await request(limitedApp).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Límite Dos',
        name: 'Admin Límite Dos',
        email: 'admin2@limite.edu',
        password: 'Password123',
      });
      expect(secondRegisterRes.status).toBe(429);
      expect(secondRegisterRes.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('3. Consulta de Perfil e Institución (GET /api/v1/auth/me & GET /api/v1/institutions/me)', () => {
    it('allows all authenticated roles to query their own profile and institution without secrets', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Horizonte',
        name: 'Admin Horizonte',
        email: 'admin@horizonte.edu',
        password: 'Password123',
      });
      const regData = regRes.body.data as RegisterData;

      await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${regData.accessToken}`)
        .send({
          name: 'Profe Horizonte',
          email: 'profe@horizonte.edu',
          password: 'Password123',
          role: 'TEACHER',
        });

      const teacherLogin = await request(app).post('/api/v1/auth/login').send({
        email: 'profe@horizonte.edu',
        password: 'Password123',
      });
      const teacherToken = (teacherLogin.body.data as LoginData).accessToken;

      const meRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${teacherToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data).toEqual({
        id: expect.any(String),
        name: 'Profe Horizonte',
        email: 'profe@horizonte.edu',
        role: 'TEACHER',
        institutionId: regData.institution.id,
      });
      expect(JSON.stringify(meRes.body)).not.toContain('passwordHash');

      const instRes = await request(app)
        .get('/api/v1/institutions/me')
        .set('Authorization', `Bearer ${teacherToken}`);

      expect(instRes.status).toBe(200);
      expect(instRes.body.data).toEqual({
        id: regData.institution.id,
        name: 'Colegio Horizonte',
        slug: 'colegio-horizonte',
        isActive: true,
        createdAt: expect.any(String),
      });
    });

    it('rejects unauthenticated, malformed, or expired tokens with 401', async () => {
      const noHeader = await request(app).get('/api/v1/auth/me');
      expect(noHeader.status).toBe(401);

      const badScheme = await request(app)
        .get('/api/v1/institutions/me')
        .set('Authorization', 'Basic abc123');
      expect(badScheme.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: 'u1', role: 'ADMIN', institutionId: 'i1' },
        env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '-10s' },
      );
      const expiredRes = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('returns 403 ACCOUNT_OR_INSTITUTION_INACTIVE on all protected endpoints when user or institution is deactivated after token issuance', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Colegio Sol',
        name: 'Admin Sol',
        email: 'admin@sol.edu',
        password: 'Password123',
      });
      const regData = regRes.body.data as RegisterData;
      const authorization = `Bearer ${regData.accessToken}`;

      const assertAllProtectedEndpointsRejectInactive = async (
        attemptedEmail: string,
      ): Promise<void> => {
        const meRes = await request(app).get('/api/v1/auth/me').set('Authorization', authorization);
        expect(meRes.status).toBe(403);
        expect(meRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');

        const instRes = await request(app)
          .get('/api/v1/institutions/me')
          .set('Authorization', authorization);
        expect(instRes.status).toBe(403);
        expect(instRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');

        const listRes = await request(app).get('/api/v1/users').set('Authorization', authorization);
        expect(listRes.status).toBe(403);
        expect(listRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');

        const createRes = await request(app)
          .post('/api/v1/users')
          .set('Authorization', authorization)
          .send({
            name: 'Usuario Bloqueado',
            email: attemptedEmail,
            password: 'Password123',
            role: 'TEACHER',
          });
        expect(createRes.status).toBe(403);
        expect(createRes.body.error.code).toBe('ACCOUNT_OR_INSTITUTION_INACTIVE');

        const attemptedUser = await prisma.user.findUnique({
          where: { email: attemptedEmail },
        });
        expect(attemptedUser).toBeNull();
      };

      await prisma.user.update({
        where: { id: regData.user.id },
        data: { isActive: false },
      });

      await assertAllProtectedEndpointsRejectInactive('nuevo-inactivo@sol.edu');

      await prisma.user.update({
        where: { id: regData.user.id },
        data: { isActive: true },
      });
      await prisma.institution.update({
        where: { id: regData.institution.id },
        data: { isActive: false },
      });

      await assertAllProtectedEndpointsRejectInactive('nuevo-institucion-inactiva@sol.edu');
    });

    it('returns 401 UNAUTHORIZED when a valid token references a nonexistent user', async () => {
      const ghostToken = jwt.sign(
        {
          sub: '00000000-0000-4000-8000-000000000000',
          role: 'ADMIN',
          institutionId: '00000000-0000-4000-8000-000000000001',
        },
        env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '1h' },
      );

      const res = await request(app)
        .get('/api/v1/users')
        .set('Authorization', `Bearer ${ghostToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('4. Creación de Profesores y Estudiantes (POST /api/v1/users)', () => {
    it('allows ADMIN to create TEACHER and STUDENT and ignores foreign institutionId in body', async () => {
      const instARes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución A',
        name: 'Admin A',
        email: 'admin@a.edu',
        password: 'Password123',
      });
      const instA = instARes.body.data as RegisterData;

      const instBRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución B',
        name: 'Admin B',
        email: 'admin@b.edu',
        password: 'Password123',
      });
      const instB = instBRes.body.data as RegisterData;

      const teacherRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({
          name: 'Docente A',
          email: 'docente@a.edu',
          password: 'Password123',
          role: 'TEACHER',
          institutionId: instB.institution.id, // Must be ignored
        });

      expect(teacherRes.status).toBe(201);
      const createdTeacher = teacherRes.body.data as UserPublicItem;
      expect(createdTeacher.role).toBe('TEACHER');
      expect(createdTeacher.institutionId).toBe(instA.institution.id);
      expect(JSON.stringify(teacherRes.body)).not.toContain('passwordHash');

      const studentRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({
          name: 'Alumno A',
          email: 'alumno@a.edu',
          password: 'Password123',
          role: 'STUDENT',
        });

      expect(studentRes.status).toBe(201);
      expect((studentRes.body.data as UserPublicItem).role).toBe('STUDENT');
      expect((studentRes.body.data as UserPublicItem).institutionId).toBe(instA.institution.id);
    });

    it('forbids creating ADMIN or unknown roles and rejects global email duplicates', async () => {
      const instARes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución A',
        name: 'Admin A',
        email: 'admin@a.edu',
        password: 'Password123',
      });
      const instA = instARes.body.data as RegisterData;

      const instBRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución B',
        name: 'Admin B',
        email: 'admin@b.edu',
        password: 'Password123',
      });
      const instB = instBRes.body.data as RegisterData;

      const adminRoleRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({
          name: 'Segundo Admin',
          email: 'admin2@a.edu',
          password: 'Password123',
          role: 'ADMIN',
        });
      expect(adminRoleRes.status).toBe(400);
      expect(adminRoleRes.body.error.code).toBe('VALIDATION_ERROR');

      const crossInstDupRes = await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instB.accessToken}`)
        .send({
          name: 'Duplicado',
          email: 'ADMIN@A.EDU',
          password: 'Password123',
          role: 'TEACHER',
        });
      expect(crossInstDupRes.status).toBe(409);
      expect(crossInstDupRes.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('blocks TEACHER and STUDENT from creating users with 403 FORBIDDEN_ROLE', async () => {
      const regRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución RBAC',
        name: 'Admin RBAC',
        email: 'admin@rbac.edu',
        password: 'Password123',
      });
      const adminToken = (regRes.body.data as RegisterData).accessToken;

      await request(app).post('/api/v1/users').set('Authorization', `Bearer ${adminToken}`).send({
        name: 'Profe RBAC',
        email: 'profe@rbac.edu',
        password: 'Password123',
        role: 'TEACHER',
      });

      await request(app).post('/api/v1/users').set('Authorization', `Bearer ${adminToken}`).send({
        name: 'Student RBAC',
        email: 'student@rbac.edu',
        password: 'Password123',
        role: 'STUDENT',
      });

      const teacherToken = (
        (
          await request(app).post('/api/v1/auth/login').send({
            email: 'profe@rbac.edu',
            password: 'Password123',
          })
        ).body.data as LoginData
      ).accessToken;

      const studentToken = (
        (
          await request(app).post('/api/v1/auth/login').send({
            email: 'student@rbac.edu',
            password: 'Password123',
          })
        ).body.data as LoginData
      ).accessToken;

      for (const token of [teacherToken, studentToken]) {
        const res = await request(app)
          .post('/api/v1/users')
          .set('Authorization', `Bearer ${token}`)
          .send({
            name: 'No Permitido',
            email: 'nopermitido@rbac.edu',
            password: 'Password123',
            role: 'STUDENT',
          });
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe('FORBIDDEN_ROLE');
      }
    });
  });

  describe('5. Consulta del Directorio Institucional (GET /api/v1/users)', () => {
    it('supports pagination, role filtering, strict tenant isolation, and blocks non-ADMIN roles', async () => {
      const instARes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución Uno',
        name: 'Admin Uno',
        email: 'admin@uno.edu',
        password: 'Password123',
      });
      const instA = instARes.body.data as RegisterData;

      const instBRes = await request(app).post('/api/v1/auth/register').send({
        institutionName: 'Institución Dos',
        name: 'Admin Dos',
        email: 'admin@dos.edu',
        password: 'Password123',
      });
      const instB = instBRes.body.data as RegisterData;

      await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({ name: 'Profe A1', email: 'pa1@uno.edu', password: 'Password123', role: 'TEACHER' });

      await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({
          name: 'Alumno A1',
          email: 'aa1@uno.edu',
          password: 'Password123',
          role: 'STUDENT',
        });

      await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instA.accessToken}`)
        .send({
          name: 'Alumno A2',
          email: 'aa2@uno.edu',
          password: 'Password123',
          role: 'STUDENT',
        });

      await request(app)
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${instB.accessToken}`)
        .send({ name: 'Profe B1', email: 'pb1@dos.edu', password: 'Password123', role: 'TEACHER' });

      // Page 1, limit 2 across Institution A (1 ADMIN + 1 TEACHER + 2 STUDENTS = 4 users)
      const page1Res = await request(app)
        .get('/api/v1/users?page=1&limit=2')
        .set('Authorization', `Bearer ${instA.accessToken}`);

      expect(page1Res.status).toBe(200);
      expect(page1Res.body.meta).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
      expect(page1Res.body.data).toHaveLength(2);

      // Page 2, limit 2
      const page2Res = await request(app)
        .get('/api/v1/users?page=2&limit=2')
        .set('Authorization', `Bearer ${instA.accessToken}`);

      expect(page2Res.status).toBe(200);
      expect(page2Res.body.data).toHaveLength(2);

      const allInstAItems = [
        ...(page1Res.body.data as UserPublicItem[]),
        ...(page2Res.body.data as UserPublicItem[]),
      ];
      expect(allInstAItems.every((u) => u.institutionId === instA.institution.id)).toBe(true);
      expect(allInstAItems.some((u) => u.email === 'pb1@dos.edu')).toBe(false);
      expect(JSON.stringify(allInstAItems)).not.toContain('passwordHash');

      // Filter by TEACHER
      const teachersRes = await request(app)
        .get('/api/v1/users?role=TEACHER')
        .set('Authorization', `Bearer ${instA.accessToken}`);
      expect(teachersRes.status).toBe(200);
      expect(teachersRes.body.meta.total).toBe(1);
      expect((teachersRes.body.data as UserPublicItem[])[0]?.email).toBe('pa1@uno.edu');

      // Filter by STUDENT
      const studentsRes = await request(app)
        .get('/api/v1/users?role=STUDENT')
        .set('Authorization', `Bearer ${instA.accessToken}`);
      expect(studentsRes.status).toBe(200);
      expect(studentsRes.body.meta.total).toBe(2);

      // Invalid role filter (?role=ADMIN)
      const invalidFilterRes = await request(app)
        .get('/api/v1/users?role=ADMIN')
        .set('Authorization', `Bearer ${instA.accessToken}`);
      expect(invalidFilterRes.status).toBe(400);
      expect(invalidFilterRes.body.error.code).toBe('VALIDATION_ERROR');

      // TEACHER and STUDENT blocked with 403
      const teacherToken = (
        (
          await request(app)
            .post('/api/v1/auth/login')
            .send({ email: 'pa1@uno.edu', password: 'Password123' })
        ).body.data as LoginData
      ).accessToken;

      const studentToken = (
        (
          await request(app)
            .post('/api/v1/auth/login')
            .send({ email: 'aa1@uno.edu', password: 'Password123' })
        ).body.data as LoginData
      ).accessToken;

      for (const token of [teacherToken, studentToken]) {
        const forbiddenRes = await request(app)
          .get('/api/v1/users')
          .set('Authorization', `Bearer ${token}`);
        expect(forbiddenRes.status).toBe(403);
        expect(forbiddenRes.body.error.code).toBe('FORBIDDEN_ROLE');
      }
    });
  });
});
