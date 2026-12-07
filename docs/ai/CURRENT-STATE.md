# Estado actual de ADP Casino

2026-12-07: Ver solicitudes ofrece Excel con una fila por producto y PDF A4 de cocina
con dos vouchers por fila. Ambas salidas abarcan todos los
pedidos que cumplen los filtros de estado y búsqueda, sin limitarse a la página visible.
El backend mantiene empresa, casino y permiso 55/1/10 de la sesión.

2026-12-07: el historial de pedidos permite descargar Excel con todos los pedidos
filtrados del alcance autorizado. GET `/casino/bi/historial?export=1` mantiene los
mismos filtros, empresa de sesión y permiso; la descarga incluye una fila por pedido.

2026-12-07: el centro de cargas conserva la hoja Casinos y admite varias filas por
`CodigoCasino`, una por usuario `CASINO_ADM`. La plantilla usa `RutUsuarioCasino` y
`EmailUsuarioCasino` y admite `NombreUsuarioCasino` opcional; también se admiten los
encabezados antiguos. La importación crea
la cuenta sin exigir una fila en Solicitantes, conserva la clave inicial de los últimos
cuatro dígitos del RUT y agrega cada relación a `SSP06MACasinoUsuario`.

2026-12-07: un casino admite varios usuarios activos con rol `CASINO_ADM` mediante
`SSP06MACasinoUsuario`. El maestro Casinos permite administrar las asociaciones con
55/10/1; solicitudes, tablero y notificaciones usan esa relación. Cada usuario queda
vinculado a un casino por empresa. El script
`database/20261207_casino_usuarios.sql` se aplicó en la base local y migró dos
asociaciones existentes (6100/1 y 6101/1). Detalle:
[Usuarios administradores del casino](../migration/casino-usuarios-administradores.md).

2026-12-07: disponible el script
`database/20261207_eliminar_solicitudes_prueba.sql` para eliminar por empresa y
período inclusivo solicitudes de prueba con sus registros dependientes. Usa la fecha
de entrega por defecto y permite seleccionar la fecha de creación. Presenta vista
previa por defecto y requiere activar explícitamente el borrado; no se ejecutó la
limpieza al prepararlo. Detalle: [Limpieza de solicitudes de prueba](../migration/casino-limpieza-solicitudes-prueba.md).

2026-12-07: campana de notificaciones reales según solicitante, Casino y administrador,
con lecturas por usuario, GET `/casino/notificaciones` y POST
`/casino/notificaciones/:id/leida`. Script `20261207_casino_notificaciones.sql`
aplicado localmente; worker de avisos cada 15 segundos solo para pedidos sin aceptar.
La campana React quedó conectada a la API y consulta cada 15 segundos con la pestaña visible.
Detalle: [Notificaciones](../migration/casino-notificaciones.md).

2026-12-07: Ver solicitudes incorpora filtros `from`/`to` inclusivos por fecha de
entrega en GET `/casino/solicitudes`; inicialmente ayer y mañana en frontend.
Admite límites abiertos y aplica el rango a filas y totales, con permiso 55/1/10.

2026-12-07: el historial permite anular individualmente pedidos en estados 0, 1 y 2
mediante POST `/casino/bi/pedidos/:numero/anular`, con el mismo permiso y alcance
personal/administrativo del historial. Estados 3, 4 y 5 responden 409.
Editar un borrador con otros borradores programados pregunta el alcance antes de guardar.

Regularización local 2026-12-07: `database/20261207_adminfull_menus_local.sql`
registra los siete programas de Seguridad, tres dashboards y tres accesos directos
faltantes, con plantillas ADMINFULL en GECODEMP=0. Menú verificado para 17526007
en empresas 1 y 6100; no se copiaron permisos al usuario.

## Programación de pedidos (2026-12-07)

