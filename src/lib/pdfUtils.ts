import { PDFDocument, rgb, StandardFonts, PDFPage } from 'pdf-lib';
import { AlbaranRiuData, PDFTemplate, FilledValues, TemplateField } from '../types';

/**
 * Generates a mock/base PDF of the PEDIDO/ALBARAN RIU template from scratch using vector operations.
 * This guarantees that even if they do not upload a blank PDF, they can download a high-fidelity,
 * fully filled PDF that looks identical to the screenshot!
 */
export async function generateRiuPdfFromScratch(data: AlbaranRiuData): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Standard A4 Page Dimensions (595.27 x 841.89 points)
  const width = 595.27;
  const height = 841.89;
  const page = pdfDoc.addPage([width, height]);
  
  // Embed Fonts
  const fontNormal = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  // Helper colors
  const black = rgb(0.1, 0.1, 0.1);
  const grayLight = rgb(0.96, 0.96, 0.96);
  const grayMedium = rgb(0.5, 0.5, 0.5);
  const grayVeryLight = rgb(0.98, 0.98, 0.98);
  const red = rgb(0.85, 0.1, 0.1);

  // Helper function for right-aligned text rendering
  function drawRightText(
    text: string,
    xRight: number,
    y: number,
    size: number,
    font: any,
    color = black
  ) {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: xRight - textWidth,
      y: y,
      size: size,
      font: font,
      color: color,
    });
  }

  // --- TOP TITLE ---
  page.drawText('PEDIDO / ALBARAN RIU', {
    x: width / 2 - 85,
    y: height - 42,
    size: 13,
    font: fontBold,
    color: black,
  });

  // Dashed lines above and below title to replicate original AS/400 report format
  page.drawLine({
    start: { x: 30, y: height - 48 },
    end: { x: width - 30, y: height - 48 },
    thickness: 0.8,
    dashArray: [3, 2],
    color: black,
  });

  // --- HEADER SECTION ---
  const leftX = 35;
  let metadataY = height - 68;

  // Render Addresses on Left
  page.drawText('PEDIDO A:', { x: leftX, y: metadataY, size: 8, font: fontBold, color: black });
  page.drawText(data.pedidoA.nombre, { x: leftX + 55, y: metadataY, size: 8.5, font: fontBold, color: black });
  
  page.drawText(`Dir.: ${data.pedidoA.direccion}`, { x: leftX + 55, y: metadataY - 12, size: 8, font: fontNormal, color: black });
  page.drawText(`Tlf.: ${data.pedidoA.tlf}`, { x: leftX + 55, y: metadataY - 24, size: 8, font: fontNormal, color: black });
  if (data.pedidoA.fax) {
    page.drawText(`Fax: ${data.pedidoA.fax}`, { x: leftX + 55, y: metadataY - 36, size: 8, font: fontNormal, color: black });
  }

  // DE: Supplier Info
  page.drawText('DE:', { x: leftX, y: metadataY - 54, size: 8.5, font: fontBold, color: black });
  page.drawText(data.de.empresa, { x: leftX + 22, y: metadataY - 54, size: 8.5, font: fontBold, color: black });
  page.drawText(data.de.departamento, { x: leftX + 22, y: metadataY - 66, size: 8, font: fontNormal, color: black });
  page.drawText(`Tlf.: ${data.de.tlf}`, { x: leftX + 22, y: metadataY - 78, size: 8, font: fontNormal, color: black });

  // Render Metadata on Right (No Box Grid, completely standard and clean)
  const metaX = 410;
  const valueX = 560;

  page.drawText('Página:', { x: metaX, y: metadataY, size: 8, font: fontBold });
  drawRightText(data.pagina, valueX, metadataY, 8, fontMono);

  page.drawText('Nº Pedido:', { x: metaX, y: metadataY - 12, size: 8, font: fontBold });
  drawRightText(data.noPedido, valueX, metadataY - 12, 8, fontMono, red);

  page.drawText('Fecha Pedido:', { x: metaX, y: metadataY - 24, size: 8, font: fontBold });
  drawRightText(data.fechaPedido, valueX, metadataY - 24, 8, fontMono);

  page.drawText('Fecha Prevista:', { x: metaX, y: metadataY - 36, size: 8, font: fontBold });
  drawRightText(data.fechaPrevista, valueX, metadataY - 36, 8, fontMono);

  page.drawText('Fecha entrega:', { x: metaX, y: metadataY - 56, size: 8.5, font: fontBold, color: red });
  drawRightText(data.fechaEntrega || '   /   /   ', valueX, metadataY - 56, 10, fontBold, red);

  // --- MAIN ARTICLES TABLE ---
  let currentY = height - 175;
  const tableStartY = currentY + 14;

  // Top header line
  page.drawLine({ start: { x: 30, y: tableStartY }, end: { x: width - 30, y: tableStartY }, thickness: 1, color: black });

  // Columns Header Text
  const headerY = currentY - 6;
  page.drawText('CODIGO', { x: 35, y: headerY + 8, size: 7, font: fontBold });
  page.drawText('LINEA', { x: 38, y: headerY, size: 7, font: fontBold });
  page.drawText('ARTICULO', { x: 32, y: headerY - 8, size: 7, font: fontBold });

  page.drawText('CODIGO', { x: 80, y: headerY + 8, size: 7, font: fontBold });
  page.drawText('ARTICULO', { x: 77, y: headerY, size: 7, font: fontBold });
  page.drawText('PROVEEDOR', { x: 73, y: headerY - 8, size: 7, font: fontBold });

  page.drawText('DESCRIPCION', { x: 140, y: headerY, size: 7, font: fontBold });
  page.drawText('MARCA', { x: 310, y: headerY, size: 7, font: fontBold });
  page.drawText('UDM', { x: 375, y: headerY, size: 7, font: fontBold });

  drawRightText('PEDIDO', 455, headerY, 7, fontBold);
  drawRightText('SERVIDO', 502, headerY, 7, fontBold);
  drawRightText('PRECIO EUR', 548, headerY, 7, fontBold);

  drawRightText('TOTAL', 560, headerY + 4, 7, fontBold);
  drawRightText('SERVIDO', 560, headerY - 4, 7, fontBold);

  // Bottom header line (ends headers)
  page.drawLine({ start: { x: 30, y: currentY - 18 }, end: { x: width - 30, y: currentY - 18 }, thickness: 1, color: black });

  currentY -= 18;

  // Draw Items (Table Rows) with solid thin lines & Courier Font values
  let totalSuma = 0;
  data.articulos.forEach((art) => {
    currentY -= 18;

    const isFilled = art.servido !== '';
    const valServido = isFilled ? parseFloat(art.servido) : 0;
    const itemTotal = isFilled ? valServido * art.precioEur : 0;
    if (isFilled) {
      totalSuma += itemTotal;
    }

    // Centered or left aligned data cells
    page.drawText(art.codigoLinea, { x: 45, y: currentY, size: 8, font: fontMono });
    page.drawText(art.codigoArticulo, { x: 76, y: currentY, size: 8, font: fontMono });
    page.drawText(art.descripcion, { x: 135, y: currentY, size: 8, font: fontNormal });
    page.drawText(art.marca || '-', { x: 312, y: currentY, size: 8, font: fontNormal });
    page.drawText(art.udm, { x: 375, y: currentY, size: 8, font: fontNormal });

    // Right-aligned column quantities
    drawRightText(String(art.pedido), 455, currentY, 8.5, fontMono);

    if (isFilled) {
      drawRightText(art.servido, 502, currentY, 9, fontBold, red);
      drawRightText(itemTotal.toFixed(2), 560, currentY, 9, fontBold, red);
    }
    
    drawRightText(art.precioEur.toFixed(2), 548, currentY, 8.5, fontNormal);

    // Row divider line
    page.drawLine({
      start: { x: 30, y: currentY - 4 },
      end: { x: width - 30, y: currentY - 4 },
      thickness: 0.5,
      color: black,
    });
  });

  // Vertical column dividers for the grid
  const colsX = [30, 70, 130, 305, 365, 415, 460, 510, 555, width - 30];
  const tableEndY = currentY - 4;
  
  colsX.forEach((xCoord) => {
    page.drawLine({
      start: { x: xCoord, y: tableStartY },
      end: { x: xCoord, y: tableEndY },
      thickness: 0.5,
      color: black,
    });
  });

  // Draw Grand Total Box underneath, aligned to right columns
  currentY -= 18;
  page.drawRectangle({
    x: 415,
    y: currentY - 4,
    width: (width - 30) - 415,
    height: 16,
    borderColor: black,
    borderWidth: 1,
  });
  
  page.drawText(`IMPORTE TOTAL:`, { x: 420, y: currentY, size: 7.5, font: fontBold });
  drawRightText(`${totalSuma.toFixed(2)} EUR`, width - 35, currentY, 8.5, fontBold, red);

  // --- ENVASES SECTION ---
  currentY -= 20;
  page.drawText('ENVASES', { x: width / 2 - 25, y: currentY, size: 9.5, font: fontBold, color: black });

  currentY -= 14;
  const envTableStartY = currentY + 12;

  // Top line of Envases headers
  page.drawLine({ start: { x: 30, y: envTableStartY }, end: { x: width - 30, y: envTableStartY }, thickness: 1, color: black });

  // Headers for Envases
  const envHeaderY = currentY - 6;
  page.drawText('CODIGO', { x: 35, y: envHeaderY + 8, size: 7, font: fontBold });
  page.drawText('LINEA', { x: 35, y: envHeaderY, size: 7, font: fontBold });
  page.drawText('ARTICULO', { x: 32, y: envHeaderY - 8, size: 7, font: fontBold });

  page.drawText('CODIGO', { x: 80, y: envHeaderY + 8, size: 7, font: fontBold });
  page.drawText('ARTICULO', { x: 77, y: envHeaderY, size: 7, font: fontBold });
  page.drawText('PROVEEDOR', { x: 73, y: envHeaderY - 8, size: 7, font: fontBold });

  page.drawText('DESCRIPCION', { x: 140, y: envHeaderY, size: 7, font: fontBold });
  page.drawText('MARCA', { x: 310, y: envHeaderY, size: 7, font: fontBold });
  page.drawText('UDM', { x: 375, y: envHeaderY, size: 7, font: fontBold });

  drawRightText('SERVIDO', 455, envHeaderY, 7, fontBold);
  drawRightText('DEVUELTO', 502, envHeaderY, 7, fontBold);
  drawRightText('PRECIO EUR', 548, envHeaderY, 7, fontBold);
  drawRightText('DIFERENCIA', 560, envHeaderY, 7, fontBold);

  // Bottom line of Envases headers
  page.drawLine({ start: { x: 30, y: currentY - 14 }, end: { x: width - 30, y: currentY - 14 }, thickness: 1, color: black });

  currentY -= 14;

  data.envases.forEach((env) => {
    currentY -= 16;

    page.drawText(env.codigoLinea, { x: 45, y: currentY, size: 8, font: fontMono });
    page.drawText(env.codigoArticulo, { x: 76, y: currentY, size: 8, font: fontMono });
    page.drawText(env.descripcion, { x: 135, y: currentY, size: 8, font: fontNormal, color: black });
    page.drawText(env.marca || '-', { x: 312, y: currentY, size: 8, font: fontNormal });
    page.drawText(env.udm, { x: 375, y: currentY, size: 8, font: fontNormal });
    
    if (env.servido) {
      drawRightText(env.servido, 455, currentY, 8, fontMono, red);
    }
    if (env.devuelto) {
      drawRightText(env.devuelto, 502, currentY, 8, fontMono, red);
    }

    const s = env.servido ? parseFloat(env.servido) : 0;
    const d = env.devuelto ? parseFloat(env.devuelto) : 0;
    const diff = s - d;
    if (env.servido || env.devuelto) {
      drawRightText(String(diff), 560, currentY, 8, fontBold, red);
    }

    drawRightText(env.precioEur.toFixed(2), 548, currentY, 8, fontNormal);

    // Row divider
    page.drawLine({
      start: { x: 30, y: currentY - 4 },
      end: { x: width - 30, y: currentY - 4 },
      thickness: 0.5,
      color: black,
    });
  });

  // Vertical column lines for Envases
  const envTableEndY = currentY - 4;
  colsX.forEach((xCoord) => {
    page.drawLine({
      start: { x: xCoord, y: envTableStartY },
      end: { x: xCoord, y: envTableEndY },
      thickness: 0.5,
      color: black,
    });
  });

  // --- COMENTARIOS BOX ---
  currentY -= 20;
  page.drawRectangle({
    x: 30,
    y: currentY - 14,
    width: width - 60,
    height: 24,
    borderColor: black,
    borderWidth: 1,
  });
  page.drawText('COMENTARIO:', { x: 35, y: currentY - 2, size: 8, font: fontBold });
  page.drawText(data.comentario || 'URGENTE, GRACIAS', {
    x: 105,
    y: currentY - 2,
    size: 8,
    font: fontBold,
    color: red,
  });

  // --- CONTROL DE ENTREGA ---
  currentY -= 90;
  page.drawRectangle({
    x: 30,
    y: currentY,
    width: width - 60,
    height: 80,
    borderColor: black,
    borderWidth: 1,
  });

  page.drawText('CONTROL DE ENTREGA:', { x: 35, y: currentY + 68, size: 8, font: fontBold });
  
  // Left Column fields
  page.drawText('HORA:', { x: 35, y: currentY + 52, size: 8, font: fontBold });
  page.drawText(data.controlEntrega.hora || '....................', { x: 68, y: currentY + 52, size: 8, font: fontMono, color: red });

  page.drawText('NOMBRE DE QUIEN RECIBE:', { x: 35, y: currentY + 40, size: 8, font: fontNormal });
  page.drawText(`SR. ${data.controlEntrega.quienRecibe || '...........................................................................'}`, { x: 35, y: currentY + 28, size: 8, font: fontMono, color: red });

  page.drawText('NOMBRE DE QUIEN ENTREGA:', { x: 35, y: currentY + 16, size: 8, font: fontNormal });
  page.drawText(`SR. ${data.controlEntrega.quienEntrega || '...........................................................................'}`, { x: 35, y: currentY + 4, size: 8, font: fontMono, color: red });

  // Right Column fields
  const midX = width / 2;
  page.drawText('MERCANCÍA VERIFICADA', { x: midX, y: currentY + 68, size: 8, font: fontBold });

  const isTotal = data.controlEntrega.mercanciaVerificada === 'total';
  const isParcial = data.controlEntrega.mercanciaVerificada === 'parcial';
  const isNada = data.controlEntrega.mercanciaVerificada === 'nada';

  page.drawText('TOTAL:', { x: midX, y: currentY + 52, size: 8, font: fontNormal });
  page.drawText(isTotal ? '....... X .............' : '.......................', { x: midX + 50, y: currentY + 52, size: 8, font: fontMono, color: red });

  page.drawText('PARCIAL:', { x: midX, y: currentY + 40, size: 8, font: fontNormal });
  const parcialStr = isParcial ? `....... X ....... ${data.controlEntrega.parcialPorcentaje || '...'} %` : '..................... %';
  page.drawText(parcialStr, { x: midX + 50, y: currentY + 40, size: 8, font: fontMono, color: red });

  page.drawText('NADA:', { x: midX, y: currentY + 28, size: 8, font: fontNormal });
  page.drawText(isNada ? '....... X .............' : '.......................', { x: midX + 50, y: currentY + 28, size: 8, font: fontMono, color: red });

  page.drawText('AUSENCIA RECEPTOR', { x: midX, y: currentY + 16, size: 8, font: fontNormal });
  page.drawText(data.controlEntrega.ausenciaReceptor || '.......................................................', { x: midX, y: currentY + 4, size: 8, font: fontMono, color: red });

  // --- BOTTOM SIGNATURE BLOCKS ---
  currentY -= 55;
  page.drawRectangle({
    x: 30,
    y: currentY,
    width: width - 60,
    height: 50,
    borderColor: black,
    borderWidth: 1,
  });

  const blockW = (width - 60) / 3;
  // Labels
  page.drawText('Sello de la Sección:', { x: 35, y: currentY + 40, size: 7.5, font: fontNormal });
  page.drawText('Firma Responsable de Grabación:', { x: 35 + blockW + 5, y: currentY + 40, size: 7.5, font: fontNormal });
  page.drawText('Nombre y Firma Responsable Recepción:', { x: 35 + blockW * 2 + 5, y: currentY + 40, size: 7.5, font: fontNormal });

  // Dividing lines
  page.drawLine({ start: { x: 30, y: currentY + 36 }, end: { x: width - 30, y: currentY + 36 }, thickness: 0.5, color: black });
  page.drawLine({ start: { x: 30 + blockW, y: currentY }, end: { x: 30 + blockW, y: currentY + 50 }, thickness: 0.5, color: black });
  page.drawLine({ start: { x: 30 + blockW * 2, y: currentY }, end: { x: 30 + blockW * 2, y: currentY + 50 }, thickness: 0.5, color: black });

  // Save PDF
  return await pdfDoc.save();
}

