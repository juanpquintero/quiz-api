# Arquitectura del Sistema — `quiz-api`

> **Estado:** Vigente (v1.1)  
> **Rol responsable:** Arquitecto de Software  
> **Propósito:** Fuente única de verdad técnica para el diseño, contratos, reglas arquitectónicas, patrones de implementación y estándares de calidad de la API REST `quiz-api` construida con Node.js y Express.

---

## 1. Visión General y Objetivos

`quiz-api` es una API REST **multi-institución** orientada a centros educativos que permite a un administrador registrar su institución de forma pública, administrar sus integrantes por roles, habilitar a los profesores para crear cuestionarios (_quizzes_) de selección única y permitir a los estudiantes asignados consultarlos y responderlos.

### 1.1 Actores y Reglas de Negocio Fundamentales

El sistema opera estrictamente con **3 roles de usuario** aislados por institución (`institutionId`):

| Rol | Identificador | Capacidades principales | Restricciones críticas |
| :--- | :--- | :--- | :--- |
| **Administrador de la institución** | `ADMIN` | Cuenta con **registro público** para crear su institución junto con su propia cuenta de administrador. Una vez autenticado, es el único rol autorizado para crear integrantes con rol `TEACHER` o `STUDENT` dentro de su institución (y consultar/gestionar su directorio institucional). | El registro público crea únicamente una nueva institución y su `ADMIN` inicial; nunca permite autorregistro de `TEACHER` ni `STUDENT`. No crea quizzes ni responde quizzes. |
| **Profesor** | `TEACHER` | Crea quizzes (1 pregunta, 4 opciones de respuesta de selección única, 1 opción marcada como verdadera) y asigna estudiantes de su misma institución a sus quizzes mediante su identificador de usuario. | No puede crear cuentas de usuario ni instituciones. Solo puede consultar, modificar o asignar estudiantes sobre quizzes de su propia autoría. |
| **Estudiante** | `STUDENT` | Consulta **1 quiz por su `id`** y envía su respuesta seleccionada para evaluación. | Solo puede acceder y responder a quizzes de su institución a los que esté explícitamente asignado. Nunca debe recibir el indicador `isCorrect` de las opciones al consultar el quiz. |

---

## 2. Stack Tecnológico Aprobado

Cualquier incorporación de librerías fuera de esta lista requiere aprobación previa del Arquitecto de Software y actualización de este documento.

| Capa / Propósito | Tecnología / Librería | Justificación |
| :--- | :--- | :--- |
| **Runtime** | Node.js (v20+ LTS) | Estabilidad LTS, soporte nativo de `crypto`, ESM/TS y rendimiento I/O. |
| **Lenguaje** | TypeScript (modo `strict`) | Contratos de tipos verificables en compilación entre DTOs, servicios y repositorios. |
| **Framework HTTP** | Express (v4.x / v5.x) | Ligero, maduro y estándar para enrutamiento y pipeline de middlewares. |
| **Validación y Contratos** | `zod` | Validación declarativa de `body`, `params`, `query` y variables de entorno con inferencia de tipos. |
| **Persistencia y ORM** | PostgreSQL + Prisma ORM | Integridad referencial estricta, transacciones ACID para creación atómica de quizzes y migraciones versionadas. |
| **Autenticación** | `jsonwebtoken` (JWT) + `bcryptjs` (o `argon2`) | Autenticación stateless por Bearer Token y hashing seguro de contraseñas. |
| **Seguridad HTTP** | `helmet`, `cors`, `express-rate-limit` | Cabeceras seguras, política CORS explícita y mitigación básica de fuerza bruta. |
| **Observabilidad** | `pino` + `pino-http` | Logs estructurados en JSON con trazabilidad por `requestId`. |
| **Testing y Calidad** | `vitest` (o `jest`) + `supertest`, `eslint`, `prettier` | Pruebas unitarias de reglas de dominio, pruebas de integración HTTP y estilo uniforme. |

---

## 3. Patrón Arquitectónico y Estructura del Proyecto

### 3.1 Arquitectura en Capas por Módulos (_Modular Layered Architecture_)

El proyecto adopta una organización **modular por dominio** combinada con una separación estricta en **4 capas** dentro de cada módulo. Las dependencias fluyen exclusivamente en un sentido:

`Router -> Middleware -> Controller -> Service -> Repository -> Database`

