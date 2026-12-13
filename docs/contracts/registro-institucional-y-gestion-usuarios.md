# Contrato Técnico: Registro Institucional, Acceso y Gestión de Integrantes

> **Feature asociada:** [registro-institucional-y-gestion-usuarios.md](../features/registro-institucional-y-gestion-usuarios.md)  
> **Criterios QA:** [registro-institucional-y-gestion-usuarios.md](../qa/registro-institucional-y-gestion-usuarios.md)  
> **Arquitectura base:** [ARCHITECTURE.md](../ARCHITECTURE.md)  
> **Categoría:** ✨ Feature  
> **Identificador:** `registro-institucional-y-gestion-usuarios`  
> **Prioridad:** Alta (Requerimiento 1 — Base habilitante v1)  
> **Responsable:** Software Architect

---

## 1. Propósito y Alcance Técnico

Este documento establece los **lineamientos obligatorios, contratos de datos, esquema de base de datos, flujos de secuencia y criterios de implementación** para que el Desarrollador implemente el Requerimiento 1 sobre `quiz-api`.

### Módulos y Capacidades Incluidas
1. **Fundación de la API (`config`, `shared`, `app`, `server`, `/health`)**:
   - Validación fail-fast de variables de entorno (`env.ts`).
   - Instancia singleton de Prisma (`database.ts`) y logger estructurado Pino (`logger.ts`).
   - Middlewares globales (`helmet`, `cors`, `express.json({ limit: '100kb' })`, `requestId`, `pino-http`, `errorHandler`).
   - Middlewares de seguridad/validación (`authenticate`, `authorizeRoles`, `validateRequest`, `authRateLimiter`).
   - Endpoint de monitoreo `GET /health`.
2. **Módulo `auth` (`/api/v1/auth`)**:
   - `POST /api/v1/auth/register`: Registro público atómico de nueva institución + primer `ADMIN` + emisión inmediata de JWT.
   - `POST /api/v1/auth/login`: Autenticación por email y contraseña con validación de estado activo (`user.isActive && institution.isActive`).
   - `GET /api/v1/auth/me`: Consulta del perfil del usuario autenticado desde BD.
3. **Módulo `institutions` (`/api/v1/institutions`)**:
   - `GET /api/v1/institutions/me`: Consulta de los datos generales de la institución del usuario autenticado.
4. **Módulo `users` (`/api/v1/users`)**:
   - `POST /api/v1/users`: Alta de usuarios `TEACHER` o `STUDENT` exclusiva para `ADMIN`, heredando `institutionId` del token.
   - `GET /api/v1/users`: Listado paginado de integrantes de la institución del `ADMIN` con filtro opcional por rol (`TEACHER` | `STUDENT`).

### Fuera de Alcance en Este Entrega
- Módulos `quizzes` y `submissions` (pertenecen a los Requerimientos 2 y 3).
- Endpoints de edición (`PATCH`/`PUT`), desactivación o eliminación (`DELETE`) de usuarios o instituciones.
- Recuperación de contraseña, refresh tokens o verificación de correo por email externo.
- Creación de `ADMIN` adicionales vía `POST /api/v1/users`.

---

## 2. Versiones y Dependencias Aprobadas (Setup Inicial)

El repositorio inicia desde cero en código fuente. El Desarrollador debe inicializar el proyecto Node.js + TypeScript respetando exactamente el stack aprobado en `docs/ARCHITECTURE.md`:

