# API, rutas y permisos

Última verificación del contrato de alertas: 2026-12-02.

Todas las rutas backend cuelgan de `/backendDocker`. Salvo login, requieren la cookie de
sesión. Casino obtiene la empresa de la sesión. Solo el CRUD administrativo de usuarios
por empresa recibe `targetEmpCod` como filtro explícito; no modifica la sesión.

`POST /seguridad/login` recibe `email` y `password`; si el correo pertenece a varias
empresas y la clave valida al menos una cuenta, responde `requiresCompany` y la lista
de empresas activas. Se repite con `empCod` seleccionado y vuelve a validar la clave
de esa empresa antes de crear la sesión. Las nuevas altas
de un mismo usuario exigen el mismo `UsuLogin`, correo y RUT en todas las empresas;
la edición no permite cambiar el correo o RUT a una combinación distinta. El correo
se busca en `USUARIOS.UsuCorreo`. Dos cuentas válidas en la misma empresa se rechazan
como ambiguas; el backend no elige una arbitrariamente. Los datos históricos que
incumplen la regla todavía pueden elegir empresa en login hasta su regularización.

El dashboard administrativo resuelve `metadata.availableCompanies` desde el usuario
de sesión: mismo `UsuLogin`, correo y RUT en `USUARIOS`, acceso activo en
`SEGUSUEMP` y programa 2/1/1 efectivo en cada empresa. El parámetro opcional
`company` selecciona una de esas empresas o `all` (predeterminado); una empresa
no autorizada responde 403. `company` solo filtra el conjunto autorizado y no cambia
la empresa conectada. `companies` contiene una tarjeta por empresa del filtro, aun
sin pedidos. KPI, gráficos, pedidos recientes, conclusiones y asistente se calculan
sobre ese mismo conjunto.

## Casino