```mermaid
flowchart TD
    Client["Cliente HTTP (Web / Mobile / Postman)"] --> Express["Express App"]
    Express --> SecMW["Middlewares Globales (Helmet, CORS, RateLimit, Logger)"]
    SecMW --> Router["Módulo Router (/api/v1/...)"]
    Router --> AuthMW["AuthN Middleware (Verificar JWT)"]
    AuthMW --> RbacMW["AuthZ Middleware (RBAC por Rol)"]
    RbacMW --> ValMW["Validation Middleware (Zod Schema)"]
    ValMW --> Controller["Controller (Adaptador HTTP)"]
    Controller --> Service["Service (Lógica de Negocio e Invariantes)"]
    Service --> Repository["Repository (Acceso a Datos / Transacciones)"]
    Repository --> DB[("PostgreSQL (Prisma)")]
    Controller -.->|"Errores propagados"| ErrMW["Global Error Handler Middleware"]
    Service -.->|"AppError de Dominio"| ErrMW
```

#### Reglas estrictas de frontera entre capas

1. **Routes (`*.routes.ts`):** Solo definen rutas HTTP, encadenan middlewares (`authenticate`, `authorize`, `validate`) y delegan al método del controlador. Cero lógica.
2. **Controllers (`*.controller.ts`):** Extraen datos validados de `req` (`body`, `params`, `user`), invocan al `Service` correspondiente y serializan la respuesta HTTP (`res.status(...).json(...)`). **Prohibido** contener reglas de negocio, consultas SQL/Prisma o lógica de cálculo.
3. **Services (`*.service.ts`):** Contienen toda la lógica de negocio, verificación de propiedad (_ownership_), invariantes de dominio y orquestación transaccional. **Prohibido** importar o manipular objetos `req` o `res` de Express.
4. **Repositories (`*.repository.ts`):** Encapsulan exclusivamente el acceso a datos (Prisma). Reciben y retornan entidades/tipos de dominio sin lógica HTTP ni decisiones de autorización.
5. **Mappers / Presenters (`*.mapper.ts`):** Transforman entidades de base de datos a DTOs de respuesta seguros (ej. omitiendo `passwordHash` o `isCorrect` según el rol).

### 3.2 Estructura de Directorios Oficial

```text
quiz-api/
├── .agents/                    # Definiciones, reglas y flujos multi-agente
├── docker-compose.yml          # Infraestructura local (PostgreSQL dev y test)
├── docs/
│   ├── ARCHITECTURE.md         # Este documento (fuente única de verdad)
│   ├── contracts/              # Contratos técnicos y blueprints por requerimiento (Architect)
│   ├── features/               # Historias de usuario y especificaciones (PM)
│   ├── qa/                     # Criterios de aceptación y reportes (PM / QA)
│   └── changelog/              # Bitácora de sprints (Developer)
├── prisma/
│   ├── schema.prisma           # Esquema de base de datos
│   ├── migrations/             # Migraciones SQL versionadas
│   └── seed.ts                 # Datos demo opcionales para desarrollo local
├── src/
│   ├── app.ts                  # Configuración de Express, middlewares globales y rutas
│   ├── server.ts               # Arranque HTTP, graceful shutdown y manejo de señales
│   ├── config/
│   │   ├── env.ts              # Validación de variables de entorno con Zod
│   │   ├── database.ts         # Instancia singleton de PrismaClient
│   │   └── logger.ts           # Configuración de Pino
│   ├── shared/
│   │   ├── errors/             # Jerarquía AppError (BadRequest, Unauthorized, Forbidden, NotFound, Conflict)
│   │   ├── middlewares/        # authenticate, authorizeRoles, validateRequest, errorHandler, requestId
│   │   ├── types/              # Tipos compartidos (Role, AuthenticatedUser, ApiResponse)
│   │   └── utils/              # Helpers puros (hash, jwt, asyncHandler)
│   └── modules/
│       ├── auth/               # Registro público (Institución + ADMIN), login (JWT) y perfil (/me)
│       ├── institutions/       # Consulta/gestión de la institución del usuario autenticado
│       ├── users/              # Creación de TEACHER y STUDENT exclusiva para ADMIN en su institución
│       ├── quizzes/            # Creación de quiz (1 pregunta, 4 opciones) y asignación de estudiantes
│       └── submissions/        # Envío y calificación de respuestas de estudiantes
└── tests/
    ├── unit/                   # Pruebas unitarias de servicios, mappers e invariantes
    └── integration/            # Pruebas HTTP end-to-end contra API con Supertest
```

---

## 4. Modelo de Dominio y Base de Datos

### 4.1 Diagrama Entidad-Relación

