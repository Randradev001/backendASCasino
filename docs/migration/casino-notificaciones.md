# Notificaciones de la campana

Implementación local 2026-12-07. Sustituye datos de ejemplo por eventos persistentes.
No envía correos ni notificaciones push; opera dentro de la aplicación.

- Solicitante: preparación, entrega y rechazo de pedidos de su RUT.
- Casino (55/1/10): nuevos pedidos, modificaciones, anulación, rechazo, evaluación
  y avisos de tiempo del Casino vinculado por `SSP06MACasinoUsuario` y `CASINO_ADM`.
- Administrador de Seguridad (ADMINFULL y configuración vigente): todos los eventos
  de la empresa conectada, sin cruzar empresas.

GET `/casino/notificaciones` devuelve últimas 100 y total sin leer.
POST `/casino/notificaciones/:id/leida` marca una; `todas` marca las visibles.
La lectura es independiente por empresa, usuario y evento. El backend aplica el alcance
en cada consulta y escritura; no acepta empresa ni destinatario desde pantalla.

`database/20261207_casino_notificaciones.sql` crea tablas y triggers. Los cambios de
estado, modificaciones y evaluaciones generan eventos dentro de la transacción SQL.
Rechazo y anulación se registran explícitamente para distinguir el origen del estado 5.
Las modificaciones incluyen el guardado de productos del borrador, cuya cabecera se
actualiza en el mismo flujo. No se generan eventos históricos retroactivos.

El worker evalúa cada 15 segundos pedidos enviados (estado 1). Genera el aviso del tramo
actual: 60, 45, 30, 20, 10 minutos o vencido. Una clave única por pedido, horario y tramo
evita duplicados, incluso con varios procesos. Al arrancar tarde no acumula avisos
de tramos pasados. Usa GETDATE, igual que los horarios del flujo operacional SQL.
Al aceptar, entregar, recibir o anular se detiene la generación y los recordatorios
anteriores dejan de aparecer; los eventos de estado se conservan.
El frontend consulta cada 15 segundos mientras la pestaña está visible.
La campana del encabezado muestra el total y las últimas 100 notificaciones reales,
permite marcar una o todas como leídas y presenta los estados vacío, sin permiso y error.

Verificación local 2026-12-07: las dos tablas y ambos triggers existen en
`BDADP_CASINO`. Se observaron cero eventos almacenados y cero pedidos enviados dentro
de la ventana de recordatorios al momento de la consulta. La instalación de tablas y
triggers no crea notificaciones retroactivas para pedidos anteriores.
