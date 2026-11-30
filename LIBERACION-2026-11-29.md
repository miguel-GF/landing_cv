# Liberación 2026-11-29 — Currículum docente

Documento de despliegue de la liberación que incluye: foto obligatoria del docente con recorte, avatar en el admin, dos estados del expediente, porcentaje de avance, detalle del docente, corrección del copiado de contraseña y modo lectura para expedientes cerrados.

---

## 1. Resumen de cambios

### Funcionalidad
- La **fotografía del docente** ahora es obligatoria y se captura al inicio de “Datos personales”.
- Antes de subirla se abre un **recorte cuadrado** (Cropper.js local). Se guarda un JPG de 800 × 800.
- La foto se guarda como un documento más en `curriculum_docentes_archivos` con `tipo = 'foto'` (sin tablas ni columnas nuevas).
- El admin ve la foto como **avatar** en el listado y puede abrirla en grande en un modal.
- El admin y el detalle muestran **dos estados**:
  - Global: `Activo` / `Baja`.
  - Expediente: `Abierto` / `Cerrado`.
- Se muestra el **% real de avance** del docente (15 campos + 10 documentos).
- El detalle del docente tiene tarjeta con foto, estados, folio, nacimiento (con edad) y celular, sin botones de acción.
- Se corrigió el **copiado de contraseña** en el alta del CV y en el admin.
- Si el expediente está **cerrado**, el docente entra en **modo lectura**: banner de aviso, campos inactivos y botón de guardar bloqueado. La API rechaza el guardado con `status: 423`.
- El buscador del admin filtra por **nombre, folio o correo institucional**.
- El listado muestra activos y bajas con `historico = 0`. Los expedientes que ya están en `Baja` se marcan con `historico = 1` para ocultarlos.

### Repositorios y commits

**Frontend — `ipes-curriculum`**
```
36e31ad feat: foto obligatoria del docente y avatar en admin
516af33 feat: dos estados y avance en admin, detalle con tarjeta del docente
1a20f02 feat: foto en datos personales con recorte cuadrado
24f00a4 fix: copiar contrasena dentro del modal para evitar el focus trap
bfc59db feat: modo lectura para expediente cerrado en el formulario docente
a747e09 feat: buscar curriculums por folio y correo institucional
```

**Backend — `school-control`**
```
0285376 feat: agregar foto obligatoria del docente al curriculum
722615a feat: estados y porcentaje de avance en listado y detalle de CV
a449592 feat: bloquear guardado cuando el expediente esta cerrado
baede21 feat: ocultar curriculums historicos y marcar bajas
```

---

## 2. Despliegue del backend (`school-control`)

### 2.1 Archivos a subir
```
app/Constants.php
app/Http/Controllers/DocenteController.php
app/Http/Requests/DocenteGuardarCVRequest.php
app/Services/Actions/DocenteServiceAction.php
```

### 2.2 ¿`npm run build` o `composer dump-autoload`?
**Ninguno de los dos es necesario para esta liberación.**

- No se tocó `resources/js`, `resources/css`, `package.json` ni `vite`/`webpack`, así que **no hace falta `npm run build`**.
- No se agregaron clases, namespaces ni dependencias nuevas, así que **no hace falta `composer dump-autoload`**. Si el proceso de despliegue ya ejecuta `composer install --optimize-autoloader`, es inofensivo, pero no es obligatorio.

### 2.3 Columnas de base de datos (SQL directo, sin migraciones)
No se usan migraciones de Laravel. El script está en el repo backend:

```
school-control/database/sql/curriculum_password_y_estados.sql
```

Abre el archivo y ejecútalo directamente en el cliente SQL al que ya estás conectado. **No configura IP, usuario ni base de datos.**

Agrega solo lo que falte:
- `password_hash`, `access_token_hash`, `access_token_expira`
- `finalizado_fecha`
- `historico` (`0` = visible, `1` = histórico oculto del listado)
- `ruta` en `curriculum_docentes_archivos`
- Compatibilidad: `correo_institucional`, `comentarios` y `descripcion`
- Deja en `NULL` los campos que permiten avances parciales (`numero_celular`, nombre, nacimiento, domicilio, etc.).
- Crea el índice `idx_curriculum_correo_institucional`.
- Marca con `historico = 1` los expedientes que **ya están en `Baja`**, para que no aparezcan.

MySQL no soporta `ADD COLUMN IF NOT EXISTS`. El script usa un procedimiento que **ignora los errores 1060 (columna duplicada) y 1061 (índice duplicado)**, así que se puede ejecutar completo aunque ya existan columnas.

#### SQL para copiar y pegar