| Método y ruta | Propósito | Permiso efectivo |
| --- | --- | --- |
| `GET /casino/notificaciones` | Últimas 100 notificaciones visibles y total sin leer | `ADMINFULL` o 55/1/10 o 55/1/1 o 55/5/6 o 2/1/2 o 2/2/3; el backend filtra por empresa, RUT y casino asociado |
| `POST /casino/notificaciones/:id/leida` | Marcar un evento visible como leído; `todas` marca todos los visibles | Mismo alcance que GET |
| `GET /casino/bi/pedidos` | Dashboard administrativo global | 2/1/1 |
| `GET /casino/bi/mis-pedidos` | Dashboard de la persona autenticada | 2/1/2 |
| `GET /casino/bi/casino` | Dashboard del Casino asociado a la sesión | 2/1/3 |
| `GET /casino/bi/historial` | Indicadores, filtros y listado histórico: toda la empresa con 55/1/90, pedidos propios en los demás casos | 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3 |
| `GET /casino/bi/pedidos/:numero` | Detalle con el mismo alcance del listado; pedido ajeno responde 404 | 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3 |
| `POST /casino/bi/pedidos/:numero/alerta` | Activa una alerta una sola vez y guarda `{ "comment": "glosa" }` (1 a 100 caracteres); conserva el alcance del historial | 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3 |
| `POST /casino/bi/pedidos/:numero/recibir` | Cambia `PedEstadoIngreso` de 3 a 4 si el pedido está en el alcance del historial | 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3 |
| `GET /casino/pedidos/contexto` | Solicitante y catálogos para crear | 55/1/1 |
| `GET /casino/pedidos/productos/:id/imagen` | Imagen del producto activo de la empresa autenticada | 55/1/1 |
| `POST /casino/pedidos` | Crear borrador con cabecera y detalle | 55/1/1 |
| `GET /casino/pedidos/:numero/borrador` | Recuperar un borrador propio (o ajeno con 55/1/90), incluido el solicitante seleccionado | 55/1/1 |
| `PUT /casino/pedidos/:numero` | Actualizar transaccionalmente un borrador propio | 55/1/1 |
| `POST /casino/pedidos/:numero/enviar` | Pasar borrador propio a estado 1 | 55/1/1 |
| `POST /casino/pedidos/:numero/evaluacion` | Evaluar pedido entregado propio y ajustar pago; el backend exige que el RUT del pedido sea el de sesión | 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3 |
| `GET /casino/solicitudes` | Solicitudes del Casino asociado a la sesión; `export=1` entrega todos los pedidos filtrados con sus líneas | 55/1/10 |
| `GET /casino/solicitudes/exportar/pdf` | PDF A4 para cocina con dos vouchers por fila y detalle de productos, usando los mismos filtros y alcance | 55/1/10 |
| `GET /casino/solicitudes/:numero` | Detalle operacional del mismo Casino | 55/1/10 |
| `GET /casino/solicitudes/:numero/pdf` | Descarga el PDF de una solicitud enviada del Casino asociado a la sesión | 55/1/10 |
| `POST /casino/solicitudes/:numero/alerta/visto` | Cambia `PEDAlerta` de 1 a 2 y registra `PEDLogAlerta` con la hora del servidor | 55/1/10 y Casino asociado |
| `GET /casino/solicitudes/personas/:rut/historial` | Historial de la persona en el mismo Casino | 55/1/10 |
| `POST /casino/solicitudes/:numero/aprobar` | Confirmar fecha/hora y cambiar 1 → 2 | 55/1/10 |
| `POST /casino/solicitudes/:numero/rechazar` | Exigir comentario y cambiar 1 → 5 | 55/1/10 |
| `POST /casino/solicitudes/:numero/entregar` | Registrar hora efectiva y cambiar 2 → 3 | 55/1/10 |
| `POST /casino/solicitudes/:numero/observacion` | Registrar observación del Casino | 55/1/10 y Casino asociado |
| `POST /casino/solicitudes/:numero/control-pago` | Liberar o bloquear pago con auditoría | 55/1/10 y Casino asociado |
| `GET/POST /casino/maestros/casinos` | Listar y crear casinos | 55/10/1 |
| `PUT/DELETE /casino/maestros/casinos/:id` | Editar y eliminar un casino | 55/10/1 |
| `GET/PUT /casino/maestros/casinos/:id/usuarios` | Consultar usuarios `CASINO_ADM` y reemplazar las asociaciones del casino con `{ "logins": [...] }` | 55/10/1 |
| `GET/POST /casino/maestros/destinos` | Listar y crear destinos | 55/10/2 |
| `PUT/DELETE /casino/maestros/destinos/:id` | Editar y eliminar un destino | 55/10/2 |
| `GET/POST /casino/maestros/motivos` | Listar y crear motivos | 55/10/3 |
| `PUT/DELETE /casino/maestros/motivos/:id` | Editar y eliminar un motivo | 55/10/3 |
| `GET/POST /casino/maestros/tipos-producto` | Listar y crear tipos de producto | 55/10/10 |
| `PUT/DELETE /casino/maestros/tipos-producto/:id` | Editar y eliminar un tipo | 55/10/10 |
| `GET/POST /casino/maestros/productos` | Listar y crear productos | 55/10/11 |
| `PUT/DELETE /casino/maestros/productos/:id` | Editar y eliminar un producto | 55/10/11 |
| `GET /casino/maestros/productos/:id/imagen` | Obtener la imagen del producto de la empresa autenticada | 55/10/11 |
| `GET /casino/maestros/opciones` | Casinos y tipos usados por Productos | 55/10/11 |
| `GET /casino/consultas/tipo-producto` | Matriz mensual por casino y tipo | 55/5/1 |
| `GET /casino/consultas/centro-costo` | Matriz mensual por división | 55/5/2 |
| `GET /casino/consultas/persona` | Matriz mensual por solicitante | 55/5/3 |
| `GET /casino/consultas/motivo` | Matriz mensual por casino y motivo | 55/5/4 |
| `GET /casino/consultas/descarga-general` | Detalle paginado y exportable de pedidos | 55/5/5 |
| `GET /casino/correos` | Estado paginado y exportable de la outbox | 55/1/92 |
| `GET /casino/correos/:id` | Detalle e historial de intentos | 55/1/92 |
| `POST /casino/correos/:id/reintentar` | Devolver un error/cancelado a la cola | 55/1/92 |
| `POST /casino/correos-procesar` | Procesar un lote bajo demanda | 55/1/92 |
| `GET/POST /casino/maestros/solicitantes` | Listar y crear solicitantes Casino | 55/10/12 |
| `PUT/DELETE /casino/maestros/solicitantes/:id` | Editar o eliminar solicitantes sin pedidos | 55/10/12 |
| `GET /casino/cargas/formato` | Descargar el XLSX vacío con instrucciones y encabezados vigentes | 55/10/13 |
| `POST /casino/cargas/validar` | Validar una plantilla XLSX sin escribir datos | 55/10/13 |
| `POST /casino/cargas/importar` | Aplicar la plantilla completa en una transacción | 55/10/13 |