| Categoría | Paquetes aprobados | Notas de configuración |
| :--- | :--- | :--- |
| **Runtime & Lenguaje** | `typescript`, `tsx`, `@types/node` | Node.js `>=20.0.0`, `"strict": true` en `tsconfig.json`. |
| **Framework HTTP** | `express`, `@types/express` | Express v4.x (`^4.21.x`) o v5.x; usar wrapper `asyncHandler` si es v4. |
| **Validación** | `zod` | Validación de `env`, `body`, `query` y `params`. |
| **ORM & BD** | `prisma` (`^6.x`), `@prisma/client` (`^6.x`) | PostgreSQL con migraciones versionadas en `prisma/migrations/`. |
| **Auth & Crypto** | `jsonwebtoken`, `@types/jsonwebtoken`, `bcryptjs`, `@types/bcryptjs` | JWT `HS256`; `bcryptjs` con factor de coste `>= 10` (recomendado `12`, o `10` en tests si aplica vía config). |
| **Seguridad HTTP** | `helmet`, `cors`, `express-rate-limit` | Rate limiter dedicado en `/api/v1/auth/register` y `/api/v1/auth/login`. |
| **Observabilidad** | `pino`, `pino-http`, `pino-pretty` (dev) | Redactar `req.headers.authorization`, `password` y `passwordHash`. |
| **Testing & Calidad** | `vitest`, `supertest`, `@types/supertest`, `eslint`, `prettier` | Scripts obligatorios: `lint`, `typecheck`, `test`, `test:unit`, `test:integration`, `build`. |

> **Variables de entorno obligatorias (`.env.example` y `src/config/env.ts`):**
> - `NODE_ENV`: `'development' | 'test' | 'production'` (default `'development'`)
> - `PORT`: número entero (default `3000`)
> - `DATABASE_URL`: string URL PostgreSQL válida (requerida)
> - `JWT_SECRET`: string mínimo 32 caracteres (requerida)
> - `JWT_EXPIRES_IN`: string (default `'1d'`)
> - `CORS_ORIGIN`: string (default `'*'` en dev/test; explícito en prod)
> - `BCRYPT_SALT_ROUNDS`: número entero `>= 10` (default `12`)
> - `RATE_LIMIT_WINDOW_MS`: número entero positivo (default `900000` — 15 min)
> - `RATE_LIMIT_AUTH_MAX`: número entero positivo (default `20` en dev/prod; configurable en test)

---

## 3. Blueprints de Flujo y Seguridad (Mermaid)

### 3.1 Pipeline de Request, Seguridad y Errores

```mermaid
flowchart LR
    Req["HTTP Request"] --> ReqId["requestId Middleware"]
    ReqId --> Pino["pino-http (redacted)"]
    Pino --> HelmetCors["helmet + cors + json(100kb)"]
    HelmetCors --> RateLimit{"¿Ruta /auth/register o /auth/login?"}
    RateLimit -- Sí --> RL["authRateLimiter (429 si excede)"]
    RateLimit -- No --> AuthCheck
    RL --> AuthCheck{"¿Ruta protegida?"}
    AuthCheck -- No --> Val["validateRequest(zodSchema)"]
    AuthCheck -- Sí --> AuthN["authenticate (JWT -> req.user)"]
    AuthN --> ActiveCheck["Validar estructura de claims"]
    ActiveCheck --> RBAC{"¿Requiere rol específico?"}
    RBAC -- Sí --> AuthZ["authorizeRoles(...roles)"]
    RBAC -- No --> Val
    AuthZ --> Val
    Val --> Ctrl["Controller"]
    Ctrl --> Svc["Service (Invariantes + Tenant Scoping)"]
    Svc --> Repo["Repository (Prisma / $transaction)"]
    Repo --> Mapper["Mapper (DTO sin secretos)"]
    Mapper --> Res["200 / 201 { success: true, data, meta? }"]
    AuthN -.-> Err["errorHandler (AppError -> JSON + traceId)"]
    AuthZ -.-> Err
    Val -.-> Err
    Svc -.-> Err
    Repo -.-> Err
```

### 3.2 Flujo de Login con Validación de Estado Activo

