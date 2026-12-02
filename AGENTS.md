# AGENTS.md — IPES Curriculum

## 1. Qué es este proyecto

Frontend estático para que los docentes del IPES capturen y actualicen su
currículum vitae. Está hecho con HTML, CSS, Bootstrap 5 y Vue 3, sin build
para el frontend.

El backend vive en otro proyecto Laravel:

| Proyecto | Ruta local | URL local |
|---|---|---|
| Frontend | `C:\laragon\www\ipes-curriculum` | `http://ipes-curriculum.test` |
| Backend / API | `C:\laragon\www\school-control` | `http://school-control.test/api/v1` |

## 2. Cómo se conecta al API

La configuración está en `js/config.js`.

- Si el hostname termina en `.test`, usa:
  `http://school-control.test/api/v1`
- En cualquier otro dominio usa:
  `http://127.0.0.1:8000/api/v1`
- El token Bearer es estático y está en `js/config.js`.
- El API usa el middleware `api.key` del proyecto `school-control`.
- Para guardar cambios del docente se usa además el header `X-CV-Token`.

Archivos que consumen el API:

- `js/main.js` — formulario del docente.
- `js/ver-latest.js` — pantalla admin de currículums.
- `js/detalle.js` — detalle de documentos.
- `js/ver.js` — pantalla anterior de consulta (legacy).

## 3. Flujo actual del docente

> Desde 2026-12-01 el inicio de sesión se valida contra la tabla `usuarios` del
> sistema escolar. El identificador es el correo institucional, no el celular.

1. El docente captura correo institucional y contraseña en una sola pantalla.
2. `POST /docente/cv/acceder` busca en `usuarios` por correo (sin distinguir
   mayúsculas ni espacios) con `tipo = 'Docente'` (`Constants::TIPO_USUARIO_DOCENTE`)
   y `status = 'ACTIVO'`, y compara la contraseña de esa tabla.
   - **No coincide** (correo inexistente, otro tipo de usuario, inactivo o
     contraseña mala): `401` genérico. **No se crea nada.**
   - **Coincide y no tiene expediente:** se crea en `curriculum_docentes` con su
     correo y el nombre de `usuarios` (`estado: 'creado'`).
   - **Coincide y ya tiene expediente:** se abre (`estado: 'ok'`).
   - En ambos casos `curriculum_docentes.correo_institucional` queda **exactamente
     igual** a `usuarios.correo` (se copia al crear y se sobrescribe al entrar).
3. El backend devuelve un token temporal (`X-CV-Token`) y los datos del expediente.
4. El docente ve su formulario con el porcentaje de avance y puede actualizar su
   información cuando quiera. Si el admin cerró el expediente, el docente puede
   entrar y consultarlo, pero **solo en modo lectura**: no puede guardar cambios.
5. El docente **no cierra** su CV. El cierre/finalización es una acción del admin.
6. Las contraseñas se administran en el sistema escolar. El portal ya no genera
   ni restablece contraseñas.

### Documentos obligatorios (10)

`foto`, `cv`, `planeacion_academica`, `ine`, `curp`, `domicilio`,
`situacion_fiscal`, `acta_nacimiento`, `cedula_profesional`, `cuenta_bancaria`.

- `foto` es la fotografía del docente (JPG/PNG). Se guarda como un documento
  más en `curriculum_docentes_archivos`, sin tablas ni columnas nuevas.
- El admin ve esa foto como avatar en `ver-curriculums.html` y puede abrirla
  en grande en un modal.

### Reglas importantes

- El correo institucional es único a nivel aplicación. No se crean expedientes
  nuevos si el correo ya existe, ni para correos que no sean de un docente en
  `usuarios`.
- El correo institucional **no se edita en la captura**: el campo está
  deshabilitado, el frontend no lo envía y el backend lo descarta al actualizar
  (`unset` en `guardarCV`), así que la columna nunca se toca desde el formulario.
- El celular sigue siendo un dato del formulario, pero ya no es el identificador.
- Las contraseñas de `usuarios` están en **texto plano** (así las usa el sistema
  escolar); se comparan con `hash_equals`. No convertirlas a hash sin migrar
  también el sistema escolar. Hay correos repetidos en `usuarios`: se acepta
  cualquiera de los registros docentes activos cuya contraseña coincida.
- Las columnas `curriculum_docentes.password_hash` del flujo anterior quedan sin
  uso.
