const PDFDocument = require('pdfkit');

const formatDate = (value, timeZone = 'UTC') => value
  ? new Intl.DateTimeFormat('es-CL', { dateStyle: 'short', timeStyle: 'short', timeZone }).format(new Date(value))
  : 'Sin fecha';
const formatNumber = (value) => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 }).format(Number(value) || 0);
const formatMoney = (value) => `$${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`;

const buildKitchenVoucherPdf = ({ casino, orders }) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4', margin: 36, info: { Title: 'Solicitudes Casino - listado para cocina' } });
  const chunks = [];
  doc.on('data', (chunk) => chunks.push(chunk));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);

  const left = doc.page.margins.left;
  const pageWidth = doc.page.width - left - doc.page.margins.right;
  const gap = 8;
  const width = (pageWidth - gap) / 2;
  const bottom = () => doc.page.height - doc.page.margins.bottom;
  let y = left;
  const pageHeader = () => {
    y = left;
    doc.fillColor('#00549F').font('Helvetica-Bold').fontSize(15).text('SOLICITUDES PARA COCINA', left, y);
    y += 24;
    doc.fillColor('#444444').font('Helvetica').fontSize(9)
      .text(`${casino.name}  |  ${orders.length} pedidos  |  Generado: ${formatDate(new Date(), 'America/Santiago')}`, left, y);
    y += 25;
  };
  const newPage = () => { doc.addPage(); pageHeader(); };
  const measure = (content, font, size, textWidth, lineGap = 0) => {
    doc.font(font).fontSize(size);
    return doc.heightOfString(content, { width: textWidth, lineGap });
  };
  const prepare = (order) => {
    const requester = order.requesterName || order.requestedBy || 'Sin nombre';
    const meta = `Solicitante: ${requester} (RUT ${formatNumber(order.requesterRut)})\nDestino: ${order.destination}   |   Motivo: ${order.motive}`;
    const note = order.description ? `Indicaciones: ${order.description}` : '';
    const metaHeight = measure(meta, 'Helvetica', 8, width - 14, 1);
    const noteHeight = note ? measure(note, 'Helvetica', 7.5, width - 14, 1) + 4 : 0;
    const lines = (order.lines || []).map((line) => {
      const location = [line.location?.division, line.location?.subdivision, line.location?.costCenter].filter(Boolean).join(' / ');
      const text = `${line.productName || 'Producto sin nombre'}${location ? `\n${location}` : ''}`;
      return { ...line, text, height: Math.max(19, measure(text, 'Helvetica', 7.5, width - 65, 1) + 7) };
    });
    const firstHeight = 59 + metaHeight + 5 + noteHeight + 7 + 14;
    const totalHeight = firstHeight + lines.reduce((sum, line) => sum + line.height, 0) + 27;
    return { order, meta, note, metaHeight, noteHeight, lines, firstHeight, totalHeight, index: 0, started: false, finished: false };
  };
  const drawHeader = (item, x, top) => {
    const { order } = item;
    doc.roundedRect(x, top, width, 52, 5).fill('#EDF3F9');
    doc.fillColor('#123C63').font('Helvetica-Bold').fontSize(11)
      .text(`PEDIDO #${order.number}${item.started ? ' (continuación)' : ''}`, x + 9, top + 7, { width: width - 18 });
    doc.font('Helvetica').fontSize(8).fillColor('#333333')
      .text(`Entrega: ${formatDate(order.deliveryTime)}   |   Estado: ${order.statusLabel}`, x + 9, top + 25, {
        width: width - 18
      });
    return top + 59;
  };
  const drawDetailHeading = (x, top) => {
    doc.moveTo(x + 7, top).lineTo(x + width - 7, top).strokeColor('#C7D3DF').lineWidth(0.5).stroke();
    top += 7;
    doc.fillColor('#555555').font('Helvetica-Bold').fontSize(7.5).text('CANT.', x + 7, top);
    doc.text('DETALLE DEL PEDIDO', x + 55, top);
    return top + 14;
  };
  const drawSegment = (item, x, top) => {
    let cursor = drawHeader(item, x, top);
    if (!item.started) {
      doc.fillColor('#222222').font('Helvetica').fontSize(8)
        .text(item.meta, x + 7, cursor, { width: width - 14, lineGap: 1 });
      cursor += item.metaHeight + 5;
      if (item.note) {
        doc.fillColor('#555555').font('Helvetica').fontSize(7.5)
          .text(item.note, x + 7, cursor, { width: width - 14, lineGap: 1 });
        cursor += item.noteHeight;
      }
    }
    cursor = drawDetailHeading(x, cursor);
    while (item.index < item.lines.length && cursor + item.lines[item.index].height + 27 <= bottom()) {
      const line = item.lines[item.index];
      doc.fillColor('#222222').font('Helvetica-Bold').fontSize(8.5)
        .text(formatNumber(line.quantity), x + 7, cursor, { width: 42 });
      doc.font('Helvetica').fontSize(7.5).text(line.text, x + 55, cursor, { width: width - 65, lineGap: 1 });
      cursor += line.height;
      item.index += 1;
    }
    item.started = true;
    item.finished = item.index === item.lines.length;
    if (item.finished) {
      doc.moveTo(x + 7, cursor).lineTo(x + width - 7, cursor).strokeColor('#C7D3DF').stroke();
      cursor += 6;
      doc.fillColor('#333333').font('Helvetica-Bold').fontSize(7.5)
        .text(`${formatNumber(item.order.quantity)} unidades  |  ${item.order.products} productos  |  Total ${formatMoney(item.order.amount)}`, x + 7, cursor, {
          width: width - 14
        });
      cursor += 27;
    } else {
      doc.fillColor('#666666').font('Helvetica-Oblique').fontSize(7)
        .text('Continúa en la página siguiente', x + 7, cursor);
      cursor += 13;
    }
    return cursor;
  };

  pageHeader();
  if (!orders.length) {
    doc.fillColor('#333333').font('Helvetica').fontSize(10).text('No hay solicitudes para los filtros seleccionados.', left, y);
  }
  for (let index = 0; index < orders.length; index += 2) {
    const pair = [prepare(orders[index]), orders[index + 1] ? prepare(orders[index + 1]) : null];
    const tallest = Math.max(...pair.filter(Boolean).map((item) => item.totalHeight));
    if (y + tallest > bottom() && y > left + 49) newPage();
    do {
      const tops = pair.map((item, column) => item && !item.finished
        ? drawSegment(item, left + column * (width + gap), y)
        : y);
      y = Math.max(...tops) + 10;
      if (pair.some((item) => item && !item.finished)) newPage();
    } while (pair.some((item) => item && !item.finished));
  }
  doc.end();
});

module.exports = { buildKitchenVoucherPdf };