```mermaid
erDiagram
    INSTITUTION ||--|{ USER : "agrupa"
    INSTITUTION ||--o{ QUIZ : "pertenece a"
    USER ||--o{ QUIZ : "crea (TEACHER)"
    USER ||--o{ QUIZ_ASSIGNMENT : "es asignado (STUDENT)"
    QUIZ ||--|{ QUESTION : "contiene (1 en v1)"
    QUESTION ||--|{ OPTION : "tiene (exactamente 4)"
    QUIZ ||--o{ QUIZ_ASSIGNMENT : "tiene asignados"
    QUIZ ||--o{ SUBMISSION : "recibe"
    USER ||--o{ SUBMISSION : "envia (STUDENT)"
    OPTION ||--o{ SUBMISSION : "es seleccionada en"

    INSTITUTION {
        uuid id PK
        string name
        string slug UK
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    USER {
        uuid id PK
        uuid institution_id FK
        string name
        string email UK
        string password_hash
        enum role "ADMIN | TEACHER | STUDENT"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    QUIZ {
        uuid id PK
        uuid institution_id FK
        string title
        string description
        uuid teacher_id FK
        datetime created_at
        datetime updated_at
    }

    QUESTION {
        uuid id PK
        uuid quiz_id FK
        string prompt
    }

    OPTION {
        uuid id PK
        uuid question_id FK
        string text
        boolean is_correct
    }

    QUIZ_ASSIGNMENT {
        uuid id PK
        uuid quiz_id FK
        uuid student_id FK
        uuid assigned_by FK
        datetime assigned_at
    }

    SUBMISSION {
        uuid id PK
        uuid quiz_id FK
        uuid student_id FK
        uuid selected_option_id FK
        boolean is_correct
        datetime submitted_at
    }
```

### 4.2 Invariantes de Dominio Obligatorias

Toda operación en la capa `Service` (respaldada por constraints en BD cuando corresponda) debe garantizar:

1. **Registro público de Institución + Administrador:**
   - El endpoint público de registro crea de forma **atómica** (transacción) una nueva `INSTITUTION` y su primer usuario con `role = ADMIN`.
   - `INSTITUTION.slug` (derivado/normalizado del nombre o provisto) y `USER.email` deben ser únicos.
   - No existe registro público para crear `TEACHER`, `STUDENT`, ni para unirse a una institución existente sin ser creado por su `ADMIN`.
2. **Aislamiento multi-institución (_Tenant Scoping_):**
   - Toda entidad operativa (`USER`, `QUIZ`) pertenece exactamente a una `INSTITUTION` (`institution_id`).
   - Ningún usuario (`ADMIN`, `TEACHER` o `STUDENT`) puede consultar, crear o interactuar con usuarios, quizzes o asignaciones de otra institución.
3. **Unicidad de email:** `USER.email` debe ser único (normalizado en minúsculas) e irrepetible en la plataforma.
4. **Creación restringida de integrantes:** Solo un usuario autenticado con `role = ADMIN` puede crear usuarios con `role = TEACHER` o `role = STUDENT`, asignándoles automáticamente el `institution_id` del propio `ADMIN` (jamás desde el body).
5. **Estructura estricta de Quiz (v1):**
   - El creador debe tener `role = TEACHER`.
   - Cada `Quiz` debe crearse de forma **atómica** (transacción) con `institution_id = teacher.institution_id` y **exactamente 1 `Question`**.
   - La `Question` debe tener **exactamente 4 `Option`** distintas entre sí.
   - Entre las 4 opciones, **exactamente 1** debe tener `is_correct = true` y las otras 3 `is_correct = false`.
6. **Asignación de estudiantes:**
   - Solo el `TEACHER` propietario del `Quiz` (`quiz.teacher_id === currentUser.id`) puede asignar estudiantes.
   - Los usuarios asignados deben existir, estar activos, tener `role = STUDENT` y pertenecer a la **misma institución** (`student.institution_id === quiz.institution_id`). Rechazar incumplimientos con `400` / `403` según corresponda.
   - La relación `(quiz_id, student_id)` en `QUIZ_ASSIGNMENT` es única (`UNIQUE` constraint).
