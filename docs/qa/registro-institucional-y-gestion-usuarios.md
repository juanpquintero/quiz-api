# Criterios de Aceptación y Validación QA: Registro Institucional, Acceso y Gestión de Integrantes

> **Feature asociada:** [registro-institucional-y-gestion-usuarios.md](../features/registro-institucional-y-gestion-usuarios.md)  
> **Categoría:** ✨ Feature  
> **Responsable de definición:** Product Manager  
> **Propósito:** Lista de verificación funcional y de casos límite para validar el primer requerimiento del producto antes de dar paso a la siguiente característica.

---

## 1. Registro Público de Institución y Administrador

- [ ] **Registro exitoso:** Al enviar el nombre de una institución disponible, nombre del responsable, correo electrónico válido y contraseña segura, el sistema crea la institución activa y la cuenta del Administrador, otorgando acceso inmediato a la plataforma.
- [ ] **Indivisibilidad del registro:** Si falla la creación del usuario o de la institución (por ejemplo, por duplicidad), no debe quedar creada ni la institución sola ni el usuario solo.
- [ ] **Bloqueo de correo duplicado:** Si se intenta registrar una institución utilizando un correo electrónico que ya existe en la plataforma (incluso con variación de mayúsculas/minúsculas), el registro es rechazado informando el conflicto.
- [ ] **Bloqueo de institución duplicada:** Si se intenta registrar una institución cuyo nombre o identificador único equivale a una ya existente, el registro es rechazado informando el conflicto.
- [ ] **Imposibilidad de elegir otro rol en registro público:** Si alguien intenta registrarse públicamente solicitando el rol de Profesor o Estudiante (o un rol inexistente), el sistema no permite crear cuentas de esos roles por esta vía.
- [ ] **Validación de datos obligatorios y formato:** Si faltan campos requeridos (nombre de institución, nombre personal, correo o contraseña) o el correo/contraseña no cumple las reglas mínimas, el sistema rechaza la solicitud indicando qué datos son inválidos.

---

## 2. Inicio de Sesión

- [ ] **Acceso válido para los tres roles:** Un Administrador, un Profesor y un Estudiante registrados y activos pueden iniciar sesión ingresando su correo y contraseña correctos.
- [ ] **Rechazo por credenciales incorrectas:** Si el correo no existe o la contraseña no coincide, el sistema deniega el acceso con un mensaje genérico de credenciales inválidas (sin revelar si el correo existe o no).
- [ ] **Bloqueo de cuentas o instituciones inactivas:** Si el usuario o su institución se encuentran inactivos, el sistema impide el inicio de sesión aunque la contraseña sea correcta.
- [ ] **Protección contra intentos excesivos:** Ante múltiples intentos repetidos de registro público o inicio de sesión en poco tiempo, el sistema limita las solicitudes para prevenir abusos.

---

## 3. Consulta de Perfil e Institución

- [ ] **Consulta de perfil propio:** Cualquier usuario autenticado (Administrador, Profesor o Estudiante) puede consultar sus datos básicos (identificador, nombre, correo, rol e institución asociada).
- [ ] **Consulta de institución propia:** Cualquier usuario autenticado puede consultar la información de la institución a la que pertenece (identificador, nombre, identificador único legible, estado activo y fecha de creación).
- [ ] **Acceso denegado sin sesión:** Si una persona sin sesión válida intenta consultar su perfil o su institución, el sistema rechaza la petición por falta de autenticación.
- [ ] **Privacidad de contraseñas:** En ninguna respuesta (registro, inicio de sesión, perfil o directorio) aparece la contraseña ni ningún dato secreto de autenticación.

---

## 4. Creación de Profesores y Estudiantes por el Administrador

- [ ] **Alta de Profesor por Administrador:** Un Administrador autenticado puede crear un usuario con rol de Profesor ingresando nombre, correo y contraseña; el usuario queda asignado automáticamente a la institución del Administrador.
- [ ] **Alta de Estudiante por Administrador:** Un Administrador autenticado puede crear un usuario con rol de Estudiante ingresando nombre, correo y contraseña; el usuario queda asignado automáticamente a la institución del Administrador.
- [ ] **Aislamiento en la asignación institucional:** Aunque el solicitante intente indicar otra institución al crear un usuario, el sistema ignora cualquier institución ajena y vincula siempre al nuevo integrante con la institución del Administrador que ejecuta la acción.
- [ ] **Prohibición de crear otros roles:** El Administrador no puede crear otro usuario con rol de Administrador ni roles desconocidos desde esta función.
- [ ] **Unicidad de correo entre instituciones:** Si el Administrador intenta crear un integrante con un correo que ya existe (en su propia institución o en cualquier otra), el sistema rechaza la operación informando el conflicto.
- [ ] **Restricción estricta de permisos:** Si un Profesor o un Estudiante autenticado intenta crear un nuevo usuario, el sistema bloquea la acción por falta de permisos.

---

## 5. Consulta del Directorio Institucional

- [ ] **Listado exclusivo del Administrador:** Un Administrador autenticado puede consultar el listado de integrantes de su propia institución con soporte de navegación por páginas (por ejemplo, indicando página y tamaño de página).
- [ ] **Filtro por rol:** El Administrador puede filtrar el directorio para ver únicamente Profesores o únicamente Estudiantes de su institución.
- [ ] **Aislamiento total entre instituciones:** Si existen dos instituciones (Institución A e Institución B), el Administrador de la Institución A jamás visualiza en su directorio a integrantes pertenecientes a la Institución B, ni puede operar sobre ellos.
- [ ] **Bloqueo para otros roles:** Si un Profesor o un Estudiante intenta consultar el directorio institucional de usuarios, el sistema rechaza la solicitud por falta de permisos.

---

## 6. Criterio General de Aprobación

Esta característica se considerará **aprobada para pasar al siguiente requerimiento** únicamente cuando todos los puntos anteriores hayan sido verificados con resultados exitosos en escenarios positivos, negativos y de aislamiento entre instituciones.