La solicitud permite seleccionar fechas adicionales sin límite funcional y copiar el
pedido completo con PDF. `PEDProgramacion` vincula las copias; editar permite aplicar
los cambios solo al origen o a los demás borradores, conservando sus fechas.
POST/PUT de pedidos aceptan `additionalDates`, `replicateChanges` y `sendAfterSave`;
guardado y envío del lote son transaccionales. Requiere el script
`database/20261207_casino_programacion.sql`. Detalle en
[Programación de pedidos](../migration/casino-programacion-pedidos.md).
Script aplicado en BDADP_CASINO local el 2026-12-07; columna UUID verificada (16 bytes).

Última verificación técnica local: 2026-12-02.
Los datos y validaciones funcionales históricos conservan su fecha 2026-10-16.

## Alcance activo

La solución usa dos repositorios hermanos:

- Backend: `C:\Proyectos2025\AS\backendAS`.
- Frontend: `C:\Proyectos2025\AS\frontAS`.

La base activa es `BDADP_CASINO`. Incluye únicamente Casino, las tablas de Personas que
Casino necesita, Seguridad y tablas técnicas de soporte. Los maestros frutícolas de
CONEX están excluidos.

El [alcance funcional de Casino](../migration/casino-alcance-funcional.md) registra la
cobertura de los cinco maestros, los dos flujos operativos y las cuatro consultas
mensuales solicitadas, revisada el 2026-11-16.

## Flujo técnico

```text
React/MUI
  -> entrada publica /casino
  -> /backendDocker
  -> authContext (sesión, empCod, login)
  -> middleware de permisos
  -> controlador HTTP
  -> servicio y reglas de negocio
  -> SQL Server / BDADP_CASINO
```

La cookie de sesión es `HttpOnly`. El frontend nunca decide la empresa ni autoriza una
acción por sí mismo.

La compilación del frontend usa `/casino` como ruta base. En el dominio previsto, la
entrada pública es `https://www.adpsmart.cl/casino/`; las rutas React de las tablas
inferiores son relativas a esa base.
El `index.html` compilado redirige `/` y `/index.html` a `/casino/login` cuando el
servidor entrega ese archivo en la raíz del dominio.
La raíz de IIS observada el 2026-12-03 respondió 403 antes de servir HTML. Hay un
paquete `frontASCasino/deploy/iis-root/` listo para ubicar en la carpeta física raíz
del sitio, identificada en IIS como `C:\inetpub\wwwroot\ADPSmart`; aún no se ha
instalado ni verificado en el servidor. El 404 de `/adp-root-redirect.html` confirma
que el archivo no estaba disponible en esa raíz al momento de la prueba.

Todos los controles de fecha del frontend usan MUI DatePicker con adaptador Moment,
locale `es-CL`, formato visible `DD/MM/YYYY` y contrato API `YYYY-MM-DD`.

El backend aplica además límites de cuerpo, rate limit al login, respuestas de error
JSON sin stack, `Cache-Control: no-store` y headers defensivos. CORS sigue admitiendo
hosts privados durante desarrollo, pero en producción exige la lista `CORS_ORIGINS`.

## Funcionalidad implementada