7. **Consulta y envío de respuestas por estudiante:**
   - Un `STUDENT` solo puede consultar `GET /api/v1/quizzes/:id` si existe un registro en `QUIZ_ASSIGNMENT` para `(quiz.id, student.id)` dentro de su institución. De lo contrario, responder `403 Forbidden`.
   - La respuesta de `GET /api/v1/quizzes/:id` para un `STUDENT` **jamás** incluye el campo `isCorrect` de las opciones.
   - Un `STUDENT` solo puede enviar respuesta al quiz al que está asignado, seleccionando una `selectedOptionId` que pertenezca a la pregunta de ese `quizId`.
   - **Intento único:** La tabla `SUBMISSION` tiene restricción `UNIQUE(quiz_id, student_id)`. Si un estudiante intenta reenviar respuesta al mismo quiz, la API debe responder `409 Conflict`.

> **Nota de extensibilidad:** Separar `QUIZ`, `QUESTION` y `OPTION` en tablas propias (aunque en v1 la invariante exija exactamente 1 pregunta por quiz) permite evolucionar el sistema a quizzes multipregunta en v2 sin rediseñar el esquema relacional.

---

## 5. Seguridad, Autenticación y Matriz RBAC

### 5.1 Autenticación (AuthN)

- **Estrategia:** Tokens JWT firmados (`HS256` o `RS256`) enviados en cabecera `Authorization: Bearer <token>`.
- **Payload mínimo del JWT:** `{ sub: userId, role: userRole, institutionId, iat, exp }`. Nunca incluir datos sensibles ni contraseñas.
- **Passwords:** Almacenados exclusivamente con hash adaptativo (`bcryptjs` con coste >= 10 o `argon2id`). El campo `passwordHash` nunca debe salir en ningún DTO.
- **Registro público de Institución + `ADMIN`:** Cualquier institución nueva se da de alta mediante `POST /api/v1/auth/register` creando simultáneamente la `INSTITUTION` y su usuario `ADMIN`. Este endpoint está sujeto a validación estricta y rate limiting dedicado para evitar abuso o creación automatizada masiva.

### 5.2 Matriz de Autorización (RBAC + Ownership + Institución)

| Operación / Recurso | `ADMIN` | `TEACHER` | `STUDENT` | Regla adicional de propiedad / acceso |
| :--- | :---: | :---: | :---: | :--- |
| `POST /api/v1/auth/register` | Público | Público | Público | Crea una nueva `INSTITUTION` y su usuario `ADMIN` inicial; retorna `accessToken` + datos. |
| `POST /api/v1/auth/login` | Público | Público | Público | Credenciales válidas y usuario e institución con `isActive = true`. |
| `GET /api/v1/auth/me` | ✅ | ✅ | ✅ | Retorna el perfil del usuario autenticado y su `institutionId`. |
| `GET /api/v1/institutions/me` | ✅ | ✅ | ✅ | Retorna los datos de la institución a la que pertenece el usuario autenticado. |
| `POST /api/v1/users` | ✅ | ❌ (`403`) | ❌ (`403`) | Solo crea roles `TEACHER` o `STUDENT` dentro del `institutionId` del `ADMIN`. |
| `GET /api/v1/users` | ✅ | ❌ (`403`) | ❌ (`403`) | Paginado; filtrado automáticamente por `institutionId` del `ADMIN` y opcionalmente por `role`. |
| `POST /api/v1/quizzes` | ❌ (`403`) | ✅ | ❌ (`403`) | `teacherId` e `institutionId` se toman del JWT (`req.user`), nunca del body. |
| `POST /api/v1/quizzes/:id/assignments` | ❌ (`403`) | ✅ | ❌ (`403`) | Solo el `TEACHER` dueño del quiz; los destinatarios deben ser `STUDENT` de la misma institución. |
| `GET /api/v1/quizzes/:id` | ❌ (`403`) | ✅ (dueño) | ✅ (asignado) | `TEACHER` ve `isCorrect` si es dueño; `STUDENT` solo si está asignado y **sin** `isCorrect`. |
| `POST /api/v1/quizzes/:id/submissions` | ❌ (`403`) | ❌ (`403`) | ✅ | Solo `STUDENT` asignado al quiz; máximo 1 envío por quiz. |

---

## 6. Diagramas de Secuencia de Flujos Críticos

### 6.1 Registro Público de Institución y Administrador