Las altas y ediciones de productos aceptan JSON cuando no hay cambios de imagen y
`multipart/form-data` cuando el formulario incorpora un archivo. El campo `image`
admite JPEG, PNG o WebP de hasta 2 MB; en edición, `removeImage=true` elimina la imagen
existente. Omitir ambos conserva la imagen actual. El listado informa `hasImage` sin
incluir el binario.

Las cuatro matrices mensuales aceptan `from` y `to` en formato `YYYY-MM-DD`, con ambos
límites opcionales. Ya no reciben `year`: las columnas se generan como períodos mes/año
del rango solicitado, incluso cuando cruza de año. React abre con los últimos 30 días.

La respuesta de `GET /casino/bi/pedidos` incluye `conclusions`, con cuatro lecturas
ejecutivas, y `assistant`, con preguntas sugeridas y respuestas fundamentadas en los
agregados del mismo resultado. Este asistente es determinista y no llama a un modelo o
servicio externo.

El permiso 55/1/90 no reemplaza 55/1/1. Es una capacidad adicional que permite elegir
otro `PedRutSolicita` dentro de la empresa autenticada.

El permiso 55/1/91 reproduce `TPPRAcceso`: sin él, el contexto de creación excluye
tipos y productos restringidos (`TPPRAcceso=1`); con él, admite acceso 0 y 1. El mismo
control se repite dentro de la transacción al guardar, por lo que no puede eludirse
enviando manualmente un código de producto.
Una petición manipulada recibe 403 `RESTRICTED_PRODUCT_ACCESS_REQUIRED`. La respuesta
del contexto expone `canAccessRestrictedProducts` para que React informe si presenta
el catálogo liberado o el catálogo completo.

Los CRUD de maestros obtienen siempre `GECODEMP` de la sesión. La baja de un registro
referenciado responde 409 y no elimina en cascada pedidos, productos ni detalles.

El permiso 55/1/10 corresponde al control operacional del Casino. Además del permiso,
el backend exige una asociación activa en `SSP06MACasinoUsuario` y el rol `CASINO_ADM`
para limitar todas las lecturas y mutaciones a ese Casino. El navegador no envía
`empCod` ni `casinoId` en las operaciones de solicitudes.
En `GET /casino/solicitudes`, `status=active` reúne pedidos en estados 1 y 2 más los
que tengan `PEDAlerta=1`, incluso si están en otro estado. Cada fila incluye `alert`,
`alertStatus`, `alertComment` y `alertSeenAt`. Los filtros de estado “Entregado” y
“Todos” muestran las alertas vistas (`alertStatus=2`) con su glosa y fecha en el popup.
Los demás filtros de estado conservan su alcance previo.
El popup ofrece “Marcar como visto”. Al confirmarlo, el servicio actualiza la alerta
solo si sigue en estado 1; un pedido ajeno responde 404 y una alerta ya vista o inactiva,
409. Un pedido visto deja de entrar por alerta en “Acciones pendientes”, aunque puede
seguir visible allí si su estado es 1 o 2.

### Crear borrador

El cliente envía solamente:

```json
{
  "requesterRut": 12911839,
  "casinoId": 1,
  "destinationId": 3,
  "motiveId": 2,
  "deliveryDate": "2026-08-03",
  "deliveryTime": "14:30",
  "description": "Reunión operativa",
  "lines": [{ "productCode": 111, "quantity": 5 }]
}
```

`POST /casino/pedidos` y `PUT /casino/pedidos/:numero` siguen aceptando este JSON.
Para adjuntar un PDF se envía `multipart/form-data` con `payload` (el JSON anterior
serializado) y `pdf` (un archivo opcional `application/pdf`, máximo 3 MiB). El servidor
valida extensión, firma `%PDF-` y tamaño. En un borrador, omitir `pdf` conserva el
archivo anterior; enviar otro lo reemplaza. `GET /casino/pedidos/:numero/borrador`
retorna `hasPdf` y `pdfName`, sin incluir los bytes.