| Área | Estado | Entrada principal |
| --- | --- | --- |
| Autenticación y sesión | Implementada | `/login` |
| Inicio con correo y clave | Implementado; `(GECODEMP, UsuLogin)` es la identidad interna | `POST /seguridad/login` |
| Menú de cuenta | Pestaña Perfil con Cerrar sesión y pestaña Opciones con Cambiar clave; el diálogo solicita clave actual, nueva y confirmación | `POST /seguridad/logout` · `PUT /seguridad/password` |
| Administración de Seguridad | Implementada para `ADMINFULL`; Empresas también por permiso 1/1/1 | `/seguridad/*` |
| Usuarios por empresa destino | Implementado; PK multiempresa y programa 1/1/7 aplicados en la base local | `/seguridad/usuarios-copia` |
| Ficha y búsqueda de Personas | Implementada | `/personas` |
| Dashboard administrativo global | Implementado; programa 2/1/1 | `/dashboard/default` |
| Dashboard personal de pedidos | Implementado; programa 2/1/2 y aislado por RUT de sesión | `/dashboard/mis-pedidos` |
| Dashboard operacional del Casino | Implementado; programa 2/1/3 y aislado por Casino de sesión | `/dashboard/casino` |
| Crear solicitud Casino | Implementado | `/casino/pedidos/nuevo` |
| PDF opcional de solicitud | Carga de hasta 3 MiB al crear o editar borradores; bytes y nombre en `SSP06OPPedidosPlanta`; script `database/20261202_casino_pedidos_pdf.sql` aplicado en `BDADP_CASINO` el 2026-12-02 | `/casino/pedidos/nuevo` |
| Controlar solicitudes del Casino | Implementado; catálogo y tabla aplicados en `BDADP_CASINO` | `/casino/solicitudes` |
| Historial y detalle de pedidos | Implementado | `/casino/pedidos/historial` |
| Maestros de Casino | Implementados los cinco CRUD con listados operacionales, filtros, exportaciones y carga de imagen en productos | `/casino/maestros/*` |
| Consultas mensuales de consumo | Implementadas con rango de fechas y columnas mes/año dinámicas | `/casino/consultas/*` · 55/5/1–4 |
| Descarga general de pedidos | Implementada con filtros, paginación y exportación | `/casino/consultas/descarga-general` · 55/5/5 |
| Evaluaciones y control de pago | El solicitante evalúa pedidos propios entregados; el Casino controla pago con auditoría | Historial personal · Casino 55/1/10 |
| Correos Casino | Outbox, procesador, reintentos y pantalla de estatus implementados | `/casino/correos` · 55/1/92 |
| Solicitantes Casino | Tabla y CRUD sincronizados con Personas y Seguridad | `/casino/maestros/solicitantes` · 55/10/12 |
| Centro de cargas | Descarga del formato XLSX con instrucciones, validación previa y carga transaccional de seis catálogos; el registro persistente solo incluye cargas aplicadas | `/casino/cargas` · 55/10/13 |

El panel ejecutivo presenta cuatro conclusiones calculadas por el backend: cumplimiento,
concentración por empresa, producto líder y tendencia. También incluye un asistente
determinista de consultas rápidas que usa exclusivamente esos agregados; no consume un
modelo generativo ni transmite datos a un proveedor externo. La administración de
Seguridad conserva sus rutas y menú protegidos, pero ya no ocupa un bloque dentro del
panel ejecutivo.

El selector de faenadora del panel se construye desde `metadata.availableCompanies`.
El backend busca el mismo login, correo y RUT del usuario conectado en `USUARIOS`,
exige `SEGUSUEMP` activo y permiso efectivo 2/1/1 en cada empresa. El parámetro
`company` solo admite un código de esa lista; `all` agrega todas. Las tarjetas muestran
cada empresa autorizada, aun sin pedidos. KPI, gráficos, pedidos recientes, conclusiones
y respuestas del asistente usan el mismo alcance. La empresa conectada sigue intacta.
Los pedidos se agrupan por `GECODEMP`, no por la división interna; 6100 se presenta
como San Vicente, 6101 como Rosario y 6102 como Lo Miranda según la razón social.