```mermaid
sequenceDiagram
    actor Visitor as Nuevo Administrador (Público)
    participant API as Express Router + RateLimit
    participant Zod as Validation Middleware
    participant Ctrl as AuthController
    participant Svc as AuthService
    participant Repo as Auth / Institution Repo
    participant DB as PostgreSQL

    Visitor->>API: POST /api/v1/auth/register ({ institutionName, name, email, password })
    API->>Zod: Validar body (nombre institución, email, password fuerte)
    Zod-->>Ctrl: DTO validado
    Ctrl->>Svc: registerInstitutionAdmin(dto)
    Svc->>Repo: findUserByEmail(dto.email) / findInstitutionBySlug(slug)
    Repo->>DB: SELECT ...
    alt Email o slug ya registrado
        DB-->>Svc: Conflicto existente
        Svc-->>Visitor: 409 Conflict (EMAIL_OR_INSTITUTION_EXISTS)
    else Disponible
        Svc->>Svc: Hashear password (bcrypt/argon2)
        Svc->>Repo: createInstitutionWithAdmin(...)
        Repo->>DB: BEGIN TRANSACTION (INSERT Institution + INSERT User role=ADMIN)
        DB-->>Repo: { institution, adminUser }
        Repo-->>Svc: { institution, adminUser }
        Svc->>Svc: Emitir JWT ({ sub, role: "ADMIN", institutionId })
        Svc-->>Ctrl: { accessToken, user, institution }
        Ctrl-->>Visitor: 201 Created
    end
```

### 6.2 Creación de Integrantes (Profesores y Estudiantes) por Administrador

```mermaid
sequenceDiagram
    actor Admin as Administrador (ADMIN)
    participant API as Express Router + Auth/RBAC
    participant Zod as Validation Middleware
    participant Ctrl as UserController
    participant Svc as UserService
    participant Repo as UserRepository
    participant DB as PostgreSQL

    Admin->>API: POST /api/v1/users (Bearer JWT, { name, email, password, role })
    API->>API: Verificar JWT (sub, role, institutionId) y confirmar role === "ADMIN"
    alt Rol distinto de ADMIN
        API-->>Admin: 403 Forbidden (FORBIDDEN_ROLE)
    else Es ADMIN
        API->>Zod: Validar body (role in ["TEACHER", "STUDENT"])
        Zod-->>Ctrl: DTO validado
        Ctrl->>Svc: createUser(adminUser.institutionId, dto)
        Svc->>Repo: findByEmail(dto.email)
        Repo->>DB: SELECT ... WHERE email = ?
        alt Email ya registrado
            DB-->>Svc: Usuario existente
            Svc-->>Admin: 409 Conflict (EMAIL_ALREADY_EXISTS)
        else Email disponible
            Svc->>Svc: Hashear password (bcrypt/argon2)
            Svc->>Repo: create({ ...dto, institutionId, passwordHash })
            Repo->>DB: INSERT INTO users ...
            DB-->>Repo: User entity
            Repo-->>Svc: User entity
            Svc-->>Ctrl: UserPublicDTO (sin passwordHash)
            Ctrl-->>Admin: 201 Created
        end
    end
```

### 6.3 Creación de Quiz y Asignación de Estudiantes por Profesor

```mermaid
sequenceDiagram
    actor Teacher as Profesor (TEACHER)
    participant API as Express Router + Auth/RBAC
    participant Svc as QuizService
    participant Repo as QuizRepository
    participant DB as PostgreSQL

    Teacher->>API: POST /api/v1/quizzes ({ title, question, options[4] })
    API->>API: Verificar JWT y role === "TEACHER"
    API->>Svc: createQuiz(teacherId, institutionId, dto)
    Svc->>Svc: Validar invariantes (1 pregunta, 4 opciones, 1 isCorrect=true)
    Svc->>Repo: createQuizWithQuestionAndOptions(...)
    Repo->>DB: BEGIN TRANSACTION (Quiz + Question + 4 Options)
    DB-->>Repo: Quiz completo
    Repo-->>Svc: QuizEntity
    Svc-->>Teacher: 201 Created (QuizTeacherDTO)

    Teacher->>API: POST /api/v1/quizzes/:id/assignments ({ studentIds })
    API->>Svc: assignStudents(quizId, teacherId, institutionId, studentIds)
    Svc->>Repo: findQuizById(quizId)
    alt Quiz no existe, otra institución o teacherId !== quiz.teacherId
        Svc-->>Teacher: 404 Not Found / 403 Forbidden
    else Es propietario
        Svc->>Repo: findUsersByIds(studentIds)
        Svc->>Svc: Verificar role === "STUDENT" y student.institutionId === institutionId
        Svc->>Repo: upsertAssignments(quizId, studentIds, teacherId)
        Repo->>DB: INSERT INTO quiz_assignments ... ON CONFLICT DO NOTHING
        Svc-->>Teacher: 200 OK (Resumen de asignaciones)
    end
```