```mermaid
sequenceDiagram
    actor User as Usuario (ADMIN / TEACHER / STUDENT)
    participant MW as RateLimit + Zod
    participant Ctrl as AuthController
    participant Svc as AuthService
    participant Repo as AuthRepository
    participant DB as PostgreSQL

    User->>MW: POST /api/v1/auth/login ({ email, password })
    MW->>Ctrl: email normalizado (lowercase, trim), password
    Ctrl->>Svc: login({ email, password })
    Svc->>Repo: findUserWithInstitutionByEmail(email)
    Repo->>DB: SELECT user JOIN institution WHERE email = ?
    alt Usuario no encontrado
        Svc-->>User: 401 Unauthorized (INVALID_CREDENTIALS)
    else Usuario encontrado
        Svc->>Svc: verifyPassword(password, user.passwordHash)
        alt Contraseña incorrecta
            Svc-->>User: 401 Unauthorized (INVALID_CREDENTIALS)
        else Contraseña válida
            alt !user.isActive || !user.institution.isActive
                Svc-->>User: 403 Forbidden (ACCOUNT_OR_INSTITUTION_INACTIVE)
            else Ambos activos
                Svc->>Svc: signAccessToken({ sub, role, institutionId })
                Svc-->>Ctrl: { accessToken, user: UserAuthDTO }
                Ctrl-->>User: 200 OK
            end
        end
    end
```

### 3.3 Flujo de Consulta de Directorio Institucional (`GET /api/v1/users`)

```mermaid
sequenceDiagram
    actor Admin as ADMIN autenticado
    participant MW as authenticate + authorizeRoles('ADMIN') + validateRequest
    participant Ctrl as UserController
    participant Svc as UserService
    participant Repo as UserRepository
    participant DB as PostgreSQL

    Admin->>MW: GET /api/v1/users?role=TEACHER&page=1&limit=20
    MW->>Ctrl: req.user = { userId, role: 'ADMIN', institutionId }
    Ctrl->>Svc: listUsers(req.user.institutionId, { role, page, limit })
    Svc->>Repo: findManyByInstitution({ institutionId, role, skip, take })
    Repo->>DB: SELECT ... WHERE institution_id = ? [AND role = ?] + COUNT(*)
    DB-->>Repo: { items, total }
    Repo-->>Svc: { items, total }
    Svc->>Svc: Mapear items con toUserPublicDTO (sin passwordHash)
    Svc-->>Ctrl: { items: UserPublicDTO[], meta: { page, limit, total, totalPages } }
    Ctrl-->>Admin: 200 OK
```

---

## 4. Esquema de Base de Datos (`prisma/schema.prisma`)

Para el Requerimiento 1 deben existir exactamente los modelos `Institution` y `User`, además del enum `Role` (que ya deja listos los 3 roles del dominio):

- **`Role` enum:** `ADMIN`, `TEACHER`, `STUDENT`.
- **`Institution` (`institutions`):**
  - `id`: `String @id @default(uuid()) @db.Uuid`
  - `name`: `String @db.VarChar(150)`
  - `slug`: `String @unique @db.VarChar(160)`
  - `isActive`: `Boolean @default(true) @map("is_active")`
  - `createdAt`: `DateTime @default(now()) @map("created_at")`
  - `updatedAt`: `DateTime @updatedAt @map("updated_at")`
  - Relación: `users User[]`
- **`User` (`users`):**
  - `id`: `String @id @default(uuid()) @db.Uuid`
  - `institutionId`: `String @map("institution_id") @db.Uuid`
  - `name`: `String @db.VarChar(150)`
  - `email`: `String @unique @db.VarChar(255)` (almacenado siempre en minúsculas y sin espacios extremos)
  - `passwordHash`: `String @map("password_hash") @db.VarChar(255)`
  - `role`: `Role`
  - `isActive`: `Boolean @default(true) @map("is_active")`
  - `createdAt`: `DateTime @default(now()) @map("created_at")`
  - `updatedAt`: `DateTime @updatedAt @map("updated_at")`
  - Relación: `institution Institution @relation(fields: [institutionId], references: [id], onDelete: Restrict)`
  - Índices recomendados: `@@index([institutionId])` y `@@index([institutionId, role])` para optimizar el directorio institucional filtrado y paginado.