```sql
DROP PROCEDURE IF EXISTS cv_agregar_columnas;

DELIMITER $$
CREATE PROCEDURE cv_agregar_columnas()
BEGIN
  DECLARE CONTINUE HANDLER FOR 1060 BEGIN END;
  DECLARE CONTINUE HANDLER FOR 1061 BEGIN END;

  ALTER TABLE curriculum_docentes ADD COLUMN correo_institucional VARCHAR(150) NULL;
  ALTER TABLE curriculum_docentes ADD COLUMN comentarios TEXT NULL;
  ALTER TABLE curriculum_docentes_archivos ADD COLUMN descripcion TEXT NULL;

  ALTER TABLE curriculum_docentes ADD COLUMN password_hash VARCHAR(255) NULL;
  ALTER TABLE curriculum_docentes ADD COLUMN access_token_hash VARCHAR(64) NULL;
  ALTER TABLE curriculum_docentes ADD COLUMN access_token_expira TIMESTAMP NULL;

  ALTER TABLE curriculum_docentes ADD COLUMN finalizado_fecha TIMESTAMP NULL;

  ALTER TABLE curriculum_docentes ADD COLUMN historico TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = registro historico; no se muestra en el listado activo';

  ALTER TABLE curriculum_docentes_archivos ADD COLUMN ruta VARCHAR(200) NULL;

  ALTER TABLE curriculum_docentes ADD INDEX idx_curriculum_correo_institucional (correo_institucional);
END$$
DELIMITER ;

CALL cv_agregar_columnas();
DROP PROCEDURE IF EXISTS cv_agregar_columnas;

-- Ocultar los expedientes que ya están de baja
UPDATE curriculum_docentes
SET historico = 1
WHERE LOWER(COALESCE(status, '')) = 'baja'
  AND COALESCE(historico, 0) = 0;

ALTER TABLE curriculum_docentes
  MODIFY COLUMN numero_celular VARCHAR(20) NULL,
  MODIFY COLUMN nombre VARCHAR(220) NULL,
  MODIFY COLUMN fecha_nacimiento DATE NULL,
  MODIFY COLUMN ciudad VARCHAR(30) NULL,
  MODIFY COLUMN estado VARCHAR(30) NULL,
  MODIFY COLUMN pais VARCHAR(30) NULL,
  MODIFY COLUMN estado_civil VARCHAR(15) NULL,
  MODIFY COLUMN genero VARCHAR(20) NULL,
  MODIFY COLUMN correo_electronico VARCHAR(150) NULL,
  MODIFY COLUMN domicilio_calle TEXT NULL,
  MODIFY COLUMN domicilio_no_exterior VARCHAR(10) NULL,
  MODIFY COLUMN domicilio_colonia VARCHAR(40) NULL,
  MODIFY COLUMN domicilio_ciudad VARCHAR(40) NULL,
  MODIFY COLUMN domicilio_estado VARCHAR(40) NULL,
  MODIFY COLUMN domicilio_codigo_postal VARCHAR(5) NULL;

SHOW COLUMNS FROM curriculum_docentes
  WHERE Field IN (
    'finalizado_fecha', 'password_hash', 'access_token_hash',
    'access_token_expira', 'numero_celular', 'correo_institucional', 'historico'
  );

SHOW COLUMNS FROM curriculum_docentes_archivos
  WHERE Field IN ('ruta', 'descripcion');

SHOW INDEX FROM curriculum_docentes
  WHERE Key_name = 'idx_curriculum_correo_institucional';
```

### 2.4 Cachés y OPcache
Después de subir los archivos:
```bash
php artisan optimize:clear
```
Si producción usa cachés, reconstruirlas:
```bash
php artisan config:cache
php artisan route:cache
php artisan view:cache
```
Si OPcache está configurado con `validate_timestamps=0`, **reiniciar PHP-FPM o Apache** para que tome las clases nuevas.

### 2.5 Storage
La foto usa el mismo flujo de guardado que los demás documentos. Verificar que:
```
storage/app
```
tenga permisos de escritura para el usuario de PHP.

### 2.6 SQL opcional (no es parte del despliegue)
`database/sql/curriculum_cerrar_todos.sql` solo se usa si se van a cerrar currículums de forma masiva.
Ahora exige **10 documentos** (incluye `foto`). No ejecutarlo si no se va a usar.

### 2.7 Reabrir expedientes cerrados sin foto
Si había expedientes cerrados antes de que la foto fuera obligatoria, hay dos scripts (solo contienen el `UPDATE`):

```
school-control/database/sql/curriculum_reabrir_sin_foto.sql
school-control/database/sql/curriculum_reabrir_sin_foto_estricto.sql
```

- `curriculum_reabrir_sin_foto.sql`: reabre **todos** los cerrados que no tienen foto activa.
- `curriculum_reabrir_sin_foto_estricto.sql`: reabre **solo** los que ya tenían los otros 9 documentos; es decir, únicamente les falta la foto.

