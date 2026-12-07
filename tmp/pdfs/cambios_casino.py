from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from pathlib import Path

root = Path('/Users/randradev/Proyect2026/AS/backendASCasino')
out = root / 'output/pdf/cambios-casino-2026-12-07.pdf'
out.parent.mkdir(parents=True, exist_ok=True)
c = canvas.Canvas(str(out), pagesize=(842,595))
c.setTitle('ADP Casino - Cambios funcionales')
style = ParagraphStyle('body', fontName='Helvetica', fontSize=12, leading=18, textColor=HexColor('#243e53'))
base = '/var/folders/jz/1xbhgyfj1n7_y1rpgnlk1zl40000gn/T/'
pages = [
('1. Programar el mismo pedido para más días', 'codex-clipboard-40f65e25-75a2-4b6f-850a-d9e4fd469c70.png',
 'En el formulario del pedido, el icono de calendario ubicado junto a la hora abre la programación de entregas. Se mantienen el solicitante, casino, destino, motivo, indicaciones, productos, cantidades y horario. El PDF adjunto también se copia.'),
('2. Elegir las fechas adicionales', 'codex-clipboard-171e3cf6-90db-436c-a489-afc68ff24b48.png',
 'Haz clic en cada día para seleccionarlo o quitarlo. Puedes navegar entre meses y eliminar fechas desde las etiquetas. No hay límite funcional de días adicionales. Pulsa <b>Aplicar fechas</b> y luego guarda o envía el pedido: cada fecha genera un pedido independiente con número propio.<br/><br/><b>Edición:</b> al guardar un borrador con otros borradores de la misma programación, el sistema pregunta si deseas modificar solo ese pedido o replicar los cambios. Cada copia conserva su fecha; los pedidos enviados o posteriores quedan excluidos de la réplica.'),
('3. Anular un pedido desde el historial', 'codex-clipboard-e8a3f5e5-06ca-4037-bcd4-9f765e892812.png',
 'El listado histórico incorpora <b>Anular pedido</b> con confirmación. Está disponible para pedidos en borrador (pueden mostrarse como Pendiente), enviados al casino y en preparación. No permite anular pedidos entregados, recibidos ni ya anulados. La anulación afecta únicamente al pedido elegido; permanece visible con estado <b>Anulado</b>.'),
('4. Filtrar solicitudes por fecha de entrega', 'codex-clipboard-49c928f1-0304-48d6-b833-9985e6deb8dd.png',
 'En <b>Ver solicitudes</b>, los filtros quedan en una fila en escritorio. <b>Entrega desde</b> inicia en ayer y <b>Entrega hasta</b> en mañana; ambos días se incluyen. Al cambiar las fechas, se actualizan el listado y sus totales.<br/><br/><b>Fechas vacías:</b> Desde vacío elimina el límite inicial; Hasta vacío elimina el límite final; ambas vacías muestran todas las fechas. Se mantienen el estado, la búsqueda y el Casino autorizado.')]
for i,(title,img,body) in enumerate(pages,1):
 c.setFillColor(HexColor('#00549F')); c.rect(0,520,842,75,fill=1,stroke=0)
 c.setFillColor(HexColor('#ffffff')); c.setFont('Helvetica-Bold',21); c.drawString(32,550,title)
 c.setFont('Helvetica',10); c.drawString(32,532,'ADP Casino | Guía breve de cambios | 07 de diciembre de 2026')
 p=Paragraph(body,style)
 if i==2:
  p.wrapOn(c,370,440); p.drawOn(c,32,490-p.wrap(370,440)[1]); box=(430,55,380,445)
 else:
  h=p.wrap(778,180)[1]; p.drawOn(c,32,495-h); box=(32,55,778,405-h)
 ir=ImageReader(base+img); iw,ih=ir.getSize(); x,y,w,h=box; scale=min(w/iw,h/ih)
 c.drawImage(ir,x+(w-iw*scale)/2,y+(h-ih*scale)/2,width=iw*scale,height=ih*scale)
 c.setFillColor(HexColor('#647888')); c.setFont('Helvetica',9); c.drawString(32,23,'Capturas de referencia proporcionadas por el usuario.'); c.drawRightString(810,23,f'{i} / 4')
 c.showPage()
c.save()
print(out)
