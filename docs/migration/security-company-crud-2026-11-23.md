# CRUD de Empresas — 2026-11-23

## Alcance

Se agregó el CRUD de la tabla física `G_Emp`, publicada como `DEFEMP` para las
consultas de compatibilidad de Seguridad. La pantalla React queda disponible en
`/seguridad/empresas` y usa el programa existente `1/1/1`, cuyo llamado es
`/maestros-gx/empresas`.

## Autorización

Las operaciones de listar, crear, actualizar y eliminar se protegen directamente con
`SistCod=1`, `Modcod=1`, `ProgCod=1`. No se exige `ADMINFULL` ni permisos sobre las
tablas que referencian `G_Emp`; las restricciones referenciales de la base siguen
evitando eliminar una empresa que tenga datos asociados.

## Campos

El formulario administra `GECODEMP`, razón social, giro, RUT, dígito verificador,
dirección, región, comuna y estado.

## Verificación

- Se confirmó en `BDADP_CASINO` que el programa `1/1/1` existe y tiene el llamado
  `/maestros-gx/empresas`.
- La ruta backend queda separada de los catálogos administrativos protegidos por
  `requireSecurityAdmin`.
