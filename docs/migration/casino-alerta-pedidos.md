# Alerta en el historial de pedidos

El historial de Casino muestra una campana por pedido. Una campana sin activar abre un
formulario que exige una glosa de 1 a 100 caracteres. El servicio guarda la glosa en
`SSP06OPPedidosPlanta.PEDComenAlert` y cambia `PEDAlerta` de 0 a 1 en una sola operación.
La campana activa permite consultar la glosa y no admite una segunda activación.

La empresa proviene de la sesión. El endpoint usa el mismo permiso y alcance del
historial: 55/1/90 cubre toda la empresa; los demás permisos habilitados se restringen
al RUT del usuario. Un pedido fuera de ese alcance responde 404 y una alerta ya activa
responde 409. `NULL` en `PEDAlerta` se trata como 0 para los pedidos anteriores.

La base local examinada el 2026-12-02 ya tenía `PEDAlerta smallint NULL` y
`PEDComenAlert varchar(100) NULL`, ambos sin valor predeterminado. El script
`database/20261202_casino_alerta_pedidos.sql` reproduce las columnas si faltan,
inicializa alertas nulas y agrega el valor predeterminado 0. La creación de pedidos
también envía 0 explícitamente. El script no se aplicó a la base local en este cambio.

La vista operacional `/casino/solicitudes` incorpora los pedidos alertados al filtro
“Acciones pendientes” junto con los estados 1 y 2. La consulta sigue limitada a la
empresa y al Casino del usuario. Cada pedido alertado muestra una campana activa que
abre `PEDComenAlert` en un cuadro de solo lectura.

El botón “Marcar como visto” cambia atómicamente `PEDAlerta` de 1 a 2 y guarda
`PEDLogAlerta=GETDATE()`. Exige el permiso 55/1/10 y el mismo Casino vinculado al usuario.
El campo `PEDLogAlerta datetime NULL` ya estaba en la base local; se añadió al esquema
y al script reproducible. En el historial, una alerta vista conserva la campana y la
glosa consultable, con un color distinto y sin opción de crearla nuevamente.
El popup del historial para `PEDAlerta=2` presenta la glosa como texto de solo lectura
y muestra la fecha y hora guardadas en `PEDLogAlerta`.
En solicitudes, los filtros “Entregado” y “Todos” también presentan una campana verde
“Vista” para los pedidos con `PEDAlerta=2`. El popup muestra la glosa y, si está
registrada, la fecha y hora de `PEDLogAlerta`, sin botón de actualización.