### 6.4 Consulta de Quiz por ID y Envío de Respuesta por Estudiante

```mermaid
sequenceDiagram
    actor Student as Estudiante (STUDENT)
    participant API as Express Router + Auth/RBAC
    participant QuizSvc as QuizService
    participant SubSvc as SubmissionService
    participant Repo as Repositories
    participant DB as PostgreSQL

    Student->>API: GET /api/v1/quizzes/:id
    API->>API: Verificar JWT y role === "STUDENT"
    API->>QuizSvc: getQuizForStudent(quizId, studentId)
    QuizSvc->>Repo: findAssignment(quizId, studentId)
    alt No asignado
        QuizSvc-->>Student: 403 Forbidden (QUIZ_NOT_ASSIGNED)
    else Asignado
        QuizSvc->>Repo: findQuizWithOptions(quizId)
        QuizSvc->>QuizSvc: Mapear a QuizStudentDTO (ocultar isCorrect)
        QuizSvc-->>Student: 200 OK (Quiz sin respuestas correctas)
    end

    Student->>API: POST /api/v1/quizzes/:id/submissions ({ selectedOptionId })
    API->>SubSvc: submitAnswer(quizId, studentId, selectedOptionId)
    SubSvc->>Repo: findAssignment(quizId, studentId)
    alt No asignado
        SubSvc-->>Student: 403 Forbidden
    else Asignado
        SubSvc->>Repo: findSubmission(quizId, studentId)
        alt Ya respondió este quiz
            SubSvc-->>Student: 409 Conflict (ALREADY_SUBMITTED)
        else Primer envío
            SubSvc->>Repo: findOptionInQuiz(quizId, selectedOptionId)
            alt Opción no pertenece al quiz
                SubSvc-->>Student: 400 Bad Request (INVALID_OPTION)
            else Opción válida
                SubSvc->>SubSvc: Evaluar isCorrect = option.isCorrect
                SubSvc->>Repo: createSubmission(...)
                Repo->>DB: INSERT INTO submissions ...
                SubSvc-->>Student: 201 Created ({ submissionId, quizId, isCorrect, submittedAt })
            end
        end
    end
```

---

## 7. Contratos de API REST y Estándares de Respuesta

### 7.1 Convenciones Generales

- **Prefijo base:** `/api/v1`
- **Formato de intercambio:** `application/json` (UTF-8)
- **Identificadores:** `UUID v4` en rutas y payloads (`:id`).
- **Fechas:** Formato ISO-8601 en UTC (`2026-12-13T06:00:00.000Z`).
- **Healthcheck:** `GET /health` fuera de `/api/v1` para monitoreo de infraestructura (`200 OK` verificando conectividad con BD).

### 7.2 Endpoints Principales (Contratos v1)

#### Auth
- `POST /api/v1/auth/register` — **Público**. Crea una institución y su administrador (`ADMIN`). Body: `{ institutionName, name, email, password }` -> `201 Created`: `{ accessToken, institution: { id, name, slug }, user: { id, name, email, role, institutionId } }`.
- `POST /api/v1/auth/login` — **Público**. Body: `{ email, password }` -> `200 OK`: `{ accessToken, user: { id, name, email, role, institutionId } }`.
- `GET /api/v1/auth/me` — Auth requerida -> `200 OK`: `{ id, name, email, role, institutionId }`.

#### Institutions
- `GET /api/v1/institutions/me` — Auth requerida -> `200 OK`: `{ id, name, slug, isActive, createdAt }`.

#### Users (Solo `ADMIN` dentro de su institución)
- `POST /api/v1/users` — Body: `{ name, email, password, role: "TEACHER" | "STUDENT" }` -> `201 Created`: `UserPublicDTO` (con `institutionId` heredado del `ADMIN`).
- `GET /api/v1/users` — Query: `?role=TEACHER|STUDENT&page=1&limit=20` -> `200 OK`: lista paginada de integrantes de la institución del `ADMIN`.

#### Quizzes (`TEACHER` / `STUDENT` según matriz)
- `POST /api/v1/quizzes` (`TEACHER`) — Body:
  ```json
  {
    "title": "Fundamentos de HTTP",
    "description": "Evaluación corta sobre métodos y códigos de estado",
    "question": {
      "prompt": "¿Qué código HTTP indica que un recurso fue creado exitosamente?",
      "options": [
        { "text": "200 OK", "isCorrect": false },
        { "text": "201 Created", "isCorrect": true },
        { "text": "204 No Content", "isCorrect": false },
        { "text": "400 Bad Request", "isCorrect": false }
      ]
    }
  }
  ```
  -> `201 Created`: `QuizTeacherDTO`.
