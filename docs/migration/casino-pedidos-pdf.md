# PDF opcional en solicitudes Casino

La pantalla de creación permite adjuntar un PDF de hasta 3 MiB. El archivo se guarda
en `dbo.SSP06OPPedidosPlanta.PEDArchivoPDF` (`varbinary(max)`) y su nombre en
`PEDArchivoNombre` (`nvarchar(255)`). El script idempotente
`database/20261202_casino_pedidos_pdf.sql` agrega ambas columnas y un límite de tamaño
en la base. Los pedidos existentes quedan sin PDF.

La creación conserva la transacción de cabecera y líneas. JSON sigue aceptado;
cuando hay archivo, el cliente envía `multipart/form-data` con `payload` (JSON) y
`pdf`. El servidor limita la recepción a un archivo de 3 MiB y valida extensión,
MIME y firma `%PDF-`. Un borrador puede reemplazar su PDF; editarlo sin enviar
otro conserva el existente. No se permite editar un pedido ya enviado.

`GET /casino/solicitudes/:numero` informa `hasPdf` y `pdfName` sin leer los bytes.
`GET /casino/solicitudes/:numero/pdf` exige 55/1/10, empresa y Casino de sesión,
pedido enviado y archivo existente. Responde con `Content-Disposition: attachment`
y `Cache-Control: private, no-store`. El perfil Casino ofrece solo descargar desde
el detalle de la solicitud; no previsualiza.
