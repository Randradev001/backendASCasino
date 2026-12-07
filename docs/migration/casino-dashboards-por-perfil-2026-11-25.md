# Dashboards y navegación por perfil

## Propósito

Separar la lectura ejecutiva global de la operación diaria del solicitante y del
usuario Casino. Ninguna vista acepta empresa, persona o casino desde React.

## Alcance implementado

- `/dashboard/default`: panel administrativo global, protegido en backend y frontend
  por el programa 2/1/1.
- `/dashboard/mis-pedidos`: pedidos cuyo `PedRutSolicita` corresponde al RUT del
  usuario autenticado; requiere 2/1/2.
- `/dashboard/casino`: pedidos del casino activo asociado al usuario por
  `SSP06MACasinoUsuario`, con rol `CASINO_ADM`; requiere 2/1/3. La versión anterior
  resolvía el casino con `CASIRut` y el RUT del usuario autenticado.
- El grupo `Navigation` se arma con los programas autorizados del sistema 2, módulo 1,
  conservando su título, el orden y los iconos de los dashboards. Sus
  tres dashboards corresponden a 2/1/1, 2/1/2 y 2/1/3. Los grupos de atajos
  `Pidiendo al casino` y `Recepcionando pedidos` se retiraron del menú.
- Debajo de los dashboards, el panel lateral presenta tarjetas de `Dashboard >
  Accesos Directos` (2/2). Cada tarjeta usa `ProgDes` y `ProgNomGX` del menú
  autorizado de la sesión. Una asignación directa o heredada por rol en 2/2
  permite incluir la tarjeta; React comprueba además el permiso del programa de
  negocio al que apunta antes de mostrarla. Las rutas conservan su autorización
  propia en el backend. El script
  `database/20261130_accesos_directos_sistema_2_modulo_2.sql` copió inicialmente
  las asignaciones operativas equivalentes; el módulo 2 puede administrarse después
  de forma independiente. El script quedó aplicado en `BDADP_CASINO`.
- `database/20261130_dashboard_navigation_sistema_2.sql` registra los llamados React
  y copia inicialmente los accesos existentes a 2/1: `ADMINFULL` para el panel
  administrativo, 55/1/1 para el personal y 55/1/10 para el Casino. Desde entonces,
  las asignaciones del sistema 2 se administran de manera independiente.
- Las rutas React internas ignoran `ProgTarget`, por lo que el menú ya no abre estas
  pantallas en otra pestaña.

## Historial de pedidos en 6100 (2026-12-01)

La tarjeta 2/2/3 apuntaba a `/casino/pedidos/historial`, cuyo API exige 55/5/6 y
presenta pedidos de toda la empresa. `CAS_USER` otorgaba la tarjeta sin ese permiso.
El frontend ahora muestra las tarjetas de Casino solo cuando la sesión tiene también
el programa exigido por la ruta de destino. Se asignó 55/5/6 directamente a la cuenta
`nguajardo@agrosuper.com` de la empresa 6100 mediante
`database/20261201_historial_nguajardo_6100.sql`, sin ampliar la plantilla del rol
`CAS_USER` para los demás usuarios.

## Borradores

Un solicitante puede abrir un pedido propio en estado 0 desde el dashboard personal.
El backend vuelve a validar empresa, propietario, estado, productos y precios. Al
guardar reemplaza cabecera y detalle dentro de una transacción; después puede enviarse
con la transición existente 0 → 1.

Los usuarios 55/1/90 conservan la administración por otra persona, pero un usuario
común nunca puede leer, modificar ni enviar el borrador de otro solicitante.