El historial mantiene filtros, listado, detalle, gráfica por tipo y conclusión. Los KPI
superiores y los contadores visuales por tipo/producto se retiraron para reducir la
densidad de la pantalla, aunque el contrato backend conserva esos agregados por
compatibilidad.
Los pedidos entregados (`PedEstadoIngreso=3`) muestran en el listado una acción para
confirmar recepción. La confirmación cambia el estado a `4=Recibido` una sola vez, con
el mismo alcance de permisos del historial. El estado 4 permanece en los indicadores y
consultas de entregas, y conserva la evaluación y el control de pago.
La restricción de estados que permite el valor 4 quedó aplicada y verificada en
`BDADP_CASINO` el 2026-12-02.
La lista muestra una campana por pedido. Al activarla exige una glosa de 1 a 100
caracteres, guarda `PEDAlerta=1` y `PEDComenAlert` en `SSP06OPPedidosPlanta`, y presenta
la campana activa con la glosa consultable. La operación conserva el alcance personal o
completo del historial y rechaza una segunda activación.
En `/casino/solicitudes`, “Acciones pendientes” conserva los estados 1 y 2 y suma los
pedidos del Casino con `PEDAlerta=1`, cualquiera sea su estado. La campana activa en la
lista abre la glosa `PEDComenAlert` en un cuadro de lectura.
El cuadro permite marcar la alerta como vista: guarda `PEDAlerta=2` y la fecha y hora
del servidor en `PEDLogAlerta`. El historial conserva la glosa en modo de lectura y
distingue la alerta vista para impedir que se active de nuevo. En el popup del historial,
el estado 2 presenta la glosa bloqueada y la fecha y hora de `PEDLogAlerta`.
En los filtros “Entregado” y “Todos” de solicitudes, la campana verde “Vista” permite
consultar nuevamente la glosa y la fecha de `PEDLogAlerta`; ya no ofrece marcarla otra
vez como vista.
Desde 2026-12-01, 55/1/90 habilita el historial completo de la empresa conectada.
Quienes tienen acceso al historial por 55/5/6, 55/1/1, 2/1/2 o la tarjeta 2/2/3 sin
55/1/90 solo consultan pedidos cuyo `PedRutSolicita` coincide con `USUARIOS.UsuRut`
del usuario conectado. El mismo alcance protege indicadores, filtros, lista y detalle;
la falta de RUT asociado impide consultar la vista personal.

El grupo `Navigation` conserva su presentación y carga solo los tres dashboards desde
los programas asignados de `Dashboard > Gestion` (2/1/1–3). Se retiraron sus grupos
de atajos `Pidiendo al casino` y `Recepcionando pedidos`; las opciones operativas
siguen en el menú dinámico del sistema 55. El script
`database/20261130_dashboard_navigation_sistema_2.sql` quedó aplicado en la base
local: 1 asignación inicial para 2/1/1 y 3 para cada uno de 2/1/2 y 2/1/3
(plantillas de rol y asignaciones directas). El grupo fijo `Administracion` se retiró
del menú lateral. Seguridad permanece en el menú dinámico según los programas
asignados y la autorización del backend.

El panel lateral de tarjetas `Accesos directos` se carga desde los programas asignados
del módulo 2/2 y sus rutas en `PROGRAM.ProgNomGX`. El menú autorizado de la sesión
decide las tarjetas candidatas; React muestra cada tarjeta de Casino solo si la sesión
tiene además el permiso del programa de negocio de su ruta. Cada ruta conserva sus
permisos operativos en backend. El script
`database/20261130_accesos_directos_sistema_2_modulo_2.sql` quedó aplicado en la base
local, con 2, 1 y 2 asignaciones iniciales respectivamente; se reejecutó sin duplicados.
El 2026-12-01 se asignó 55/5/6 directamente a `nguajardo@agrosuper.com` en la empresa
6100; este permiso permite abrir el historial personal y no concede la vista completa
sin 55/1/90. `CAS_USER` no recibió 55/5/6, pero la tarjeta 2/2/3 permite abrir el
historial personal.

El menú dinámico autorizado agrega:

- `Solicitudes Casino > Operacional > Pedidos Casino` para 55/1/1.
- `Solicitudes Casino > Operacional > Ver solicitudes` para 55/1/10.
- `Solicitudes Casino > Consultas > Historial de Pedidos` para 55/5/6.
- Los cinco maestros en el módulo histórico 55/10, cada uno con su propio programa.
- Las cuatro consultas por rango en 55/5/1–4: tipo de producto, centro de costo por
  división, persona y motivo.
- La descarga general 55/5/5, con detalle por producto e intervalos de fecha abiertos.
- Evaluación visual de pedidos entregados y control de pago automático/manual auditado.
- Estado de correos para `ADMINFULL`, con cola transaccional, historial de intentos,
  reintento manual y procesador Resend configurable.
- CRUD de Empresas sobre `G_Emp` disponible en `/seguridad/empresas`, protegido
  exclusivamente por el programa 1/1/1; no requiere permisos sobre tablas relacionadas.
