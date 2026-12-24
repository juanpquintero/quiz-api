# Bitácora de Sprint Activo — `quiz-api`

> **Instrucciones para el Desarrollador:** Registrar aquí los archivos creados/modificados y decisiones menores de implementación al finalizar cada tarea, antes de entregar a QA.

---

## Sprint 1 — Requerimiento 1: `registro-institucional-y-gestion-usuarios`

- **Estado:** Implementado, corregido tras QA y verificado (Listo para re-QA).
- **Resumen técnico de implementación:**
  - **Configuración e infraestructura inicial:**
    - Creados `package.json`, `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs`, `.prettierrc`, `vitest.config.ts` y `.env.example`.
    - Generada la migración inicial de Prisma (`prisma/migrations/20261213062731_init_institutions_and_users/migration.sql`) para `institutions`, `users` y enum `Role`.
  - **Configuración y capa compartida (`src/config/`, `src/shared/`, `src/app.ts`, `src/server.ts`):**
    - `src/config/env.ts`: Validación fail-fast con Zod de todas las variables de entorno (incluyendo restricción de `CORS_ORIGIN` explícito en producción).
    - `src/config/database.ts`: Instancia singleton de `PrismaClient` y helper `disconnectDatabase`.
    - `src/config/logger.ts`: Logger estructurado Pino con redacción de `req.headers.authorization`, `password` y `passwordHash`.
    - `src/shared/errors/app-error.ts`: Implementación de jerarquía `AppError` (`ValidationError`, `BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `RateLimitError`, `ServiceUnavailableError`).
    - `src/shared/utils/security.contracts.ts`, `src/shared/utils/async-handler.ts`, `src/shared/utils/prisma-errors.ts`, `src/shared/utils/validation.ts`: Helpers de normalización de email/slug, hashing `bcryptjs`, JWT `HS256`, captura de `P2002` y esquemas Zod compartidos.
    - `src/shared/middlewares/`: `requestIdMiddleware`, `authenticate`, `authorizeRoles`, `validateRequest`, `createAuthRateLimiter` / `authRateLimiter`, y `errorHandler`.
    - `src/app.ts` y `src/server.ts`: Pipeline Express (`requestId`, `pino-http`, `helmet`, `cors`, `express.json({ limit: '100kb' })`), endpoint `GET /health` con verificación de BD y graceful shutdown ante `SIGINT`/`SIGTERM`.
  - **Módulos funcionales (`src/modules/`):**
    - `auth`: Registro público atómico (`POST /api/v1/auth/register`) mediante `prisma.$transaction`, validación estricta contra campos no autorizados (`role`, `institutionId`), login con validación de estado activo (`user.isActive && institution.isActive`) y respuesta genérica ante credenciales inválidas (`POST /api/v1/auth/login`), y consulta de perfil (`GET /api/v1/auth/me`).
    - `institutions`: Consulta de institución del usuario autenticado (`GET /api/v1/institutions/me`) validando `institution.isActive`.
    - `users`: Alta exclusiva por `ADMIN` de cuentas `TEACHER`/`STUDENT` heredando `institutionId` exclusivamente del JWT e ignorando cualquier `institutionId` en el body (`POST /api/v1/users`), y listado paginado con filtro opcional por rol y aislamiento multi-institución (`GET /api/v1/users`).
  - **Pruebas (`tests/unit/` y `tests/integration/`):**
    - Unitarias: `security.test.ts`, `mappers.test.ts`, `auth.service.test.ts`, `institutions.service.test.ts`, `users.service.test.ts`.
    - Integración HTTP (`supertest` + PostgreSQL): `health.test.ts` y `auth-institutions-users.test.ts`.
- **Correcciones aplicadas tras reporte QA (PR #1):**
  - `src/shared/middlewares/authenticate.middleware.ts`: Ahora revalida en BD el usuario y su institución en cada request protegido. Responde `401 UNAUTHORIZED` si el usuario no existe o el claim `sub` no es un UUID válido, y `403 ACCOUNT_OR_INSTITUTION_INACTIVE` si el usuario o la institución están inactivos. Además, `req.user` se sincroniza con los datos vigentes de BD (`role` e `institutionId`).
  - `src/modules/auth/auth.routes.ts` y `src/app.ts`: Se instancian rate limiters independientes para `POST /register` y `POST /login`, evitando que consuman el mismo cupo por IP.
  - `tests/integration/auth-institutions-users.test.ts`: Se agregaron escenarios negativos de usuario/institución inactivos sobre `GET /auth/me`, `GET /institutions/me`, `GET /users` y `POST /users` (verificando que no se crea el usuario), `401` para token de usuario inexistente y prueba de rate limiters independientes entre registro y login.
  - `docs/changelog/active_sprint.md`: Se reemplazaron enlaces absolutos locales por rutas relativas al repositorio y se eliminó la mención a la creación de `.gitignore`, que ya existía en `main`.
- **Correcciones aplicadas tras re-QA (observaciones no bloqueantes):**
  - `src/shared/middlewares/authenticate.middleware.ts`: La consulta de usuario + institución se extrajo a `AuthRepository` (`findUserWithInstitutionById`), manteniendo estricta la frontera de capas sin acceso directo a Prisma desde el middleware.
  - Reutilización de la cuenta cargada en el request: `authenticate` adjunta `req.authAccount` y los controladores/servicios de `GET /auth/me` (`src/modules/auth/`) y `GET /institutions/me` (`src/modules/institutions/`) la consumen como dato precargado, evitando una segunda consulta a BD por request.
  - `tests/unit/auth.service.test.ts` y `tests/unit/institutions.service.test.ts`: Se agregaron pruebas que verifican que los servicios reutilizan la entidad precargada sin invocar nuevamente al repositorio.
- **Notas técnicas:**
  - En `src/config/env.ts` se utiliza `process.loadEnvFile` nativo de Node.js (cuando existe `.env` y `NODE_ENV !== 'test'`) para respetar el stack aprobado sin incorporar paquetes fuera de la lista autorizada.
  - Los repositorios capturan `PrismaClientKnownRequestError` (`P2002`) para mapear condiciones de carrera a `ConflictError` (`409`) manteniendo desacoplados los servicios.
  - Alinear `.env.example` y `vitest.config.ts` con los puertos y credenciales locales definidos en `docker-compose.yml` (`5432` dev / `5433` test), permitiendo sobreescritura por variables de entorno.