- `POST /api/v1/quizzes/:id/assignments` (`TEACHER` propietario) — Body: `{ "studentIds": ["uuid-1", "uuid-2"] }` -> `200 OK`: `{ quizId, assignedStudentIds }`.
- `GET /api/v1/quizzes/:id` (`STUDENT` asignado o `TEACHER` propietario):
  - Si es `STUDENT`, retorna `QuizStudentDTO` (**sin** el campo `isCorrect` en `options`, e indicando opcionalmente si ya realizó su envío).
  - Si es `TEACHER` dueño, retorna `QuizTeacherDTO` (con `isCorrect`).

#### Submissions (`STUDENT` asignado)
- `POST /api/v1/quizzes/:id/submissions` — Body: `{ "selectedOptionId": "uuid" }` -> `201 Created`: `{ id, quizId, selectedOptionId, isCorrect, submittedAt }`.

### 7.3 Formato Estándar de Respuestas y Errores

**Respuesta Exitosa:**
```json
{
  "success": true,
  "data": { },
  "meta": { }
}
```
_(El bloque `meta` es opcional y se usa para paginación, e.g., `page`, `limit`, `total`, `totalPages`)._

**Respuesta de Error Estándar (Centralizada):**
```json
{
  "success": false,
  "error": {
    "code": "QUIZ_VALIDATION_ERROR",
    "message": "El quiz debe contener exactamente 4 opciones y exactamente 1 respuesta verdadera.",
    "details": [
      { "field": "question.options", "issue": "Se esperaban 4 elementos" }
    ],
    "traceId": "req-9f8c2a1b"
  }
}
```

### 7.4 Catálogo de Códigos HTTP y Errores de Dominio

| HTTP Status | Clase `AppError` | Casos de uso |
| :--- | :--- | :--- |
| `400 Bad Request` | `BadRequestError` / `ValidationError` | Esquema Zod inválido, opción no pertenece al quiz, más/menos de 4 opciones o != 1 opción correcta. |
| `401 Unauthorized` | `UnauthorizedError` | Token ausente, malformado, expirado o credenciales inválidas en login. |
| `403 Forbidden` | `ForbiddenError` | Rol insuficiente (ej. `TEACHER` intentando crear usuario, `STUDENT` creando quiz, `STUDENT` viendo quiz no asignado). |
| `404 Not Found` | `NotFoundError` | Quiz, usuario o recurso inexistente. |
| `409 Conflict` | `ConflictError` | Email ya registrado o estudiante reenviando respuesta a un quiz ya respondido. |
| `429 Too Many Requests` | `RateLimitError` | Límite de peticiones excedido en endpoints públicos sensibles (`/auth/register`, `/auth/login`). |
| `500 Internal Server Error` | `InternalError` | Fallo inesperado no controlado (sin filtrar stack traces en producción). |
| `503 Service Unavailable` | `ServiceUnavailableError` | Fallo de conectividad con infraestructura crítica (ej. `GET /health` cuando PostgreSQL no responde). |

---

## 8. Patrones de Diseño Obligatorios

1. **Repository Pattern:** Abstrae Prisma detrás de interfaces/clases de repositorio por módulo para permitir pruebas unitarias de los `Services` sin base de datos real.
2. **Service / Use-Case Pattern:** Cada operación de negocio vive en un método explícito y cohesivo de un `Service` (e.g., `createQuiz`, `assignStudents`, `submitAnswer`).
3. **DTO & Schema Validation Pattern (Zod):** Todo input HTTP pasa primero por `validateRequest(schema)` antes de llegar al controlador. El esquema Zod define la validación estructural (ej. longitud de array = 4) y las reglas refinadas (ej. `.refine()` verificando exactamente 1 `isCorrect === true`).
4. **Mapper / Presenter Pattern:** Funciones puras (`toUserPublicDTO`, `toQuizStudentDTO`, `toQuizTeacherDTO`) garantizan que nunca se devuelvan entidades crudas de Prisma directamente al cliente.
5. **Centralized Error Handling:** Todos los errores esperados heredan de una clase base `AppError(statusCode, code, message, details?)` capturada por un único `errorHandler` al final del pipeline de Express.
6. **Transaction Pattern:** Operaciones compuestas (`Institution + Admin User` en registro público y `Quiz + Question + Options`) deben ejecutarse dentro de `prisma.$transaction(...)` para evitar estados parciales o corruptos.