- Seguridad permite administrar usuarios y sus roles en una empresa destino explícita
  sin cambiar la empresa de sesión. La ruta nueva requiere administración de Seguridad;
  su entrada dinámica quedó registrada en la base local mediante
  `database/20261130_seguridad_usuarios_empresa.sql`.
- En `/seguridad/usuarios`, el alta se realiza con `Nuevo` en la empresa de sesión.
  La creación en otra empresa se ofrece en `/seguridad/usuarios-copia`, con selector
  de empresa destino cargado desde `G_Emp`; la empresa conectada no cambia.
  La clave de alta exige 8 a 64 caracteres,
  el correo es obligatorio y el backend rechaza login, correo o RUT inconsistentes
  con registros del usuario en otras empresas. La edición vuelve a comprobar la regla
  cuando cambia el correo o RUT.
- Los formularios y listados de usuarios omiten fecha de expiración, nivel de seguridad,
  perfil y tipo de usuario. El backend asigna sus valores por defecto al crear y conserva
  los existentes al editar.
- `USUARIOS.UsuCorreo` admite 100 caracteres en la base local. Los formularios de Usuarios
  y Usuarios por empresa muestran el contador y validan el mismo límite en frontend y backend.
- El formulario de Programas presenta `ProgTipo` como `1 - Programa` o `2 - Sistema`.
  `ProgNomGX` admite y cuenta hasta 100 caracteres, según `PROGRAM.ProgNomGX` en la
  base local. Como en APERP, el backend acepta solo los tipos 1 y 2 para altas y
  ediciones. El único registro histórico de tipo 0 no se modificó: 55/1/91, permiso
  de acceso a productos sin entrada de menú.
- El editor de roles muestra los usuarios asociados y conserva las acciones de los
  programas que siguen en la plantilla. La acción confirmada `Actualizar rol` quita
  programas directos de sus usuarios que ya no estén en esa plantilla, como APERP.

## Contratos de pedido

- Cabecera y detalle se escriben en una transacción.
- `GECODEMP` y `PEDSolicita` provienen de la sesión.
- `PedRutSolicita` proviene del usuario autenticado o de una persona seleccionada por
  un usuario 55/1/90.
- Un usuario 55/1/90 puede abrir el contexto y seleccionar un solicitante activo aunque
  su propio RUT no exista en `SSP06MASolicitante`.
- Los precios se vuelven a consultar en `SSP06MAProducto`.
- Los tipos con `TPPRAcceso=1` solo se muestran y aceptan al crear pedidos cuando el
  usuario tiene además 55/1/91. Los tipos con valor 0 están liberados.
- En la base local verificada el 2026-12-01, `CAS_USER` tiene los programas 2/1/2 y
  2/2/2–3. No tiene 55/1/1 ni 55/1/91; esos accesos requieren una asignación adicional
  si se espera que los usuarios puedan pedir o ver todos los tipos de producto. La
  pantalla elige inicialmente un casino que tenga productos asociados.
- React informa si el usuario ve el catálogo liberado o el catálogo completo. Una
  petición manual por un producto restringido responde 403 sin crear el borrador.
- El detalle toma división, subdivisión y centro de costo desde `SSP06MASolicitante`.
- Guardar crea estado 0; enviar cambia a estado 1.
- El PDF opcional se almacena con la cabecera del pedido. El Casino asociado puede descargarlo desde el detalle de una solicitud enviada; la respuesta fuerza descarga y no ofrece previsualización. El script `database/20261202_casino_pedidos_pdf.sql` se aplicó y reejecutó correctamente en la base local; requiere aplicación en los demás entornos.
- Un borrador propio puede recuperarse, editarse y guardarse nuevamente desde el
  dashboard personal; empresa, propietario, productos y precios se revalidan en backend.
- El historial de pedidos muestra «Modificar» para los pedidos en estado 0 cuando el usuario tiene 55/1/1. La acción abre el borrador en `/casino/pedidos/nuevo?borrador=<numero>`; los endpoints existentes vuelven a comprobar empresa, estado y propietario (o 55/1/90).
- El Casino de la sesión se resuelve por `SSP06MACasinoUsuario` y exige `CASINO_ADM` activo.
  Con 55/1/10 puede aprobar 1 → 2 confirmando fecha/hora o rechazar 1 → 5 con comentario.