El detalle `GET /casino/solicitudes/:numero` también retorna `hasPdf` y `pdfName`.
Solo el endpoint `/pdf` devuelve los bytes, con `Content-Disposition: attachment`;
no hay previsualización. El endpoint responde 404 si el pedido no corresponde al
Casino de la sesión, sigue en borrador o no tiene archivo.

No agregar `empCod`, `login`, precios, división, subdivisión o centro de costo. El
backend los resuelve y valida.

El solicitante retornado por `GET /casino/pedidos/contexto` incluye
`locationComplete` y `missingLocationFields`. Si se intenta crear con una ficha
incompleta, `POST /casino/pedidos` responde `409 REQUESTER_LOCATION_REQUIRED`, enumera
los campos faltantes en `details.missingFields` y no reserva correlativo ni escribe el
pedido.

### Historial

Filtros admitidos: `from`, `to`, `status`, `casinoId`, `destinationId`, `motiveId`,
`categoryId`, `productId`, `search`, `page` y `pageSize`. Los tamaños admitidos son 10,
25 y 50. Con `export=1`, la misma ruta devuelve todos los pedidos del filtro y alcance
autorizado, sin aplicar la paginación al listado. La pantalla usa esta respuesta para
descargar Excel con una fila por pedido. La respuesta incluye KPI, contadores por tipo y
producto, tendencia, conclusión, catálogos, pedidos y paginación.
Los estados son 0 borrador, 1 enviado, 2 en preparación, 3 entregado, 4 recibido y
5 anulado. El estado 4 sigue contando como entrega para KPI y consultas. Una segunda
confirmación de recepción responde 409; un pedido fuera del alcance responde 404.

React acepta `/casino/pedidos/historial?pedido=<numero>` para abrir inmediatamente el
detalle de un pedido recién enviado. Este parámetro no modifica el contrato backend ni
permite cambiar la empresa de sesión.

El listado entrega `alert` y `alertComment` por pedido. `PEDAlerta` nulo se interpreta
como 0. Al registrar la alerta, el servicio guarda `PEDAlerta=1` y la glosa en
`PEDComenAlert`. Un segundo intento responde 409; un pedido fuera del alcance responde
404. La glosa de una alerta activa se muestra en modo de solo lectura.
El campo `alertStatus` distingue 0 (sin alerta), 1 (activa) y 2 (vista). El historial
incluye `alertSeenAt` desde `PEDLogAlerta`. Una alerta vista conserva la glosa en un
popup de solo lectura, muestra la fecha y hora de lectura y no vuelve a ofrecer el
formulario de activación.

## Personas

| Método y ruta | Propósito | Permiso |
| --- | --- | --- |
| `GET /personas` | Búsqueda paginada | Algún acceso al sistema 10 o 55 |
| `GET /personas/:rut` | Ficha completa | Algún acceso al sistema 10 o 55 |
| `GET /personas/:rut/foto` | Fotografía | Algún acceso al sistema 10 o 55 |

Las consultas siempre filtran `FPPersonas.GECODEMP` por la sesión.
El listado incluye los identificadores y descripciones de división, subdivisión y centro
de costo para que los selectores puedan distinguir una ficha completa de una referencia
organizacional faltante.

## Seguridad

| Método y ruta | Propósito | Protección |
| --- | --- | --- |
| `POST /seguridad/login` | Autenticación por correo y clave | Pública |
| `GET /seguridad/session` | Sesión, permisos y menú | Sesión |
| `GET /seguridad/menu` | Menú autorizado actualizado | Sesión |
| `POST /seguridad/logout` | Cerrar sesión | Cookie actual |
| `PUT /seguridad/password` | Cambiar clave | Sesión |
| `POST /seguridad/verificar-acceso` | Equivalente de consulta VA2 | Sesión |
| `GET /seguridad/resumen` | Indicadores de Seguridad | Administrador de Seguridad |
| `/seguridad/catalogos/empresas*` | CRUD de `G_Emp` | Programa 1/1/1 |
| `/seguridad/catalogos/*` | CRUD, roles y asignaciones | Administrador de Seguridad |
| `GET /seguridad/catalogos/empresas-disponibles` | Empresas para el filtro de usuarios | Administrador de Seguridad |
| `/seguridad/catalogos/usuariosPorEmpresa*` | CRUD de usuarios en `targetEmpCod` | Administrador de Seguridad |
| `/seguridad/catalogos/rolesUsuariosPorEmpresa*` | Roles del usuario en `targetEmpCod` | Administrador de Seguridad |
| `GET /seguridad/catalogos/usuarios-por-empresa/:login/roles` | Roles disponibles y asignados del usuario | Administrador de Seguridad |
| `POST /seguridad/catalogos/roles/:role/reaplicar-por-empresa` | Sincroniza el rol de un usuario en `targetEmpCod` | Administrador de Seguridad |