---

## 9. Reglas de Código, Seguridad y Calidad

### 9.1 Reglas de Implementación (Para `developer-agent`)

- **Cero secretos en el repositorio:** Todas las credenciales (`DATABASE_URL`, `JWT_SECRET`) provienen de variables de entorno validadas al inicio en `src/config/env.ts` (fallar rápido si falta alguna).
- **No confiar en identidad ni tenant enviado por el cliente:** `userId`, `teacherId`, `studentId` e `institutionId` para acciones del usuario autenticado se obtienen exclusivamente de `req.user` (extraído del JWT verificado), jamás del `req.body`.
- **Inmutabilidad funcional de envíos:** Una vez registrada una `Submission`, no existen endpoints de edición ni borrado para el estudiante.
- **Límite de tamaño y abuso:** Configurar `express.json({ limit: '100kb' })` y rate limiting en `/api/v1/auth/login` y `/api/v1/auth/register`.
- **Logging seguro:** Nunca registrar `password`, `passwordHash` ni headers `Authorization` en los logs de Pino.

### 9.2 Estrategia de Pruebas (Para `developer-agent` y `qa-tester-agent`)

1. **Pruebas Unitarias (`tests/unit/`):**
   - Validan invariantes de negocio en `Services` y `Mappers` (ej. rechazo si hay 0 o 2 respuestas verdaderas, rechazo si hay != 4 opciones, verificación de que `toQuizStudentDTO` omite `isCorrect`).
2. **Pruebas de Integración (`tests/integration/`):**
   - Ejecutadas con `supertest` sobre la instancia `app` real y BD de pruebas aislada.
   - Casos obligatorios mínimos por flujo:
     - **Registro Público de Institución y Admin:** `POST /api/v1/auth/register` crea institución + usuario `ADMIN` (`201`) y devuelve JWT válido; rechaza email o institución duplicada (`409`); no permite enviar `role` arbitrario para registrarse como `TEACHER` o `STUDENT`.
     - **RBAC Usuarios y Aislamiento:** `ADMIN` crea `TEACHER` y `STUDENT` dentro de su institución (`201`); `TEACHER` y `STUDENT` reciben `403` al intentar crear usuarios; un `ADMIN` no puede listar ni afectar usuarios de otra institución.
     - **Creación de Quiz:** `TEACHER` crea quiz válido (`201`); falla con `400` si tiene != 4 opciones o != 1 verdadera; `STUDENT` y `ADMIN` reciben `403`.
     - **Asignación:** `TEACHER` dueño asigna `STUDENT` de su misma institución (`200`); falla si asigna un `TEACHER`/`ADMIN`, un `STUDENT` de otra institución, o si otro `TEACHER` intenta asignar (`403`).
     - **Consulta y Respuesta del Estudiante:** `STUDENT` asignado ve quiz por `id` sin `isCorrect` (`200`); `STUDENT` no asignado recibe `403`; `STUDENT` envía respuesta válida (`201` con resultado `isCorrect`); segundo intento del mismo `STUDENT` recibe `409`.
3. **Criterio de Gatekeeping:** Ningún PR puede darse por listo para QA sin pasar `lint`, verificación de tipos (`tsc --noEmit`) y la suite completa de tests.

---

## 10. Gobernanza y Flujo de Trabajo Multi-Agente

Este proyecto opera bajo la coordinación de los agentes definidos en `.agents/agents/`:

1. **Project Manager (`project-manager`):** Traduce requerimientos en historias de usuario (`docs/features/<tarea>.md`) y criterios de aceptación (`docs/qa/<tarea>.md`), abriendo el issue correspondiente.
2. **Software Architect (`software-architect`):** Mantiene actualizado este documento (`docs/ARCHITECTURE.md`), define los Contratos Técnicos (interfaces, DTOs, esquemas) previos al desarrollo y revisa PRs sin aprobar ni fusionar.
3. **Developer (`developer-agent`):** Implementa siguiendo estrictamente este documento, escribe pruebas unitarias y de integración, actualiza `docs/changelog/active_sprint.md` y crea el PR sin fusionarlo.
4. **QA Tester (`qa-tester-agent`):** Valida el PR ejecutando pruebas reales en terminal contra `docs/qa/<tarea>.md` y `docs/ARCHITECTURE.md`, emitiendo el veredicto técnico antes de la revisión humana final.
