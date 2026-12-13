# ✨ Feature: Registro Institucional, Acceso y Gestión de Integrantes

> **Categoría:** ✨ Feature  
> **Identificador:** `registro-institucional-y-gestion-usuarios`  
> **Prioridad:** Alta (Requerimiento 1 — Base habilitante del producto)  
> **Responsable:** Product Manager  

---

## 1. Contexto y Justificación

El objetivo principal del producto es ofrecer una plataforma educativa donde múltiples instituciones puedan operar de forma independiente para que sus profesores creen cuestionarios y sus estudiantes los respondan.

Para que cualquier profesor pueda crear un cuestionario o cualquier estudiante pueda responderlo, primero debe existir una institución registrada, una persona administradora responsable de esa institución y un mecanismo seguro para dar de alta a profesores y estudiantes dentro de ella. Por esta razón, el **primer requerimiento** para iniciar el desarrollo completo del producto es habilitar la incorporación de instituciones, el acceso a la plataforma y la gestión de sus integrantes.

---

## 2. Mapa de Entrega del Producto (Visión Incremental)

Este requerimiento corresponde al primer paso de tres entregas funcionales necesarias para completar la versión inicial del producto:

1. **Requerimiento 1 (Este documento):** Registro público de institución y administrador, inicio de sesión, consulta de perfil e institución, y gestión de profesores y estudiantes por institución.
2. **Requerimiento 2 (Siguiente):** Creación de cuestionarios de selección única por parte del profesor y asignación a estudiantes de su institución.
3. **Requerimiento 3 (Cierre v1):** Consulta de cuestionarios asignados y envío de respuestas con calificación inmediata para estudiantes.

---

## 3. Objetivo de Producto

Permitir que cualquier centro educativo se registre de forma autónoma junto con su primer Administrador, que los integrantes de la institución puedan iniciar sesión de forma segura y consultar su identidad institucional, y que únicamente el Administrador incorpore y consulte a los Profesores y Estudiantes de su propia institución con aislamiento total frente a otras instituciones.

---

## 4. Actores y Roles

| Rol | Descripción funcional |
| :--- | :--- |
| **Nuevo Administrador (Visitante)** | Persona externa que solicita el alta pública de una nueva institución educativa y queda registrada como su administradora inicial. |
| **Administrador** | Responsable operativo de una institución. Puede dar de alta a profesores y estudiantes dentro de su institución y consultar el directorio institucional. No crea ni responde cuestionarios. |
| **Profesor** | Integrante de la institución habilitado para iniciar sesión y consultar su propio perfil y su institución. En etapas posteriores creará cuestionarios. |
| **Estudiante** | Integrante de la institución habilitado para iniciar sesión y consultar su propio perfil y su institución. En etapas posteriores responderá cuestionarios asignados. |

---

## 5. Historias de Usuario

### HU-01: Registro público de una nueva institución y su Administrador
> **Como** representante de una institución educativa,  
> **quiero** registrar mi institución creando al mismo tiempo mi cuenta de Administrador,  
> **para** comenzar a configurar mi centro educativo en la plataforma sin depender de un proceso manual.

### HU-02: Inicio de sesión en la plataforma
> **Como** integrante registrado de una institución (Administrador, Profesor o Estudiante),  
> **quiero** iniciar sesión con mi correo electrónico y contraseña,  
> **para** acceder de forma segura a las funciones permitidas para mi rol dentro de mi institución.

### HU-03: Consulta de perfil propio y datos de la institución
> **Como** usuario con sesión iniciada,  
> **quiero** consultar la información básica de mi cuenta y de la institución a la que pertenezco,  
> **para** confirmar mi identidad, mi rol y mi contexto institucional en todo momento.

### HU-04: Incorporación de Profesores y Estudiantes por el Administrador
> **Como** Administrador de una institución,  
> **quiero** crear cuentas para Profesores y Estudiantes pertenecientes a mi institución,  
> **para** habilitar al equipo docente y al alumnado que participarán en los cuestionarios.

### HU-05: Consulta del directorio de integrantes de la institución
> **Como** Administrador de una institución,  
> **quiero** listar a los integrantes de mi institución filtrando opcionalmente por rol y navegando por páginas,  
> **para** verificar qué profesores y estudiantes están dados de alta en mi centro educativo.

---

## 6. Alcance

### Incluido en este requerimiento
- Alta pública conjunta de una nueva institución y su primer Administrador, entregando acceso inmediato a su sesión al finalizar.
- Inicio de sesión mediante correo electrónico y contraseña para cualquier rol válido.
- Consulta del perfil del usuario autenticado y de los datos generales de su institución.
- Creación de cuentas con rol de Profesor o Estudiante exclusivamente por parte de un Administrador autenticado, asociándolas automáticamente a su misma institución.
- Listado de integrantes de la institución del Administrador, con navegación por páginas y filtro opcional por rol (Profesor o Estudiante).

### Fuera de alcance (para requerimientos posteriores o futuras versiones)
- Creación, consulta, asignación o respuesta de cuestionarios (pertenecen a los Requerimientos 2 y 3).
- Autorregistro público de Profesores o Estudiantes, o solicitud pública para unirse a una institución existente.
- Edición, suspensión o eliminación de instituciones o cuentas de usuario.
- Recuperación o restablecimiento de contraseñas.
- Creación de múltiples Administradores dentro de una misma institución desde el directorio.

---

## 7. Reglas de Negocio

1. **Creación indivisible de institución y Administrador:** Al completar el registro público, la institución y su Administrador deben crearse juntos como una sola operación; si ocurre cualquier problema con uno de los dos, no debe crearse ninguno.
2. **Restricción del registro público:** El registro abierto al público únicamente crea una institución nueva con su primer Administrador. Nunca se permite indicar otro rol ni vincularse a una institución ya existente por esta vía.
3. **Unicidad de institución y correo electrónico:** Cada institución debe ser identificable de forma única y cada correo electrónico puede usarse una sola vez en toda la plataforma (sin distinguir entre mayúsculas y minúsculas).
4. **Acceso exclusivo para cuentas e instituciones activas:** Solo pueden iniciar sesión usuarios activos que pertenezcan a una institución activa.
5. **Creación restringida de integrantes:** Únicamente un Administrador con sesión iniciada puede registrar nuevos Profesores o Estudiantes. Ni Profesores ni Estudiantes pueden crear cuentas.
6. **Pertenencia automática a la institución:** Todo Profesor o Estudiante creado por un Administrador queda automáticamente asignado a la institución de ese Administrador, sin posibilidad de elegir o modificar la institución de destino.
7. **Aislamiento estricto entre instituciones:** Ningún usuario (incluido el Administrador) puede ver, consultar o interactuar con integrantes de otra institución diferente a la suya.
8. **Confidencialidad de credenciales:** La contraseña del usuario nunca debe mostrarse ni incluirse en ninguna respuesta de consulta o listado.
9. **Protección contra uso abusivo:** El registro público de instituciones y el inicio de sesión deben contar con protección contra intentos repetitivos o automatizados excesivos.

---

## 8. Supuestos y Dependencias

- **Supuesto 1:** El Administrador conoce los datos básicos (nombre, correo y contraseña inicial) de los Profesores y Estudiantes que dará de alta en su institución.
- **Supuesto 2:** En esta primera versión no se requiere verificación de correo electrónico por mensaje externo; las cuentas creadas quedan operativas de inmediato.
- **Dependencia:** Este requerimiento es prerrequisito obligatorio para iniciar el Requerimiento 2 (creación y asignación de cuestionarios por parte de los Profesores).