- El token de acceso expira a las 8 horas. Si expira, se pide correo y contraseña.
- Si el expediente está cerrado, el docente entra en modo lectura: ve el banner
  de aviso y el botón de guardar queda bloqueado. La API rechaza el guardado
  con `status: 423` aunque se intente por fuera del formulario.
- Los endpoints de admin nunca deben devolver `password_hash`,
  `access_token_hash` ni `access_token_expira`.
- Los registros en `Baja` se ignoran en las búsquedas.

## 4. Endpoints principales del backend

Base: `http://school-control.test/api/v1`

| Método | Endpoint | Uso |
|---|---|---|
| POST | `/docente/cv/acceder` | Valida correo + contraseña contra `usuarios`; crea el expediente si falta |
| POST | `/docente/cv/{id}` | Guarda cambios. Requiere `X-CV-Token` |
| POST | `/docente/cv/{id}/finalizar` | Admin: cierra el CV |
| POST | `/docente/cv/{id}/reabrir` | Admin: reabre el CV |
| GET | `/docente/cvs` | Admin: lista de currículums |
| GET | `/docente/cv/{id}` | Detalle con documentos activos |
| POST | `/docente/descargar/documento` | Descarga un documento |

Las rutas con `{id}` solo aceptan números (`whereNumber`). Se eliminaron
`POST /docente/cv/correo` y `POST /docente/cv/{id}/password` (2026-12-01).

Endpoints legacy que siguen existiendo pero ya no usa el flujo nuevo:

- `POST /docente/cv/buscar` — búsqueda por celular.
- `POST /docente/cv` — alta legacy.

## 5. Base de datos

Tablas:

- `curriculum_docentes`
- `curriculum_docentes_archivos`

Columnas nuevas del flujo actual:

- `curriculum_docentes.password_hash`
- `curriculum_docentes.access_token_hash`
- `curriculum_docentes.access_token_expira`
- `curriculum_docentes.finalizado_fecha`
- `curriculum_docentes_archivos.ruta`
- `numero_celular` ahora es nullable.
- Varios campos principales son nullable para permitir avances parciales.

Migraciones relevantes en `school-control`:

```text
database/migrations/2026_11_20_000000_add_finalizado_fecha_to_curriculum_docentes_table.php
database/migrations/2026_11_20_000001_make_curriculum_docentes_fields_nullable.php
database/migrations/2026_11_24_000000_add_password_access_to_curriculum_docentes_table.php
database/migrations/2025_01_22_230939_add_column_ruta_archivo_curriculum.php
```

SQL manual:

```text
school-control/database/sql/curriculum_agregar_campos.sql
```

## 6. SQL de fusión y cierre

Carpeta:

```text
C:\laragon\www\school-control\database\sql\
```

| Archivo | Uso |
|---|---|
| `curriculum_fusion_preview.sql` | Diagnóstico de duplicados. No modifica nada |
| `curriculum_fusion_duplicados.sql` | Fusiona por celular y marca duplicados como `Baja` |
| `curriculum_cerrar_todos.sql` | Cierra solo los CV con los 10 documentos |
| `curriculum_agregar_campos.sql` | Agrega columnas nuevas si no existen |

Notas:

- La fusión sigue siendo **por celular**, por decisión del usuario.
- No hace `DELETE` físicos: mueve documentos y marca duplicados como `Baja`.
- Los SQL demo (`curriculum_demo_*.sql`) son solo para local.

## 7. Estado actual del trabajo

Fecha de referencia: **2026-12-01**

### Terminado

- Login contra `usuarios` (2026-12-01):
  - `/docente/cv/acceder` valida contra `usuarios` (`tipo = 'Docente'`, `ACTIVO`) y
    crea el expediente si el docente no tiene; correo desconocido → `401` sin crear nada.
  - Se eliminaron `/docente/cv/correo`, `/docente/cv/{id}/password`, la generación
    de contraseñas, el modal de copiar contraseña y el botón de contraseña del admin.
  - `index.html` tiene una sola pantalla con correo + contraseña.
  - El correo del CV se iguala a `usuarios.correo` en cada inicio de sesión y no
    se puede editar en la captura (campo deshabilitado con candado).
  - Probado por HTTP: correo inexistente, administrativo, contraseña mala → 401;
    docente correcto crea el CV la 1a vez y reutiliza el mismo la 2a; intento de
    cambiar el correo al guardar se ignora.
- Backend:
  - Token temporal `X-CV-Token`.
  - Cerrar/reabrir CV para admin.
  - Migración de columnas nuevas.
  - Endpoints probados por HTTP.
  - Documento obligatorio `foto` (JPG/PNG) en la misma tabla de archivos.
  - `listarCVS` devuelve `foto` y `tiene_foto` para el avatar del admin.
  - El cierre del CV también exige la fotografía.
  - El guardado del docente responde `423` si el expediente está cerrado.
