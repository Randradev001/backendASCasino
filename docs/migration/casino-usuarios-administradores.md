# Varios administradores por casino

El RUT `SSP06MACasinosPlanta.CASIRut` conserva el responsable histórico y los datos de
contacto. La autorización operativa usa `SSP06MACasinoUsuario`, que relaciona un casino
con varios usuarios de la misma empresa. Cada usuario puede estar asociado a un solo
casino por empresa. El usuario debe estar activo y tener el rol `CASINO_ADM`; además,
la ruta mantiene el permiso 55/1/10. Quitar el rol o desactivar el casino impide el
acceso aunque la asociación persista.

`database/20261207_casino_usuarios.sql` crea la tabla y migra los responsables
históricos que tengan `CASINO_ADM` y estén activos. Si el mismo RUT figura en varios
casinos de una empresa, migra el de menor `CASICod`, coherente con el contexto único
que usa la operación. El script es reejecutable y solo migra datos al crear la tabla,
sin restaurar asociaciones que luego se retiren. La hoja Casinos del centro de cargas
admite una fila por usuario `CASINO_ADM`, repitiendo el código del casino, y vincula
todos los usuarios nuevos o existentes que no administren otro casino de la empresa.
No exige que estos usuarios sean solicitantes.

En el maestro Casinos, “Usuarios” permite seleccionar varios usuarios activos con
`CASINO_ADM` de la empresa autenticada. GET y PUT
`/casino/maestros/casinos/:id/usuarios` requieren 55/10/1. PUT recibe
`{ "logins": ["USUARIO1", "USUARIO2"] }`, reemplaza la lista del casino en una
transacción y rechaza usuarios sin rol, inactivos o asociados a otro casino. Empresa y
casino autorizado se validan en el backend. Solicitudes, tablero del Casino y
notificaciones resuelven el acceso mediante la nueva tabla.
