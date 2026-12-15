# Operación completa · IPES Curriculum

Cómo levantarlo, sus variables y secretos, servicios conectados y cómo publicarlo. Vigente al **14-dic-2026**.

> **Aquí no hay secretos.** Cada variable dice *dónde vive* su valor. Nunca pegues valores reales en este archivo.

## 1. Qué es

Frontend estático para que los docentes del IPES capturen y actualicen su currículum. Inicia sesión con la cuenta del sistema escolar.

**Tecnología:** HTML, CSS, Bootstrap 5 y Vue 3, **sin build**. Backend: proyecto Laravel (ver `AGENTS.md`).

## 2. Levantar en tu PC

Se sirve tal cual con Laragon: `http://localhost/ipes-curriculum/`. No hay compilación ni `npm`. La configuración activa está en `js/config.js` (el `.env` es solo referencia: los archivos estáticos no lo leen).

## 3. Variables de entorno y secretos

| Variable | Para qué |
|---|---|
| `IPES_API_BASE_URL` | Dirección de la API del sistema escolar |
| `IPES_API_BEARER_TOKEN` (**secreto**) | Token de la API |
| `IPES_SESSION_DURATION_MINUTES`, `IPES_SESSION_STORAGE_KEY`, `IPES_LOGOUT_REDIRECT_URL` | Sesión del docente |

Viven en `.env` local (referencia) y se reflejan en `js/config.js` al publicar. Revisa que ningún token secreto quede en el `js/config.js` publicado.

## 4. Servicios externos y accesos

| Servicio | Para qué |
|---|---|
| API Laravel del sistema escolar | Login y guardado del CV |
| Hosting estático | Publicación |
| GitHub | Código (`miguel-GF/landing_cv`) |

## 5. Publicar

Subir los archivos estáticos al hosting según la nota de liberación vigente (`LIBERACION-*.md`). Los `.zip` fechados son respaldos: no borrarlos ni subirlos a git.

## 6. Notas

- Los archivos reales `.env` / `.dev.vars` nunca se versionan; los respaldos `.zip` fechados y las bases locales tampoco.
- Flujo del docente, endpoints, base y cuidados conocidos: `AGENTS.md` (fuente de verdad).