/**
 * Loads an existing base template PDF and overlays custom text fields.
 * If mapping absolute coordinates visually, they are converted to A4 points.
 */
export async function generateOverlayPdf(
  basePdfBuffer: ArrayBuffer,
  template: PDFTemplate,
  values: FilledValues
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(basePdfBuffer);
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error('El PDF cargado no tiene páginas.');
  }

  const fontNormal = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const getFont = (style?: 'normal' | 'bold' | 'monospace') => {
    if (style === 'bold') return fontBold;
    if (style === 'monospace') return fontMono;
    return fontNormal;
  };

  // Process all page mapping overlay fields to PDF space
  const page = pages[0]; // defaults to first page
  const { width: pageW, height: pageH } = page.getSize();

  template.fields.forEach((field) => {
    const value = values[field.id];
    if (value === undefined || value === null) return;

    // Convert screen percentages to PDF points
    // Visual X percentage represents distance from left of canvas
    const xInPoints = (field.x / 100) * pageW;
    
    // Visual Y percentage represents distance from top of canvas. 
    // PDF Y starts from bottom, so we invert Y percent:
    const yInPoints = ((100 - field.y) / 100) * pageH;

    const size = field.fontSize || 10;
    const font = getFont(field.fontStyle);
    
    // Parse Hex color
    let textColor = rgb(0.9, 0.1, 0.1); // default nice red overlay accent
    if (field.color) {
      try {
        const cleanedHex = field.color.replace('#', '');
        const r = parseInt(cleanedHex.substring(0, 2), 16) / 255;
        const g = parseInt(cleanedHex.substring(2, 4), 16) / 255;
        const b = parseInt(cleanedHex.substring(4, 6), 16) / 255;
        textColor = rgb(r, g, b);
      } catch (e) {
        // ignore invalid colors
      }
    }

    if (field.type === 'checkbox') {
      if (value === true || value === 'true') {
        page.drawText('X', {
          x: xInPoints,
          y: yInPoints,
          size: size + 2,
          font: fontBold,
          color: textColor,
        });
      }
    } else if (field.type === 'table') {
      // For custom tables, we serialize the JSON objects neatly row by row
      if (Array.isArray(value)) {
        const rows = value as Record<string, string | number | boolean>[];
        const rowHeightPoints = 16; // spacing
        
        rows.forEach((row, rowIndex) => {
          const rowY = yInPoints - (rowIndex * rowHeightPoints);
          
          // Draw row cells
          let textLine = '';
          Object.values(row).forEach((val) => {
            textLine += `${val}   `;
          });

          page.drawText(textLine, {
            x: xInPoints,
            y: rowY,
            size: size,
            font: font,
            color: textColor,
          });
        });
      }
    } else {
      // Normal text or numbers
      page.drawText(String(value), {
        x: xInPoints,
        y: yInPoints,
        size: size,
        font: font,
        color: textColor,
      });
    }
  });

  return await pdfDoc.save();
}