Ambos:
- Los regresan a `Activo` y limpian `finalizado_fecha`.
- No tocan bajas, históricos ni expedientes que ya tienen foto.

Así el docente puede entrar y subir su fotografía.

---

## 3. Despliegue del frontend (`ipes-curriculum`)

Es un proyecto estático: **no tiene build**. Solo se suben los archivos.

### 3.1 Archivos a subir
```
index.html
ver-curriculums.html
detalle-archivos.html
js/main.js
js/ver-latest.js
js/detalle.js
js/cropper.min.js        ← NUEVO, no olvidar
css/app.css
css/cropper.min.css      ← NUEVO, no olvidar
```

### 3.2 ⚠️ Configuración obligatoria antes de subir
Revisar `js/config.js`. Actualmente tiene:
```js
const IPES_API_BASE_URL = IPES_ES_ENTORNO_LOCAL
  ? "http://school-control.test/api/v1"
  : "http://127.0.0.1:8000/api/v1";
```

En producción **no debe quedar `127.0.0.1:8000`**: apuntaría a la máquina de cada usuario.
Cambiar la URL del entorno no local por la URL real del API, por ejemplo:
```js
: "https://api.tudominio.com/api/v1";
```

Verificar también:
- `IPES_BEARER_TOKEN`: debe ser el token real de producción (el que acepta el middleware `api.key`).
- `IPES_LOGOUT_REDIRECT_URL`: debe corresponder a la pantalla de admin.
- CORS del API: el origen del frontend debe estar permitido por el backend.

Si se edita `config.js` directamente en el repo, el entorno local sigue funcionando porque `*.test` toma la rama local.

### 3.3 Caché del navegador
Los archivos `js/*.js` y `css/*.css` se referencian sin versión. Después de subir:
- Limpiar caché del servidor/CDN si existe.
- Pedir a los usuarios recargar sin caché (`Ctrl + F5`).

---

## 4. Checklist de despliegue

### Backend
- [ ] Subir los 4 archivos PHP.
- [ ] Ejecutar directamente `database/sql/curriculum_password_y_estados.sql` en la base de datos (sin IP, usuario ni migraciones). Ignorar errores 1060/1061 si la columna o el índice ya existen.
- [ ] Si hay expedientes cerrados sin foto, ejecutar `database/sql/curriculum_reabrir_sin_foto.sql` o `curriculum_reabrir_sin_foto_estricto.sql` según el caso.
- [ ] Ejecutar `php artisan optimize:clear`.
- [ ] Reconstruir cachés (si aplica).
- [ ] Reiniciar PHP-FPM/Apache (si OPcache no valida timestamps).
- [ ] Verificar permisos de `storage/app`.

### Frontend
- [ ] Subir HTML, JS y CSS, incluyendo `cropper.min.js` y `cropper.min.css`.
- [ ] Configurar `js/config.js` con la URL y token de producción.
- [ ] Verificar CORS del API.
- [ ] Limpiar caché / recargar sin caché.

---

## 5. Pruebas sugeridas después del despliegue

1. **Docente nuevo:** correo nuevo → contraseña generada → copiar contraseña → recortar y subir foto → guardar → el % de avance sube.
2. **Docente existente:** correo + contraseña → el formulario abre con su información y foto.
3. **Admin:** el listado muestra avatar, estado global, estado del expediente y % de avance.
4. **Buscador:** filtrar por nombre, folio y correo institucional.
5. **Históricos:** los expedientes marcados con `historico = 1` no aparecen; los que están en `Baja` con `historico = 1` quedan ocultos.
6. **Detalle:** clic en “Ver documentos” → tarjeta con foto, estados, folio, nacimiento + edad y celular.
7. **Cierre:** cerrar un CV completo → el docente puede entrar, pero ve el banner de “expediente cerrado”, el botón de guardar está bloqueado y la API responde `status: 423` si se intenta guardar.
8. **Reapertura:** el admin reabre el CV → el docente puede volver a guardar.
9. **Copiar contraseña:** tanto en el alta del docente como en el botón “Contraseña” del admin.

---

## 6. Cosas que NO se despliegan
- `public/build-2026-11-16.zip` y `public/build-2026-11-20.zip` (ZIPs de build, no se commitean).
- La tabla local `accesoexpedientesdocentes` y el usuario de prueba `admin` / `IpesLocal2026`: son **solo para el entorno local**. En producción se usa el usuario real del admin.

---

## 7. Rollback
Si fuera necesario revertir:
```bash
# Backend
git revert a449592 722615a 0285376
# Frontend
git revert bfc59db 24f00a4 1a20f02 516af33 36e31ad
```
No hay migraciones nuevas que deshacer en esta liberación. El SQL crudo solo agrega columnas e índice y no borra datos; si se aplicó, no es necesario revertirlo para volver atrás el código.
