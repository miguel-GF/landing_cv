# IPES Curriculum

Landing page desarrollada con HTML5, CSS y Vue 3.

## Configuracion

Actualmente el proyecto no carga variables desde `.env`, ya que los archivos HTML y
JavaScript se sirven de forma estatica y no tienen un proceso de compilacion.

La configuracion activa se encuentra en `js/config.js`. Antes de publicar se deben
revisar al inicio de ese archivo la URL de la API, el token Bearer, la duracion de la
sesion, la clave de almacenamiento y la URL de redireccion al cerrar sesion.

En local, si se entra por `http://ipes-curriculum.test`, el proyecto usa
automaticamente `http://school-control.test/api/v1`. Para cualquier otro dominio usa
la URL configurada como respaldo.

El archivo `.env.example` queda unicamente como referencia para una posible migracion
futura a PHP o a una herramienta de compilacion como Vite.

## Flujo de captura

1. El docente inicia sesión con su **correo institucional** y la **contraseña del
   sistema escolar** (tabla `usuarios` de `school-control`). Solo entran usuarios
   con `tipo = 'Docente'` y `status = 'ACTIVO'`.
2. Si el correo no es de un docente activo o la contraseña no coincide, no se
   entra y no se crea nada.
3. Si el docente es válido y aún no tiene expediente, se crea uno ligado a su
   correo (con el nombre de `usuarios`). Si ya tiene, se abre el existente.
4. El docente puede capturar, guardar y actualizar su información. El correo
   institucional se copia de `usuarios` y no se puede editar. Si el admin cerró el expediente, el
   docente solo puede consultarlo (modo lectura).
5. El indicador flotante muestra el porcentaje, lo capturado y lo que falta.
6. El **admin** puede cerrar o reabrir un CV. Las contraseñas se administran en
   el sistema escolar, no en este portal.

## Endpoints usados

- `POST /api/v1/docente/cv/acceder` - valida correo y contraseña contra `usuarios`;
  crea el expediente si el docente aún no tiene.
- `POST /api/v1/docente/cv/{id}` - guarda cambios. Requiere el header `X-CV-Token`.
- `POST /api/v1/docente/cv/{id}/finalizar` - admin: cierra el CV.
- `POST /api/v1/docente/cv/{id}/reabrir` - admin: reabre el CV.
- `GET /api/v1/docente/cv/{id}` - detalle completo con documentos activos.
- `GET /api/v1/docente/cvs` - lista de currículums para el admin.

El backend se encuentra en el proyecto `school-control`. Para publicar este flujo se
deben ejecutar las migraciones nuevas de `curriculum_docentes`.