- Un pedido en preparación puede entregarse 2 → 3. El backend usa la hora del servidor
  y clasifica la diferencia como a tiempo, anticipada o tarde.
- El panel personal muestra `Evaluar pedido` en los pedidos entregados y abre el detalle
  del historial. Allí el botón de evaluación aparece solo cuando el RUT del pedido
  coincide con el de la sesión. La evaluación acepta los mismos permisos que el historial,
  pero el backend vuelve a comprobar propiedad y estado entregado antes de guardarla.
- Las decisiones se auditan en `SSP06OPPedidosPlantaDecision`; empresa y casino se
  validan nuevamente dentro de la transacción.
- El detalle histórico usa la empresa autenticada y el número; sin 55/1/90 exige además
  que el RUT solicitante sea el del usuario conectado.
- `Crear y enviar` exige confirmación en React; al completarse abre el historial y el
  detalle del pedido recién creado mediante el parámetro de presentación `pedido`.
- Si la ficha del solicitante no permite imputar el consumo, el contexto identifica cuáles
  campos faltan entre división, subdivisión y centro de costo. React bloquea creación y
  envío, ofrece revisar la ficha y, para 55/1/90, seleccionar otro solicitante válido.

## Datos observados

El 2026-11-23 se habilitó localmente la empresa 6100, Faenadora San Vicente.
La cuenta 17526007 conserva su credencial y tiene ADMINFULL en esta empresa.
Se importaron 72 solicitantes, 17 tipos, 48 productos, 2 casinos, 16 destinos y
13 motivos. Ambos casinos tienen temporalmente a Andrés (17526007-2) como
responsable, por autorización explícita. Reemplazarlo cuando se disponga del RUT
real de Manuel; no se creó una identidad ficticia. El archivo original no cambió.
La plantilla descargable ahora exige `RutResponsable` en Casinos. La importación crea
la cuenta del responsable por RUT cuando falta, genera su credencial inicial y le
asigna `CASINO_ADM`; si ya existe, conserva su credencial. Este cambio de código aún
no se ha aplicado a la base ni sustituye el RUT real pendiente de Manuel.
Datos tributarios y domicilio de la empresa pendientes (RUT técnico 0 y textos vacíos).
Los solicitantes nuevos reciben como clave inicial los últimos cuatro dígitos de su RUT;
se almacena solo el hash moderno y una reimportación no reemplaza claves existentes.
Scripts reproducibles: `20261123_empresa_6100.sql` y `scripts/carga-san-vicente-6100.js`.

El 2026-12-01 se asignó `CAS_USER` a los 74 usuarios existentes de la empresa 6100 en
la base local mediante `database/20261201_cas_user_empresa_6100.sql`. La verificación
final mostró 74 usuarios con el rol y ninguno pendiente; la segunda ejecución no creó
duplicados. No se modificó la plantilla de permisos del rol.

Los siguientes valores fueron comprobados en `BDADP_CASINO`; son una fotografía y no
deben convertirse en constantes:

- 2 casinos, 7 tipos y 75 productos.
- 20 pedidos y 55 líneas de pedido en la verificación del 2026-11-17. El último
  pedido registrado tiene fecha 2026-11-10.
- 9.186 personas y 7.200 fichas con foto.
- 25 usuarios de Seguridad para la empresa 1.
- `JPALMA` y `MANDRADE` son administradores efectivos mediante `ADMINFULL`.
- `6563483`, `JPALMA` y `MANDRADE` tienen 55/1/1 y 55/5/6.
- `JPALMA` y `MANDRADE` tienen 55/1/90.

## Tablas principales

