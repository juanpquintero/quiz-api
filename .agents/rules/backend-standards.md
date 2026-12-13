# Reglas del Proyecto: Estándares de Arquitectura e Implementación (`quiz-api`)

> **Emitido por:** Software Architect  
> **Aplicación:** Obligatoria para todo desarrollo en `quiz-api` (complementa `docs/ARCHITECTURE.md` y `docs/contracts/`).

---

## 1. Fronteras de Capas (Modular Layered Architecture)

El flujo de dependencias es estrictamente unidireccional:
`Routes -> Middlewares -> Controller -> Service -> Repository -> Prisma / DB`

1. **`*.routes.ts`**: Solo declara endpoints, middlewares (`authRateLimiter`, `authenticate`, `authorizeRoles`, `validateRequest`) y delegación al controlador. Cero lógica condicional o acceso a datos.
2. **`*.controller.ts`**: Solo extrae datos validados (`req.body`, `req.query`, `req.params`, `req.user`), llama al `Service` y formatea la respuesta estándar `{ success: true, data, meta? }`. Prohibido importar `prisma` o contener reglas de negocio.
3. **`*.service.ts`**: Concentra todas las invariantes de negocio, validaciones de propiedad/estado activo, normalización de datos y orquestación de transacciones. Prohibido importar tipos o objetos HTTP de Express (`Request`, `Response`, `NextFunction`).
4. **`*.repository.ts`**: Encapsula consultas Prisma y transacciones. No toma decisiones de autorización HTTP ni lanza respuestas de Express.
5. **`*.mapper.ts`**: Funciones puras que convierten entidades de dominio/BD a DTOs públicos. Prohibido retornar entidades crudas de Prisma al cliente.

## 2. Seguridad y Multi-Tenancy (Aislamiento por Institución)

1. **Tenant Scoping obligatorio:** Todo acceso a recursos de negocio debe filtrarse por `institutionId` proveniente de `req.user.institutionId` (extraído del JWT verificado), jamás desde `req.body`, `req.query` o `req.params`.
2. **Protección de secretos:** `password` y `passwordHash` jamás se retornan en respuestas HTTP ni se registran en logs de Pino. Redactar `req.headers.authorization` en `pino-http`.
3. **Hashing y JWT:** Usar `bcryptjs` con `saltRounds >= 10` (default `12` en producción) y JWT firmado con secreto validado en `src/config/env.ts` (`>= 32` caracteres).
4. **Estado activo:** Todo inicio de sesión (y consulta de perfil/institución) debe validar que tanto el usuario como su institución tengan `isActive === true`.
5. **Rate Limiting y Payload:** Limitar el cuerpo JSON a `100kb` y aplicar `express-rate-limit` sobre `POST /api/v1/auth/register` y `POST /api/v1/auth/login`.

## 3. Calidad de Código TypeScript y Manejo de Errores

1. **TypeScript estricto:** `strict: true`, prohibido usar `any` implícito o explícito (preferir `unknown` con narrowing o tipos genéricos/Zod).
2. **Errores centralizados:** Toda condición de error conocida debe lanzar una subclase de `AppError` (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `RateLimitError`). Prohibido responder errores ad-hoc desde controladores o servicios sin pasar por `errorHandler`.
3. **Concurrencia en BD:** Capturar errores `P2002` (unique constraint) de Prisma y mapearlos a `ConflictError` (`409`).
4. **Variables de entorno:** Validar todo `process.env` al arranque con Zod en `src/config/env.ts` (fail-fast). Prohibido leer `process.env` directamente fuera de `src/config/env.ts`.

## 4. Pruebas y Gatekeeping de PR

1. Todo requerimiento debe incluir pruebas unitarias (`tests/unit/`) para invariantes de `Service` y `Mapper`, y pruebas de integración HTTP (`tests/integration/`) con `supertest` sobre PostgreSQL de pruebas.
2. Antes de abrir o actualizar un PR, deben pasar sin errores:
   - `lint` (ESLint + Prettier)
   - `typecheck` (`tsc --noEmit`)
   - `test` (unitarias + integración)
3. Actualizar `docs/changelog/active_sprint.md` en cada entrega y respetar Conventional Commits.