> **Nota de unicidad de institución:** Además de `slug @unique`, el servicio debe normalizar el nombre de institución a `slug` (minúsculas, sin diacríticos, caracteres no alfanuméricos convertidos en guiones `-`, sin guiones repetidos ni en extremos). Si el `slug` resultante es vacío (p. ej. solo símbolos), rechazar con `400 Bad Request`. Si `slug` o `name` normalizado ya existen, responder `409 Conflict`.

---

## 5. Contratos de Endpoints, Validación Zod y DTOs

### 5.1 Estándar de Respuesta Envolvente

Todas las respuestas bajo `/api/v1` siguen estrictamente:

- **Éxito:** `{ "success": true, "data": T, "meta"?: PaginationMeta }`
- **Error:** `{ "success": false, "error": { "code": ErrorCode, "message": string, "details"?: ErrorDetail[], "traceId": string } }`

### 5.2 Reglas de Validación de Entrada (Zod)

| Endpoint | Schema & Reglas Estrictas | Comportamiento ante Campos Extra / Inválidos |
| :--- | :--- | :--- |
| `POST /api/v1/auth/register` | `institutionName`: string trim (2..150)<br>`name`: string trim (2..150)<br>`email`: email trim lowercase (max 255)<br>`password`: string (8..128, al menos 1 mayúscula, 1 minúscula y 1 número) | Usar `.strict()` en el schema del `body` para que cualquier intento de enviar `role` (`TEACHER`, `STUDENT`, etc.) o `institutionId` sea rechazado explícitamente con `400 VALIDATION_ERROR`. |
| `POST /api/v1/auth/login` | `email`: email trim lowercase<br>`password`: string min(1) | Errores de formato -> `400 VALIDATION_ERROR`. Credenciales no coincidentes -> `401 INVALID_CREDENTIALS` con mensaje genérico. |
| `GET /api/v1/auth/me` | Header `Authorization: Bearer <token>` | Sin body ni query. Si el usuario o su institución fueron desactivados tras emitir el JWT, responder `403 ACCOUNT_OR_INSTITUTION_INACTIVE` (o `401` si el usuario no existe). |
| `GET /api/v1/institutions/me` | Header `Authorization: Bearer <token>` | Sin body ni query. Retorna la institución asociada al `req.user.institutionId`. |
| `POST /api/v1/users` | `name`: string trim (2..150)<br>`email`: email trim lowercase (max 255)<br>`password`: string (8..128, al menos 1 mayúscula, 1 minúscula y 1 número)<br>`role`: `z.enum(['TEACHER', 'STUDENT'])` | **Crucial (QA 4):** Usar strip por defecto (NO `.strict()`) respecto a `institutionId`, o ignorar explícitamente `institutionId` si viene en el body, asignando **siempre** `req.user.institutionId`. Si `role` es `ADMIN` u otro valor, rechazar con `400 VALIDATION_ERROR`. |
| `GET /api/v1/users` | Query:<br>`role`: `z.enum(['TEACHER', 'STUDENT']).optional()`<br>`page`: `z.coerce.number().int().min(1).default(1)`<br>`limit`: `z.coerce.number().int().min(1).max(100).default(20)` | Si `role` es un valor distinto a `TEACHER` o `STUDENT` (ej. `ADMIN` o inválido), rechazar con `400 VALIDATION_ERROR`. Siempre filtrar por `institutionId = req.user.institutionId`. Orden determinista: `createdAt DESC, id ASC`. |

### 5.3 Contratos de Salida (DTOs Públicos)

1. **`UserAuthDTO`** (usado en `register`, `login`, `GET /auth/me`):
   ```ts
   { id: string; name: string; email: string; role: Role; institutionId: string }
   ```
2. **`UserPublicDTO`** (usado en `POST /users` y elementos de `GET /users`):
   ```ts
   { id: string; name: string; email: string; role: Role; institutionId: string; isActive: boolean; createdAt: string }
   ```
3. **`InstitutionSummaryDTO`** (embebido en `POST /auth/register`):
   ```ts
   { id: string; name: string; slug: string }
   ```
