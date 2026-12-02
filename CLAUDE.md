# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Antes de empezar

Leer `AGENTS.md` completo: es la fuente de verdad del flujo del docente, los
endpoints, la base de datos, el estado actual del trabajo y los cuidados
conocidos. Este archivo solo resume lo necesario para orientarse y no lo
reemplaza. Al terminar una tarea, actualizar la sección **Estado actual** de
`AGENTS.md`.

## Qué es

Frontend **estático** (HTML + Bootstrap 5 + Vue 3 global + axios) para que los
docentes del IPES capturen su currículum, más una pantalla admin. No hay
`package.json`, build, linter ni tests: los archivos se sirven tal cual desde
Laragon. Las librerías JS/CSS están copiadas en el repo (`bootstrap/`,
`js/vue3.js`, `js/axios.min.js`, `js/cropper.min.js`, `js/sha256.min.js`); la
única excepción es Bootstrap Icons, que se carga desde jsDelivr.

El backend es otro repo Laravel: `C:\laragon\www\school-control`. Casi cualquier
cambio funcional toca ambos repos; mantenerlos sincronizados y hacer commit en
cada uno por separado.

## Ejecutar y probar

No hay comandos de build/test en este repo. Se prueba en navegador con Laragon
levantado:

- Docente: `http://ipes-curriculum.test/index.html`
- Admin: `http://ipes-curriculum.test/ver-curriculums.html`

Si se entra por un host `.test`, `js/config.js` apunta a
`http://school-control.test/api/v1`; en otro host usa `http://127.0.0.1:8000/api/v1`.
Si el API no responde tras reiniciar Laragon/MySQL, verificar `school-control.test`.

Backend (desde `C:\laragon\www\school-control`): `php artisan migrate`,
`php artisan config:clear`, `npm.cmd run build` (en PowerShell `npm` puede
fallar por ExecutionPolicy).

## Arquitectura

Cada página HTML monta su propia app Vue sobre `#app` con un JS dedicado; todas
cargan `js/config.js` primero, que expone `window.IPES_CONFIG` (URL del API,
token Bearer estático, sesión admin).

| Página | Script | Rol |
|---|---|---|
| `index.html` | `js/main.js` (`type="module"`, importa `js/validate.js`) | Flujo del docente: pantalla `identificacion` (correo + contraseña) → `formulario`, controladas por la variable `pantalla` |
| `ver-curriculums.html` | `js/ver-latest.js` | Admin: login (`auth/login/portalcv`, password en SHA-256 cliente), sesión en `localStorage`, listado, cerrar/reabrir |
| `detalle-archivos.html` | `js/detalle.js` | Detalle del docente y descarga de documentos |
| `ver-curriculums-anterior.html` | `js/ver.js` | Legacy; no extender |

Autenticación en dos capas: todas las llamadas llevan el Bearer estático de
`config.js` (middleware `api.key` del backend); el guardado del docente añade
`X-CV-Token`, el token temporal (8 h) que devuelve `/docente/cv/acceder`.

El docente inicia sesión con el correo y la contraseña de la tabla `usuarios`
del sistema escolar (`tipo = 'Docente'`, `status = 'ACTIVO'`; contraseñas en
texto plano). Si es válido y no tiene expediente, el backend lo crea; si el
correo no es de un docente, no se crea nada. El portal no genera ni restablece
contraseñas.

## Reglas del dominio que no se deben romper

- El identificador del docente es el **correo institucional**, no el celular.
  No reintroducir el celular como identificador (la fusión SQL histórica sí
  sigue siendo por celular, por decisión del usuario).
- El docente no cierra su CV; cerrar/reabrir es acción del admin.
- El correo institucional liga el expediente con `usuarios`: se copia de
  `usuarios.correo` en cada inicio de sesión y nunca se edita desde la captura.
- Son 10 documentos obligatorios, incluida `foto`, que se guarda como un
  documento más en `curriculum_docentes_archivos` (sin tablas nuevas).
- Los endpoints admin nunca devuelven `password_hash`, `access_token_hash` ni
  `access_token_expira`.

## Cuidados al editar

- **Cache busting:** los CSS/JS propios se incluyen con `?v=AAAAMMDD`. Al
  cambiar un asset, actualizar el sufijo en todas las páginas que lo cargan.
- **Codificación:** editar HTML/JS con las herramientas de edición, no con
  PowerShell (ha corrompido UTF-8). Verificar acentos con Node, p. ej.
  `node -e "console.log(require('fs').readFileSync('index.html','utf8').includes('Identifícate'))"`.
- No commitear `.env` ni los ZIP de respaldo (`*ipes-curriculum*.zip`,
  `js/ipes-js-*.zip`); no borrarlos sin autorización.
- `.env`/`.env.example` no se usan en ejecución; la configuración real está en
  `js/config.js`.
