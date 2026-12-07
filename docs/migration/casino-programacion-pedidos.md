# Programación de pedidos

Al guardar un borrador con otros borradores vinculados se solicita confirmación:
solo este pedido o replicar a los demás borradores. Cancelar no escribe cambios.
La anulación es individual desde el listado histórico, con confirmación, mediante
POST `/casino/bi/pedidos/:numero/anular`. Usa historyAccess y resolveScope; UPDATE
condicional atómico solo admite estados 0, 1 y 2, y cambia a 5. No modifica el grupo.

La pantalla de solicitud permite seleccionar fechas adicionales mediante un calendario
multiselección. No hay límite funcional de cantidad de días ni de horizonte temporal.
Cada fecha crea una cabecera y detalle independientes, con correlativo PEDCASINOS,
igual solicitante, casino, destino, motivo, hora, indicaciones, productos y cantidades.
El PDF se copia a cada cabecera. Los precios se consultan al guardar, nunca al navegador.

`PEDProgramacion` (UUID nullable) vincula los pedidos. El script idempotente
`database/20261207_casino_programacion.sql` agrega la columna. No cambia permisos:
crear y editar conserva 55/1/1; otro solicitante requiere 55/1/90.

POST /casino/pedidos y PUT /casino/pedidos/:numero aceptan adicionalmente:
`additionalDates` (array YYYY-MM-DD), `replicateChanges` (boolean) y
`sendAfterSave` (boolean). Creación, edición, copias y envío se resuelven en una
transacción SERIALIZABLE. Responden `number` y `orders: [{number}]`.

Al editar, el usuario elige solo este pedido o los demás borradores vinculados.
Cada borrador conserva su fecha; pedidos enviados o posteriores quedan excluidos.
Se comprueba empresa y propiedad para cada pedido. El PDF vigente del origen se copia
al replicar y a las fechas nuevas. Las fechas repetidas de la programación se omiten.
No hay tarea diferida: los pedidos se crean inmediatamente con fecha futura de entrega.
