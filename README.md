# quiz-api

API REST multi-institución para centros educativos, construida con Node.js, Express, TypeScript, Zod y Prisma (PostgreSQL).

Permite registrar una institución junto con su administrador inicial, autenticar usuarios por rol y gestionar el directorio de integrantes (profesores y estudiantes) dentro de cada institución.

## Estado actual

Implementado (Requerimiento 1: registro institucional y gestión de usuarios):

- Registro público de una nueva institución y su primer usuario `ADMIN`.
- Inicio de sesión con JWT.
- Consulta del perfil autenticado (`/me`).
- Consulta de la institución del usuario autenticado.
- Creación y listado de usuarios `TEACHER` / `STUDENT` (solo `ADMIN`, con aislamiento por institución).
- Endpoint de salud (`/health`) con verificación de conexión a base de datos.

Planificado (según arquitectura del proyecto, aún no implementado):

- Requerimiento 2: creación de cuestionarios por profesores y asignación de estudiantes.
- Requerimiento 3: consulta de cuestionarios asignados y envío/calificación de respuestas.

## Stack

- **Runtime:** Node.js `>=20`
- **Lenguaje:** TypeScript (modo estricto)
- **Framework HTTP:** Express
- **Validación:** Zod
- **Base de datos / ORM:** PostgreSQL + Prisma
- **Autenticación:** JWT (`jsonwebtoken`) + hash de contraseñas (`bcryptjs`)
- **Seguridad HTTP:** Helmet, CORS, rate limiting (`express-rate-limit`)
- **Observabilidad:** Pino (`pino`, `pino-http`)
- **Pruebas y calidad:** Vitest, Supertest, ESLint, Prettier

## Requisitos previos

- Node.js 20 o superior
- npm
- Docker y Docker Compose (recomendado para la base de datos local)

## Configuración local

1. **Clonar e instalar dependencias**

   ```bash
   npm install
   ```

2. **Levantar PostgreSQL (desarrollo y pruebas)**

   ```bash
   docker compose up -d
   ```

   Esto inicia:
   - PostgreSQL de desarrollo en `localhost:5432` (`quiz_api_dev`)
   - PostgreSQL de pruebas en `localhost:5433` (`quiz_api_test`, en memoria)

3. **Configurar variables de entorno**

   ```bash
   cp .env.example .env
   ```

   Ajusta los valores según tu entorno. Variables disponibles:

   | Variable | Descripción | Valor por defecto |
   | --- | --- | --- |
   | `NODE_ENV` | Entorno de ejecución (`development`, `test`, `production`) | `development` |
   | `PORT` | Puerto HTTP del servidor | `3000` |
   | `DATABASE_URL` | URL de conexión PostgreSQL | *(requerida)* |
   | `JWT_SECRET` | Secreto para firmar JWT (mínimo 32 caracteres) | *(requerida)* |
   | `JWT_EXPIRES_IN` | Expiración del token JWT | `1d` |
   | `CORS_ORIGIN` | Origen(es) CORS permitidos (`*` o lista separada por comas). En producción no puede ser `*` | `*` |
   | `BCRYPT_SALT_ROUNDS` | Rondas de bcrypt (mínimo 10) | `12` |
   | `RATE_LIMIT_WINDOW_MS` | Ventana de rate limit para auth (ms) | `900000` |
   | `RATE_LIMIT_AUTH_MAX` | Máximo de solicitudes por ventana en endpoints de auth | `20` |

4. **Generar cliente Prisma y aplicar migraciones**

   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

## Ejecución

### Desarrollo

```bash
npm run dev
```

Inicia el servidor con recarga en caliente (`tsx watch`) en `http://localhost:3000` (o el puerto configurado).

### Producción

```bash
npm run build
npm run start
```

### Detener infraestructura local

```bash
docker compose down      # conserva los datos de desarrollo
docker compose down -v   # elimina también el volumen de desarrollo
```

## Scripts disponibles