| Propósito | Tablas |
| --- | --- |
| Pedidos | `SSP06OPPedidosPlanta`, `SSP06OPPedidosPlantaDet` |
| Decisiones del Casino | `SSP06OPPedidosPlantaDecision` |
| Entregas del Casino | `SSP06OPPedidosPlantaEntrega` |
| Evaluaciones y pago | `SSP06OPEvalPedidoCasino`, `SSP06OPPedidosPlantaPagoHistorial` |
| Notificaciones | `SSP06OPCorreoOutbox`, `SSP06OPCorreoIntento` |
| Catálogo Casino | `SSP06MACasinosPlanta`, `SSP06MADestinosPlanta`, `SSP06MAMotivoPedidos` |
| Productos | `SSP06MATPProducto`, `SSP06MAProducto` |
| Personas históricas y ubicación | `FPPersonas`, `FPDivision`, `FPDivisionSub`, `FPCenCos` |
| Correlativo | `MACorrelativos` |
| Seguridad | `USUARIOS`, `SEGUSUEMP`, `ASIGSIST`, `ASIG`, `ASIGPROG`, `ASIGPROG1` |
| Empresas | `G_Emp` y vista de compatibilidad `DEFEMP` |
| Roles | `UROLES`, `URolesPorUser` |
| Sesiones y credenciales | `SEGSESION`, `SEGUSUCRED` |

## Estado de usuarios relevante

- Para crear pedidos, el RUT autenticado debe existir activo en `SSP06MASolicitante` y
  tener `DivId`, `SdiId` y `CecId` completos.
- `FPPersonas` no habilita por sí sola la creación de pedidos. Se consulta únicamente en
  Personas y como respaldo de nombres para pedidos históricos mediante la vista.

## Pendientes conocidos

1. Configurar un dominio/remitente verificado y la clave Resend en el entorno de destino;
   luego habilitar `CASINO_EMAIL_ENABLED` y `CASINO_EMAIL_WORKER_ENABLED`. La cola está
   implementada, pero el proveedor permanece deshabilitado localmente.
2. Completar la carga inicial de solicitantes y sus ubicaciones antes de habilitar el flujo.
3. Realizar validación funcional controlada con usuarios de negocio para creación,
   envío, filtros históricos y detalle.
4. Validar funcionalmente aprobación y rechazo con un usuario asociado a cada Casino.
5. Registrar al responsable `manuel.rodriguezcabello@sodexo.com` como solicitante/usuario
   antes de aplicar la plantilla San Vicente. `ProdNombre` ya admite 60 caracteres.
7. Regularizar un registro histórico en la base local: un mismo RUT y correo tiene
   `UsuLogin` distintos en las empresas 6100 y 6101. El alta nueva ya rechaza esa
   combinación; el login permite escoger empresa mientras se define el login canónico
   y se revisan sus asignaciones.

## Verificación vigente

- Backend: 74 pruebas correctas con `node --test` al 2026-12-01, incluidas validaciones
  de rangos abiertos, períodos que cruzan de año, reglas de carga Casino y firmas de
  imagen de producto.
- `npm audit` completo y `--omit=dev`: 0 hallazgos tanto en backend como frontend
  al 2026-11-16. Los gates de ambos proyectos fallan desde severidad baja.
- Runtime soportado: Node 24.22.3, declarado en `.nvmrc` y `engines` de ambos
  repositorios. Express mínimo 4.22.3; frontend Axios mínimo 1.21.1 y Vite 7.3.8.
- Frontend: ESLint dirigido y build de producción correctos al 2026-11-24; sin source
  maps y con PWA generada.
- Workbox usa glob 14.0.6 y un fork local revisable de deepmerge 4.3.1. El fork
  corrige CVE-2026-93753, aún sin parche oficial; se valida mediante pruebas y no
  mediante el catálogo de npm audit. Formik conserva su dependencia separada.
- Docker: imagen local con Node 24.22.3/Alpine 3.24, sin npm/Yarn en ejecución,
  `NODE_ENV=production` y usuario `node`. Trivy 0.76.2 informa 0 hallazgos de
  vulnerabilidades en la imagen final. Ping, headers y PNG real con Chromium
  comprobados en un contenedor sin red.
