# Limpieza de solicitudes de prueba

`database/20261207_eliminar_solicitudes_prueba.sql` elimina solicitudes de una empresa
en un período inclusivo. Por defecto usa `pedfechaEntrega`, igual que los filtros de
“Ver solicitudes”; `@CampoFecha='CREACION'` permite usar `PEDFechaCrea`. Borra detalle,
decisiones, entregas, evaluaciones, historial de
pago, correos de la outbox con sus intentos y notificaciones con sus lecturas. La glosa
y el estado de alerta están en la cabecera y desaparecen con ella. Las tablas de
notificaciones se omiten si todavía no están instaladas.

El período incluye todo el día `@Desde` y todo el día `@Hasta`. Todos los pedidos de
la empresa en ese rango entran en la selección, por lo que la vista previa debe
revisarse antes de aplicar la limpieza. Para usarlo, editar `@Empresa`, `@Desde`,
`@Hasta` y, si corresponde, `@CampoFecha`; ejecutar con `@Aplicar=0` y revisar las filas
devueltas. Detener los workers de correo y notificaciones, cambiar `@Aplicar=1` y
ejecutar nuevamente conectado a `BDADP_CASINO`. La operación usa una transacción y
se revierte si falla. Al terminar, la consulta de verificación debe mostrar cero
registros restantes para los pedidos seleccionados.

El script no reinicia `MACorrelativos`, ni elimina catálogos, usuarios o permisos.
Reejecutarlo tras un borrado informa que no hay pedidos en el período, sin modificar
otros registros. Preparado el 2026-12-07; no se aplicó ningún borrado al crear este
archivo.
