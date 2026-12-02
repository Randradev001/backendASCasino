# Panel BI de pedidos Casino

## Objetivo

Consolidar la lectura ejecutiva de pedidos para las empresas autorizadas del usuario. El panel es de solo lectura. La empresa de sesión identifica al usuario; las demás empresas se resuelven desde Seguridad.

## Origen GeneXus revisado

El XPZ `ProyectoADP-casino.xpz` contiene las consultas `SSP06ConsultaAnualTipoProducto`, `SSP06ConsultaAnualUbicacion` y `SSP06ConsultaAnualUsuario`. El catalogo `PROGRAM` del sistema 55, modulo 5, tambien identifica:

- 55/5/1: Pedidos por Tipo Producto.
- 55/5/2: Consumos por Centro Costo.
- 55/5/3: Consumos por Persona.
- 55/5/4: Pedidos por Motivo.
- 55/5/5: Descarga Datos Pedidos, migrada a `/casino/consultas/descarga-general`.

El endpoint `GET /casino/bi/pedidos` exige 2/1/1. El dashboard histórico se publica en
`GET /casino/bi/historial` y su detalle en `GET /casino/bi/pedidos/:numero`.
Ambos aceptan 55/1/90, 55/5/6, 55/1/1, 2/1/2 o 2/2/3. Solo 55/1/90 permite consultar
todos los pedidos de la empresa conectada; las demás sesiones se filtran por el RUT
del usuario en `USUARIOS` y `SSP06OPPedidosPlanta.PedRutSolicita`. Este alcance se
aplica a los agregados, catálogos de filtros, lista y detalle. Un pedido ajeno devuelve
404 y un usuario sin RUT asociado no puede consultar el historial personal.

## Tablas y reglas

- Cabecera: `SSP06OPPedidosPlanta`.
- Nivel dos: `SSP06OPPedidosPlantaDet`; no se trata como maestro independiente.
- Descripciones: `SSP06MAProducto`, `SSP06MAMotivoPedidos`, `SSP06MACasinosPlanta`, `SSP06MADestinosPlanta`.
- Division: `FPDivision` describe la ubicacion de cada linea; para San Vicente la
  faenadora se determina por la empresa 6100.
- Importe: `PED1Cantidad * PED1Precio`.
- Estados conservados: 0 pendiente, 1 enviado al casino, 2 en preparacion, 3 entregado y 5 anulado.

## Alcance multiempresa y nombres de las faenadoras

La clasificación anterior usaba divisiones (`D053`–`D055` para Rosario). La vista
actual agrupa por `GECODEMP`, por lo que las divisiones internas no determinan la
faenadora ni dejan pedidos fuera. En 6100, por ejemplo, `FPDivision` contiene
`D000000001` ("Aseg. Calidad") y esos pedidos pertenecen a San Vicente. El nombre
visible se obtiene de la razón social o de una etiqueta conocida para esa empresa.

El panel muestra una tarjeta por cada empresa autorizada, aunque no tenga pedidos. La
lista `metadata.availableCompanies` exige la misma identidad (`UsuLogin`, correo y RUT),
acceso activo y permiso 2/1/1 en cada empresa. El filtro `company` elige un código de
esa lista o `all`; el backend rechaza otro código con 403. No cambia la empresa de
sesión. Las etiquetas conocidas conservan Rosario, San Vicente y Lo Miranda; otras
empresas usan su razón social. Las divisiones internas no excluyen pedidos del panel.

## Salida ejecutiva

El servicio entrega KPI de pedidos, entrega, pendientes, anulaciones, unidades, importe,
ticket promedio y cumplimiento; comparativo por empresa; tendencia mensual; estados;
productos; motivos y pedidos recientes. Además genera cuatro conclusiones rápidas sobre
cumplimiento, concentración por empresa, producto líder y tendencia. Todos los cálculos
usan exclusivamente las empresas incluidas en el filtro autorizado.

## Asistente de negocio sin costo de modelo

La primera versión del cuadro, presentado como `Asistente analítico de negocio`, no usa
ChatGPT ni un LLM. El backend produce respuestas
fundamentadas en los mismos agregados autorizados del panel y React clasifica preguntas
sobre cumplimiento, faenadoras, productos y tendencia. La alternativa evita costo por
tokens, exposición de información y alucinaciones, y mantiene abierta una integración
posterior con un modelo pequeño si el negocio necesita preguntas realmente abiertas.

Si el backend activo no contiene el objeto `assistant`, React deshabilita la entrada y
muestra que se debe actualizar o reiniciar el servicio; no deja un cuadro vacío ni un
botón que falle silenciosamente.

La administración de Seguridad sigue disponible bajo `/seguridad/*` para usuarios
autorizados, pero su resumen se retiró del panel ejecutivo para separar gestión técnica
de la lectura de negocio.

## Estado

- Backend BI: implementado y protegido.
- Alcance multiempresa: verificado localmente para un usuario con 2/1/1 en 6100,
  6101 y 6102; solo 6100 tiene pedidos en la fotografía de 2026-12-01.
- San Vicente: dos pedidos, 23 unidades y $35.368 en 6100 al 2026-12-01.
- Frontend ejecutivo: implementado en `/dashboard/default`.
- Frontend histórico: implementado en `/casino/pedidos/historial` con filtros,
  paginación y detalle. La vista conserva gráfica y conclusión, pero omite KPI superiores
  y contadores visuales por tipo/producto para mantener una composición más limpia.