4. **`InstitutionDetailDTO`** (usado en `GET /institutions/me`):
   ```ts
   { id: string; name: string; slug: string; isActive: boolean; createdAt: string }
   ```
5. **`PaginationMeta`**:
   ```ts
   { page: number; limit: number; total: number; totalPages: number }
   ```

> **Invariante de confidencialidad:** Ningún mapper o serializer puede incluir `passwordHash` ni propiedades internas no listadas en los DTOs anteriores.

---

## 6. Reglas de Errores y Manejo de Concurrencia

1. **Verificación previa + captura de race condition (`P2002`):**
   - Aunque el `Service` consulte previamente `findByEmail` y `findInstitutionBySlug`, dos peticiones concurrentes pueden pasar la lectura simultáneamente.
   - El `Repository` o el `Service` debe capturar el error `PrismaClientKnownRequestError` con código `P2002` y transformarlo en `ConflictError`:
     - En `POST /api/v1/auth/register`: `EMAIL_OR_INSTITUTION_EXISTS` (`409`) — o específico `EMAIL_ALREADY_EXISTS` / `INSTITUTION_ALREADY_EXISTS` según el campo en conflicto, manteniendo mensaje claro de conflicto.
     - En `POST /api/v1/users`: `EMAIL_ALREADY_EXISTS` (`409`).
2. **Mensajes genéricos en login:**
   - Tanto si el email no existe como si la contraseña no coincide, responder exactamente el mismo status (`401`), código (`INVALID_CREDENTIALS`) y mensaje (`"Credenciales inválidas"`).
3. **Diferenciación `401` vs `403`:**
   - `401 Unauthorized`: Ausencia de header `Authorization`, esquema distinto a `Bearer`, token malformado, firma inválida, token expirado o credenciales incorrectas en login.
   - `403 Forbidden`: Usuario autenticado cuyo `role` no está autorizado para el endpoint (`FORBIDDEN_ROLE`), o cuenta/institución inactiva (`ACCOUNT_OR_INSTITUTION_INACTIVE`).
4. **Rate Limiting (`429 Too Many Requests`):**
   - `express-rate-limit` aplicado en `POST /api/v1/auth/register` y `POST /api/v1/auth/login`.
   - Al superar el límite, responder en formato estándar `{ success: false, error: { code: "RATE_LIMIT_EXCEEDED", message: "...", traceId } }` con HTTP `429`.

---

## 7. Checklist de Implementación para el Desarrollador

1. Inicializar `package.json`, `tsconfig.json`, `.eslintrc.*` / `eslint.config.*`, `.prettierrc`, `.env.example` y `.gitignore`.
2. Completar las implementaciones sobre los contratos y esqueletos ya creados en `src/` y `prisma/schema.prisma`, sin modificar las firmas públicas ni violar fronteras entre capas.
3. Generar la primera migración de Prisma (`prisma/migrations/`) para `institutions` y `users`.
4. Implementar pruebas unitarias en `tests/unit/`:
   - Generación de `slug` y normalización de `email`.
   - Mappers (`toUserAuthDTO`, `toUserPublicDTO`, `toInstitutionSummaryDTO`, `toInstitutionDetailDTO`) garantizando ausencia total de `passwordHash`.
   - Servicios (`AuthService`, `InstitutionService`, `UserService`) con repositorios mockeados verificando todas las invariantes (transacción atómica, bloqueo inactivos, aislamiento por `institutionId`, ignorar `institutionId` ajeno en creación).
5. Implementar pruebas de integración HTTP (`tests/integration/`) con `supertest` cubriendo el 100% del checklist en [docs/qa/registro-institucional-y-gestion-usuarios.md](../qa/registro-institucional-y-gestion-usuarios.md).
6. Ejecutar `lint`, `typecheck` (`tsc --noEmit`) y `test` completo, documentar en `docs/changelog/active_sprint.md` y abrir el PR en GitHub siguiendo `.agents/agents/developer-agent.md`.
