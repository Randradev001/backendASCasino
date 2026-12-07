# Centro de cargas Casino

## Propósito

La plantilla de Planta San Vicente se procesa mediante una validación previa y una
importación transaccional. Los códigos entregados por negocio se conservan como códigos
externos; las relaciones operativas siguen usando IDs internos generados por el sistema.

## Modelo

- Los cinco maestros Casino incorporan `CodigoExterno` y `Activo` sin cambiar sus claves
  históricas utilizadas por pedidos.
- División, subdivisión y centro de costo también mapean el código externo a una clave
  interna de hasta diez caracteres. Esto permite recibir centros de costo externos de
  quince caracteres sin truncarlos.
- `SSP06MASolicitante` usa `SOLId IDENTITY` y es la fuente operativa de RUT, login,
  ubicación y estado para Pedidos Casino. Se integra con Seguridad, sin depender de
  una fila equivalente en `FPPersonas`.
- `SSP06VWSolicitanteHistorico` prioriza el maestro nuevo y usa `FPPersonas` solo como
  respaldo de lectura para pedidos antiguos.
- `SSP06OPCargaCasino` registra archivo, resumen, usuario y fecha de cada carga aplicada.
  No registra validaciones previas ni intentos fallidos.

## Flujo y seguridad

- `POST /casino/cargas/validar` lee el XLSX, normaliza encabezados y devuelve conteos y
  errores por pestaña/fila. No escribe datos.
- `GET /casino/cargas/formato` descarga una plantilla vacía con instrucciones y las seis
  pestañas requeridas por el validador actual.
- `POST /casino/cargas/importar` repite la validación y aplica todas las pestañas en una
  transacción serializable. Si una fila falla no se confirma ninguna pestaña.
- Las tres rutas de cargas usan 55/10/13. El CRUD de solicitantes usa 55/10/12.
- Empresa y usuario provienen de la sesión; la planilla no puede seleccionar empresa.
- No se reciben contraseñas en la planilla. Para un solicitante sin credencial, la carga
  genera como clave inicial los últimos cuatro dígitos del RUT y almacena únicamente su
  hash `scrypt`. Las credenciales existentes no se reemplazan al reimportar.
- La pestaña Casinos exige `RutUsuarioCasino`, numérico y sin DV, junto con
  `EmailUsuarioCasino`. Cada fila representa un usuario; se repite `CodigoCasino` para
  agregar más usuarios al mismo casino. Nombre, email y estado del casino deben coincidir
  en todas sus filas. `NombreUsuarioCasino` es opcional para nuevas cuentas. El resumen
  distingue casinos únicos y usuarios de casino.
- La validación comprueba que RUT y email identifiquen a la misma persona cuando ya
  aparece en Solicitantes o Usuarios y rechaza usuarios repetidos o ya asociados a otro
  casino de la empresa. Para cuentas nuevas, comprueba además que login, RUT y correo
  coincidan con la identidad existente en otras empresas. No es necesario incluir al
  usuario en Solicitantes. Durante la
  importación se reutiliza la cuenta por RUT o se crea con ese RUT como login y el nombre
  del usuario indicado, o el nombre del Casino si se omite, como nombre de cuenta. Se
  genera una credencial con los últimos cuatro
  dígitos del RUT solo si falta, se vincula a la empresa, se asigna `CASINO_ADM` y se
  inserta la asociación en `SSP06MACasinoUsuario`. La carga es aditiva: no quita
  asociaciones ausentes del archivo. `CASIRut` conserva su valor histórico al actualizar
  un casino; para uno nuevo se toma el primer usuario de la hoja. Las plantillas anteriores
  con `RutResponsable` y `emailResponsable` siguen siendo aceptadas.
- El rol `CAS_USER` se asigna por `URolesPorUser`; no se copian permisos de la plantilla
  del rol al usuario.
- El diseño inicial de `CAS_USER` contemplaba 55/1/91 para presentar todos los tipos de
  producto activos a los solicitantes importados.

## Asignación local de CAS_USER a la empresa 6100 (2026-12-01)

El script idempotente `database/20261201_cas_user_empresa_6100.sql` asignó el rol
`CAS_USER` a las 74 cuentas de `USUARIOS` asociadas a `SEGUSUEMP` para la empresa 6100.
La transacción verificó que ninguna quedara sin rol y la segunda ejecución agregó cero
filas. Se conservaron los otros roles y permisos de cada cuenta. La plantilla local de
`CAS_USER` contiene actualmente 2/1/2 y 2/2/2–3; no contiene 55/1/1 ni 55/1/91.

## Validación de la planilla recibida

La versión revisada contiene 17 tipos, 72 solicitantes, 48 productos, 2 casinos, 16
destinos y 13 motivos. `ProdNombre` se amplió a 60 caracteres para conservar completos
los nombres de la planilla. Antes de importarla se debe completar el RUT real del
responsable `manuel.rodriguezcabello@sodexo.com` en las dos filas de Casinos.

El script idempotente es `database/20261123_casino_centro_cargas.sql`. Fue aplicado a
`BDADP_CASINO` el 2026-11-23; la planilla no se aplica mientras falte el RUT real del
responsable de los casinos.