| Script | Descripción |
| --- | --- |
| `npm run dev` | Ejecuta la API en modo desarrollo (watch) |
| `npm run build` | Compila TypeScript a `dist/` |
| `npm run start` | Ejecuta la versión compilada |
| `npm run lint` | Ejecuta ESLint y verifica formato con Prettier |
| `npm run lint:fix` | Corrige lint/formato automáticamente |
| `npm run typecheck` | Verifica tipos sin emitir archivos |
| `npm run test` | Ejecuta todas las pruebas |
| `npm run test:unit` | Ejecuta pruebas unitarias |
| `npm run test:integration` | Ejecuta pruebas de integración |
| `npm run prisma:generate` | Genera el cliente Prisma |
| `npm run prisma:migrate` | Aplica migraciones en desarrollo |
| `npm run prisma:migrate:deploy` | Aplica migraciones en despliegue |

## Endpoints

Base URL: `/api/v1` (excepto salud).

| Método | Ruta | Auth | Rol | Descripción |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | No | — | Estado del servicio y conectividad con la base de datos |
| `POST` | `/api/v1/auth/register` | No | — | Registra una institución y su usuario `ADMIN` inicial; devuelve token |
| `POST` | `/api/v1/auth/login` | No | — | Autentica un usuario activo y devuelve token |
| `GET` | `/api/v1/auth/me` | Sí (Bearer) | Cualquiera | Devuelve el perfil del usuario autenticado |
| `GET` | `/api/v1/institutions/me` | Sí (Bearer) | Cualquiera | Devuelve la institución del usuario autenticado |
| `POST` | `/api/v1/users` | Sí (Bearer) | `ADMIN` | Crea un usuario `TEACHER` o `STUDENT` en la institución del admin |
| `GET` | `/api/v1/users` | Sí (Bearer) | `ADMIN` | Lista integrantes de la institución (paginado, filtro por rol) |

### Notas de comportamiento

- El registro público (`/auth/register`) crea **solo** una institución nueva y su primer `ADMIN`. No permite autorregistro de `TEACHER`/`STUDENT` ni unión a una institución existente.
- Los endpoints de autenticación (`register` y `login`) tienen rate limiting dedicado.
- Las respuestas exitosas usan el formato `{ "success": true, "data": ..., "meta"?: ... }`.
- Los errores usan el formato `{ "success": false, "error": { "code", "message", "details"?, "traceId" } }`.
- El listado de usuarios acepta `role` (`TEACHER` o `STUDENT`), `page` y `limit` como query params.

## Modelo de datos (actual)

- **Institution**: institución educativa (`name`, `slug` único, `isActive`).
- **User**: integrante de una institución (`name`, `email` único, `passwordHash`, `role`, `isActive`).
- **Role**: `ADMIN` | `TEACHER` | `STUDENT`.

La fuente de verdad del esquema está en `prisma/schema.prisma` y las migraciones en `prisma/migrations/`.

## Estructura del proyecto

```text
.
├── docs/                  # Arquitectura, contratos, features y QA
├── prisma/                # Esquema Prisma y migraciones
├── src/
│   ├── app.ts             # Composición de la app Express (middlewares y rutas)
│   ├── server.ts          # Arranque HTTP y graceful shutdown
│   ├── config/            # Configuración (env, DB, logger)
│   ├── modules/           # Módulos por dominio (auth, institutions, users)
│   └── shared/            # Errores, middlewares y utilidades compartidas
└── tests/
    ├── unit/              # Pruebas unitarias
    └── integration/       # Pruebas de integración HTTP
```

## Pruebas

Ejecutar el conjunto completo:

```bash
npm run test
```

Pruebas por tipo:

```bash
npm run test:unit
npm run test:integration
```

> Las pruebas de integración requieren una base de datos PostgreSQL disponible. El `docker-compose.yml` incluye un servicio `postgres-test` en el puerto `5433` pensado para este propósito.

## Documentación

- [Arquitectura](docs/ARCHITECTURE.md)
- [Contrato técnico: registro institucional y gestión de usuarios](docs/contracts/registro-institucional-y-gestion-usuarios.md)
- [Feature: registro institucional y gestión de usuarios](docs/features/registro-institucional-y-gestion-usuarios.md)
- [QA: registro institucional y gestión de usuarios](docs/qa/registro-institucional-y-gestion-usuarios.md)
- [Changelog](docs/changelog/)

## Notas de seguridad

- No subas archivos `.env` ni secretos al repositorio.
- Configura un `JWT_SECRET` robusto (mínimo 32 caracteres).
- En producción, define `CORS_ORIGIN` explícitamente (no uses `*`).
- Las contraseñas se almacenan hasheadas; la API nunca expone `passwordHash`.