`requireSecurityAdmin` acepta el rol configurado `ADMINFULL`, logins explícitos o el
nivel de compatibilidad configurado. El frontend consume `session.security.canManage`,
pero el backend vuelve a validar cada operación.

La excepción CRUD `/seguridad/catalogos/empresas` se autoriza únicamente con el programa
1/1/1. Como regla general del módulo Casino, disponer del programa es suficiente para
el CRUD solicitado; no se exigen permisos adicionales sobre las tablas referenciadas.

## Rutas React y menú

| Ruta React | Origen de menú | Resultado |
| --- | --- | --- |
| `/dashboard/default` | `Navigation`, programa 2/1/1 | Dashboard administrativo |
| `/dashboard/mis-pedidos` | `Navigation`, programa 2/1/2 | Dashboard personal |
| `/dashboard/casino` | `Navigation`, programa 2/1/3 | Dashboard del Casino |
| `/casino/pedidos/nuevo` | 55/1/1, `ssp.maeSSP06OPPedidosPlanta.aspx` | Nueva solicitud |
| `/casino/pedidos/historial` | 55/5/6, `react.casinoHistory` | Dashboard histórico |
| `/casino/solicitudes` | 55/1/10, `react.casinoRequests` | Control operacional del Casino |
| `/casino/maestros/casinos` | 55/10/1, `react.casinoMaster.casinos` | CRUD de casinos |
| `/casino/maestros/destinos` | 55/10/2, `react.casinoMaster.destinos` | CRUD de destinos |
| `/casino/maestros/motivos` | 55/10/3, `react.casinoMaster.motivos` | CRUD de motivos |
| `/casino/maestros/tipos-producto` | 55/10/10, `react.casinoMaster.tiposProducto` | CRUD de tipos de producto |
| `/casino/maestros/productos` | 55/10/11, `react.casinoMaster.productos` | CRUD de productos |
| `/casino/consultas/tipo-producto` | 55/5/1, `react.casinoReport.tipoProducto` | Pedidos por tipo |
| `/casino/consultas/centro-costo` | 55/5/2, `react.casinoReport.centroCosto` | Consumos por división |
| `/casino/consultas/persona` | 55/5/3, `react.casinoReport.persona` | Consumos por persona |
| `/casino/consultas/motivo` | 55/5/4, `react.casinoReport.motivo` | Pedidos por motivo |
| `/casino/consultas/descarga-general` | 55/5/5, `react.casinoReport.descargaGeneral` | Descarga general |
| `/casino/correos` | 55/1/92, `react.casinoMail.status` | Estado y reintentos de correos |
| `/casino/maestros/solicitantes` | 55/10/12, `react.casinoMaster.solicitantes` | CRUD de solicitantes |
| `/casino/cargas` | 55/10/13, `react.casinoLoad.center` | Validación e importación XLSX |
| `/personas` | Llamados GX de Personas | Listado de personas |
| `/personas/:rut` | Navegación interna | Ficha de persona |
| `/seguridad/empresas` | Programa 1/1/1 (`/seguridad/empresas`) | CRUD de Empresas |
| `/seguridad/*` | Llamados GX de Seguridad | Administración protegida |

`frontAS/src/menu-items/authorizedMenu.jsx` resuelve `ProgNomGX` a rutas React y
`shortcuts.jsx` presenta los programas del sistema 2 en el grupo `Navigation`.
Registrar un programa en SQL sin una ruta React utilizable no lo hace visible;
agregar solo la ruta tampoco concede permisos.