- Base: `BDADP_CASINO_BACKUP_20260803` fue renombrada a `BDADP_CASINO` el
  2026-11-17. El respaldo completo permanece en el volumen de SQL Server. El
  verificador acepta crecimiento de las tablas operativas sobre el mínimo importado,
  en vez de exigir conteos históricos inmutables.
- El script idempotente `database/20261117_casino_maestros_crud.sql` agregó
  `TPPRAcceso`, inicializó los siete tipos existentes como liberados y registró los
  llamados React de los cinco programas 55/10. Se verificó alta, edición y baja en
  los cinco catálogos y se eliminaron los registros temporales.
- El maestro de productos permite cargar, reemplazar y quitar una imagen JPEG, PNG o
  WebP de hasta 2 MB al crear o editar. El binario y su MIME quedan en
  `SSP06MAProducto.PRODImagen` y `PRODImagenMime`, aislados por la empresa de sesión;
  el cambio reproducible está en `database/20261124_casino_productos_imagen.sql`.
- El catálogo de pedidos muestra la imagen específica cuando existe y conserva la
  imagen genérica de la categoría como respaldo. Para San Vicente (empresa 6100) se
  generaron y cargaron 48 JPEG, P1 a P48. La carga autocontenida para SQL Server 2016
  está en `database/20261124_casino_productos_imagen_6100_data.sql`.
- Se verificó `TPPRAcceso` marcando temporalmente un tipo como restringido: el usuario
  común recibió seis tipos, el autorizado siete y la petición manipulada fue rechazada.
  El tipo se restauró a su valor original; 55/1/91 está asignado a la plantilla
  `CAS_USER` desde el 2026-11-23.
- Las cuatro consultas usan estado 3, fecha de entrega del detalle y el importe
  `PED1Cantidad × PED1Precio`. En 2026 las cuatro conciliaron un total de $10.747.
- El script `database/20261117_casino_evaluaciones_pago.sql` creó el historial auditable
  de control de pago. El verificador exige las tablas Casino y valida que el
  historial no contenga pedidos huérfanos.
- El script `database/20261117_casino_correo_outbox.sql` creó la outbox y su historial
  de intentos; el verificador registra ahora once tablas Casino. 55/1/92 se asignó a la
  plantilla de rol `ADMINFULL`, sin copiar el permiso a usuarios individuales.
- El 2026-11-30 se aplicó la PK `(GECODEMP, UsuLogin)` a `USUARIOS` y
  `SEGUSUCRED` con `database/20261130_usuarios_empresa_pk_compartida.sql`.
  La cuenta compartida `17526007` conserva inicialmente el mismo hash en
  empresas 1 y 6100; las credenciales quedan independientes. Se verificaron
  75 usuarios, 75 membresías y 75 credenciales, sin referencias huérfanas.
  También se registró 1/1/7 y se verificó su menú para `ADMINFULL` en ambas
  empresas. El correo resuelve el mismo `UsuLogin` en las dos.
- El script `database/20261130_seguridad_program_rutas_react.sql` quedó aplicado en
  `BDADP_CASINO`. Los programas CRUD de Seguridad 1/1/1–7 apuntan a sus rutas
  `/seguridad/*`; 1/1/1 dejó de apuntar a `/maestros-gx/empresas`. Los programas
  1/1/20, 1/1/30 y 1/1/99 no se modificaron.
- `npm run verify:casino` sigue fallando en esta base local porque tiene 11
  filas de `FPPersonas` y el verificador histórico exige al menos 9.186.
- SQL Server: versión efectiva y actualización CU pendientes en la instancia de
  destino. Hay un diagnóstico de solo lectura en
  `database/20261116_security_version_readonly.sql`.
- No se realizó despliegue, actualización del motor SQL ni UAT de negocio.

Detalle, referencias, límites y evidencia:
[Remediación de dependencias 2026-11-16](../migration/security-remediation-2026-11-16.md).

Estos resultados deben actualizarse cuando cambie la suite; no copiar cifras antiguas a
una entrega nueva sin volver a ejecutar los comandos.