/**
 * Loads an existing blank original RIU Albarán PDF and overlays the filled values
 * on top of it at exact corresponding coordinate positions. This allows the user
 * to edit and complete the identical original PDF instead of building one from scratch.
 */
export async function generateRiuPdfOverlay(
  basePdfBuffer: ArrayBuffer,
  data: AlbaranRiuData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(basePdfBuffer);
  const pages = pdfDoc.getPages();
  if (pages.length === 0) {
    throw new Error('El PDF original cargado está vacío.');
  }

  const page = pages[0];
  const { width, height } = page.getSize();

  // Embed Fonts
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const black = rgb(0.1, 0.1, 0.1);
  const red = rgb(0.85, 0.1, 0.1);

  // Helper function for right-aligned text rendering
  function drawRightText(
    text: string,
    xRight: number,
    y: number,
    size: number,
    font: any,
    color = black
  ) {
    const textWidth = font.widthOfTextAtSize(text, size);
    page.drawText(text, {
      x: xRight - textWidth,
      y: y,
      size: size,
      font: font,
      color: color,
    });
  }

  // 1. Overlay Date field if set
  if (data.fechaEntrega) {
    drawRightText(data.fechaEntrega, 560, height - 124, 10, fontBold, red);
  }

  // 2. Overlay Articles served quantities and individual totals
  let pageIndex = 0;
  let currentPage = pages[0];
  let currentY = height - 193; // Matches standard table positioning on Page 1
  let totalSuma = 0;

  // Helper to right-align on the active page
  function rightTextActive(text: string, xRight: number, y: number, sz: number, fnt: any, col: any) {
    const textWidth = fnt.widthOfTextAtSize(text, sz);
    currentPage.drawText(text, { x: xRight - textWidth, y: y, size: sz, font: fnt, color: col });
  }

  data.articulos.forEach((art) => {
    if (currentY < 60) {
      // Advance to next page if available
      if (pageIndex + 1 < pages.length) {
        pageIndex++;
        currentPage = pages[pageIndex];
        currentY = height - 100; // Guessing the table starts around 100 on subsequent pages
      }
    }
    
    currentY -= 18;

    const isFilled = art.servido !== '';
    const valServido = isFilled ? parseFloat(art.servido) : 0;
    const itemTotal = isFilled ? valServido * art.precioEur : 0;
    
    if (isFilled) {
      totalSuma += itemTotal;
      rightTextActive(art.servido, 502, currentY, 9, fontBold, red);
      rightTextActive(itemTotal.toFixed(2), 560, currentY, 9, fontBold, red);
    }
  });

  // 3. Draw Grand Total Sum
  if (currentY < 40) {
     if (pageIndex + 1 < pages.length) {
        pageIndex++;
        currentPage = pages[pageIndex];
        currentY = height - 100;
     }
  }
  currentY -= 18;
  if (totalSuma > 0) {
    rightTextActive(`${totalSuma.toFixed(2)} EUR`, width - 35, currentY, 9, fontBold, red);
  }

  // 4. Draw Envases quantities (served, returned, differences)
  let envY = currentY - 48; // Space displacement below articles
  data.envases.forEach((env) => {
    if (envY < 40) {
      if (pageIndex + 1 < pages.length) {
        pageIndex++;
        currentPage = pages[pageIndex];
        envY = height - 100;
      }
    }
    envY -= 16;
    
    if (env.servido !== '') {
      rightTextActive(env.servido, 455, envY, 8, fontMono, red);
    }
    if (env.devuelto !== '') {
      rightTextActive(env.devuelto, 502, envY, 8, fontMono, red);
    }

    if (env.servido !== '' || env.devuelto !== '') {
      const s = env.servido ? parseFloat(env.servido) : 0;
      const d = env.devuelto ? parseFloat(env.devuelto) : 0;
      const diff = s - d;
      rightTextActive(String(diff), 560, envY, 8, fontBold, red);
    }
  });

  // 5. Draw Comentarios
  let commentY = envY - 22;
  if (commentY < 120) {
      if (pageIndex + 1 < pages.length) {
        pageIndex++;
        currentPage = pages[pageIndex];
        commentY = height - 120;
      }
  }
  
  if (data.comentario) {
    currentPage.drawText(data.comentario, {
      x: 105,
      y: commentY,
      size: 8.5,
      font: fontBold,
      color: red,
    });
  }

  // 6. Draw Control de Entrega fields
  const controlY = commentY - 102;

  // Delivery Hour
  if (data.controlEntrega.hora) {
    currentPage.drawText(data.controlEntrega.hora, {
      x: 68,
      y: controlY + 52,
      size: 8,
      font: fontMono,
      color: red,
    });
  }
  
  // Who Receives
  if (data.controlEntrega.quienRecibe) {
    currentPage.drawText(`SR. ${data.controlEntrega.quienRecibe}`, {
      x: 35,
      y: controlY + 28,
      size: 8,
      font: fontMono,
      color: red,
    });
  }
  
  // Who Delivers
  if (data.controlEntrega.quienEntrega) {
    currentPage.drawText(`SR. ${data.controlEntrega.quienEntrega}`, {
      x: 35,
      y: controlY + 4,
      size: 8,
      font: fontMono,
      color: red,
    });
  }

  // Verification checkboxes
  const midX = width / 2;
  const isTotal = data.controlEntrega.mercanciaVerificada === 'total';
  const isParcial = data.controlEntrega.mercanciaVerificada === 'parcial';
  const isNada = data.controlEntrega.mercanciaVerificada === 'nada';

  if (isTotal) {
    currentPage.drawText('X', { x: midX + 85, y: controlY + 52, size: 9, font: fontBold, color: red });
  }
  if (isParcial) {
    const pPct = data.controlEntrega.parcialPorcentaje || '100';
    currentPage.drawText(`X   (${pPct}%)`, { x: midX + 85, y: controlY + 40, size: 9, font: fontBold, color: red });
  }
  if (isNada) {
    currentPage.drawText('X', { x: midX + 85, y: controlY + 28, size: 9, font: fontBold, color: red });
  }

  // Ausencia Receptor
  if (data.controlEntrega.ausenciaReceptor) {
    currentPage.drawText(data.controlEntrega.ausenciaReceptor, {
      x: midX,
      y: controlY + 4,
      size: 8,
      font: fontMono,
      color: red,
    });
  }

  return await pdfDoc.save();
}
