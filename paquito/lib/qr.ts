import QRCode from 'qrcode';

type QrOptions = {
  /** Módulos de margen blanco alrededor (4 es el estándar; 2 basta para piezas impresas). */
  margin?: number;
  /** Fondo blanco. Desactívalo para el SVG de impresión 3D (solo los módulos en relieve). */
  background?: boolean;
  dark?: string;
};

/**
 * Genera un SVG del QR con FIGURAS RELLENAS (no trazos), para que Bambu Studio,
 * Orca o cualquier programa de diseño lo importe como sólidos. Cada fila une
 * los módulos contiguos en un solo rectángulo para que el archivo sea ligero.
 */
export function buildQrSvg(text: string, { margin = 2, background = true, dark = '#1c1c1c' }: QrOptions = {}) {
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const full = size + margin * 2;
  let d = '';

  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!qr.modules.get(y, x)) {
        x++;
        continue;
      }
      const start = x;
      while (x < size && qr.modules.get(y, x)) x++;
      d += `M${start + margin} ${y + margin}h${x - start}v1h-${x - start}z`;
    }
  }

  const bg = background ? `<rect width="${full}" height="${full}" fill="#ffffff"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" shape-rendering="crispEdges">${bg}<path fill="${dark}" d="${d}"/></svg>`;
}

export function qrPngDataUrl(text: string) {
  return QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: 1200, color: { dark: '#1c1c1cff', light: '#ffffffff' } });
}

export function downloadBlob(content: Blob | string, filename: string) {
  const href = typeof content === 'string' ? content : URL.createObjectURL(content);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof content !== 'string') setTimeout(() => URL.revokeObjectURL(href), 1000);
}
