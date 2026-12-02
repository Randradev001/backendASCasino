# Recepción de pedidos Casino

En `/casino/pedidos/historial`, un pedido en estado 3 (Entregado) ofrece una acción
para confirmar su recepción. El servicio cambia `PedEstadoIngreso` a 4 (Recibido)
mediante una actualización condicionada al estado anterior. El endpoint usa los mismos
permisos y el mismo alcance de empresa o RUT del historial. Un pedido fuera de alcance
responde 404 y uno que ya no está entregado responde 409.

El estado 4 se incorpora a la etiqueta, los filtros del historial y solicitudes, y la
descarga general. Los KPI y las consultas mensuales siguen contando estados 3 y 4
como entregas. La evaluación propia y el control de pago del Casino continúan
disponibles después de confirmar la recepción.

`database/20261202_casino_recibido_pedidos.sql` amplía la restricción
`CK_SSP06OPPedidosPlanta_Estado` para admitir 4. El esquema reproducible también
incluye el valor.
El script se aplicó en `BDADP_CASINO` el 2026-12-02. La consulta final verificó la
restricción habilitada y confiable, con los valores 0, 1, 2, 3, 4 y 5.