- Frontend:
  - Formulario editable con porcentaje.
  - Se quitó la pantalla de CV cerrado del docente.
  - Pantalla admin con botones de cerrar y reabrir, y modal de documentos faltantes.
  - Subida de fotografía del docente con vista previa y avance.
  - Fotografía al inicio de Datos personales con recorte cuadrado antes de
    guardar (Cropper.js local, sin CDN).
  - Avatar de la foto en el listado admin y modal para verla en grande.
  - Dos estados en admin: global (`Activo` / `Baja`) y expediente
    (`Abierto` / `Cerrado`), más el `%` real de avance del docente.
  - Detalle del docente con tarjeta de foto, estados, folio, nacimiento
    (con edad) y celular; sin botones de acción en esa pantalla.
  - Modo lectura cuando el expediente está cerrado: banner de aviso, campos
    inactivos y botón “Guardar cambios” bloqueado.
- Pruebas en navegador (flujo anterior, aún vigentes):
  - guardar cambios con `X-CV-Token`,
  - admin intenta cerrar CV incompleto y ve faltantes.
- Codificación UTF-8 corregida en frontend y backend.
- SQL de fusión y cierre.
- Build del backend ejecutado correctamente.

### Pendiente / siguiente

- Probar en navegador la nueva pantalla de inicio de sesión.
- En producción: revisar que los `curriculum_docentes.correo_institucional`
  existentes coincidan con `usuarios.correo`; si no, el docente entrará a un
  expediente nuevo vacío en lugar del suyo.
- Docentes con `tipo` vacío en `usuarios` (nivel 3) no pueden entrar hasta que
  se les asigne `tipo = 'Docente'`.
- `POST /docente/cv` (alta legacy sin token) sigue permitiendo crear expedientes
  con cualquier correo; evaluar quitarlo.
- Desplegar migraciones y SQL a producción.
- Decidir si se limpian los datos demo locales (`curriculum_demo_cleanup.sql`).
- La fusión histórica sigue siendo por celular, no por correo.
- Si se quiere, agregar una fusión/preview por correo para limpiar correos
  duplicados históricos.

## 8. Cómo trabajar en una nueva tarea

1. Leer este `AGENTS.md` primero.
2. Revisar `git status` en ambos repos.
3. Confirmar con el usuario el alcance si hay ambigüedad.
4. Mantener sincronizados frontend y backend.
5. No reintroducir el celular como identificador.
6. No exponer hashes ni tokens en respuestas.
7. Probar el flujo con el API local.
8. Actualizar la sección **Estado actual** de este archivo.
9. Hacer commit en el repo correspondiente.

## 9. Comandos útiles

Frontend local:

```text
http://ipes-curriculum.test/index.html
http://ipes-curriculum.test/ver-curriculums.html
```

Backend:

```bash
cd C:\laragon\www\school-control
php artisan migrate
php artisan config:clear
npm.cmd run build
```

> En PowerShell, `npm run build` puede fallar por ExecutionPolicy.
> Usar `npm.cmd run build`.

## 10. Commits recientes

Frontend:

```text
a0079a4 feat: nuevo flujo de captura por celular y logo institucional
caab390 fix: corregir cierre del modal de soporte y fondo
```

Backend:

```text
bb08147 feat: busqueda, actualizacion, fusion y cierre de curriculums
5e12457 chore: actualizar versiones de frontend y API
420791a docs: agregar SQL manual para campos del curriculum
7f475aa fix: simplificar SQL de campos del curriculum
8af5c93 fix: agregar columnas de curriculum solo si no existen
961029b feat: mostrar cobertura final de documentos en preview
127db0a feat: cerrar solo curriculums con los 9 documentos
```

## 11. Cuidados conocidos

- `.env` está ignorado por Git. No se commitea.
- Los ZIP `public/build-*.zip` no se deben commitear.
- Hubo problemas de codificación al editar HTML con PowerShell.
  Usar las herramientas de edición del agente y verificar con Node:
  ```bash
  node -e "const fs=require('fs'); const s=fs.readFileSync('index.html','utf8'); console.log(s.includes('Identifícate'))"
  ```
- El API y el frontend deben usar la misma URL configurada en `js/config.js`.
- El token Bearer es estático; el `X-CV-Token` es por docente.
- Si se reinicia MySQL/Laragon, validar que `school-control.test` responda.
