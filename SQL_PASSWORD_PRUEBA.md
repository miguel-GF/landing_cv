# SQL para password de prueba

**Contraseña para entrar:** `Ipes2026Test`

```sql
UPDATE curriculum_docentes
SET password_hash = '$2y$10$hKgmwWofFtW2xIaKeKPVzuuBfDE.4YrnUi75f/hD5XVfIH93NX586',
    access_token_hash = NULL,
    access_token_expira = NULL
WHERE correo_institucional = 'PON_AQUI_EL_CORREO';
```

Solo cambia `PON_AQUI_EL_CORREO` por el correo del docente con el que vas a probar.
