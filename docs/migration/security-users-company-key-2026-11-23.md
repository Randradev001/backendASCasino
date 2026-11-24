# Seguridad: clave de usuario por empresa

Fecha: 2026-11-23.

## Decisión

`USUARIOS` permite repetir `UsuLogin` en distintas empresas. La clave primaria es
`(GECODEMP, UsuLogin)`, y `SEGUSUCRED` usa la misma clave para que la credencial quede
aislada por empresa. `SEGUSUEMP` mantiene el estado y el perfil de la relación del
usuario con la empresa.

## Migración aplicada

Se ejecutó `database/20261123_usuarios_empresa_pk.sql` sobre `BDADP_CASINO`. El script:

- completó `USUARIOS.GECODEMP` desde `SEGUSUEMP` cuando faltaba;
- agregó `SEGUSUCRED.GECODEMP` y lo homologó con `USUARIOS`;
- reemplazó las claves y referencias simples por claves compuestas;
- se detiene si encuentra un usuario actual asociado a varias empresas sin filas
  separadas, para evitar duplicar datos sin decisión de negocio.

La verificación local confirmó las claves `(GECODEMP, UsuLogin)` en `USUARIOS` y
`SEGUSUCRED`; las 25 cuentas actuales pertenecen a la empresa 1.

## Código afectado

El backend agrega `GECODEMP` a los joins de autenticación, sesiones, credenciales,
catálogo de usuarios, permisos y consultas que recuperan datos del usuario. Las
operaciones de alta, edición, eliminación y cambio de clave quedan acotadas a la
empresa de la sesión.
