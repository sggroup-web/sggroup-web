// Cotización en PDF (se hace en el navegador con jsPDF, sin servicios de pago).
// Página 1: lo que ve el cliente. Página 2 (opcional): tu desglose de costos y ganancia, solo para ti.
import { SITE } from './site';
import { LEGAL } from './legal';

export type Invoice = 'none' | 'add' | 'included';
export type QuoteLine = { name: string; qty: number; unit: number };
export type CostParts = { material: number; power: number; wear: number; fails: number; extras: number; work: number; total: number };
export type QuoteData = {
  folio: string;
  date: Date;
  days: number;
  client: string;
  company: string;
  rfc: string;
  notes: string;
  lines: QuoteLine[];
  invoice: Invoice;
  ivaRate: number;
  retainIsr: boolean;
  isrRetRate: number;
  /** Si viene, agrega la página de desglose interno. */
  internal?: { costs: CostParts[]; isrOwnRate: number };
};

const r2 = (n: number) => Math.round(n * 100) / 100;
export const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Precio unitario sin IVA (si los precios ya traían IVA, se le quita). */
export const netUnit = (unit: number, d: Pick<QuoteData, 'invoice' | 'ivaRate'>) => (d.invoice === 'included' ? unit / (1 + d.ivaRate / 100) : unit);

export function quoteTotals(d: Pick<QuoteData, 'lines' | 'invoice' | 'ivaRate' | 'retainIsr' | 'isrRetRate'>) {
  const gross = r2(d.lines.reduce((s, l) => s + l.qty * l.unit, 0));
  if (d.invoice === 'none') return { subtotal: gross, iva: 0, isr: 0, total: gross };
  const subtotal = d.invoice === 'included' ? r2(gross / (1 + d.ivaRate / 100)) : gross;
  const iva = d.invoice === 'included' ? r2(gross - subtotal) : r2((subtotal * d.ivaRate) / 100);
  const isr = d.retainIsr ? r2((subtotal * d.isrRetRate) / 100) : 0;
  return { subtotal, iva, isr, total: r2(subtotal + iva - isr) };
}

const longDate = (d: Date) => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

async function logoData(): Promise<string | null> {
  try {
    const blob = await (await fetch('/brand/logo.png')).blob();
    return await new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const BLUE: [number, number, number] = [21, 101, 216];
const INK: [number, number, number] = [22, 24, 29];
const MUTED: [number, number, number] = [91, 96, 112];
const YELLOW: [number, number, number] = [255, 210, 63];

export async function downloadQuotePdf(d: QuoteData) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const logo = await logoData();

  const header = (title: string) => {
    if (logo) doc.addImage(logo, 'PNG', M, 12, 46, 20);
    else {
      doc
        .setFont('helvetica', 'bold')
        .setFontSize(18)
        .setTextColor(...INK)
        .text(SITE.name, M, 24);
    }
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(20)
      .setTextColor(...BLUE)
      .text(title, W - M, 20, { align: 'right' });
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(9.5)
      .setTextColor(...MUTED);
    doc.text(`Folio: ${d.folio}`, W - M, 26, { align: 'right' });
    doc.text(`Fecha: ${longDate(d.date)}`, W - M, 31, { align: 'right' });
    const contact = [SITE.domain, `WhatsApp ${SITE.whatsappDisplay}`, LEGAL.correo].filter(Boolean).join('   ·   ');
    doc.text(contact, M, 39);
    doc
      .setDrawColor(...BLUE)
      .setLineWidth(0.8)
      .line(M, 42, W - M, 42);
  };

  /** Tabla simple: devuelve la altura donde terminó. */
  const table = (y: number, cols: { title: string; w: number; align?: 'left' | 'right' }[], rows: string[][]) => {
    const rowH = 7;
    const drawHead = () => {
      doc.setFillColor(...BLUE).rect(M, y, W - 2 * M, rowH + 1, 'F');
      doc.setFont('helvetica', 'bold').setFontSize(9.5).setTextColor(255, 255, 255);
      let x = M;
      for (const c of cols) {
        doc.text(c.title, c.align === 'right' ? x + c.w - 2 : x + 2, y + 5.3, { align: c.align === 'right' ? 'right' : 'left' });
        x += c.w;
      }
      y += rowH + 1;
    };
    drawHead();
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(9.5)
      .setTextColor(...INK);
    rows.forEach((row, i) => {
      const lines = doc.splitTextToSize(row[0], cols[0].w - 4) as string[];
      const h = Math.max(rowH, lines.length * 4.6 + 2.6);
      if (y + h > H - 30) {
        doc.addPage();
        y = 20;
        drawHead();
        doc
          .setFont('helvetica', 'normal')
          .setFontSize(9.5)
          .setTextColor(...INK);
      }
      if (i % 2 === 1) doc.setFillColor(244, 246, 250).rect(M, y, W - 2 * M, h, 'F');
      let x = M;
      cols.forEach((c, j) => {
        if (j === 0) doc.text(lines, x + 2, y + 4.8);
        else doc.text(row[j], c.align === 'right' ? x + c.w - 2 : x + 2, y + 4.8, { align: c.align === 'right' ? 'right' : 'left' });
        x += c.w;
      });
      y += h;
    });
    doc
      .setDrawColor(220, 224, 232)
      .setLineWidth(0.3)
      .line(M, y, W - M, y);
    return y;
  };

  const sumRow = (y: number, label: string, value: string, strong = false) => {
    const x0 = W - M - 82;
    if (strong) doc.setFillColor(...YELLOW).rect(x0, y - 5, 82, 8, 'F');
    doc
      .setFont('helvetica', strong ? 'bold' : 'normal')
      .setFontSize(strong ? 11.5 : 10)
      .setTextColor(...INK);
    doc.text(label, x0 + 3, y);
    doc.text(value, W - M - 3, y, { align: 'right' });
    return y + (strong ? 9 : 6.5);
  };

  // ── Página 1: cotización para el cliente ──
  header('COTIZACIÓN');
  let y = 52;
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(10)
    .setTextColor(...MUTED)
    .text('PARA', M, y);
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(12)
    .setTextColor(...INK)
    .text(d.client || 'Cliente', M, y + 6);
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(10)
    .setTextColor(...MUTED);
  let cy = y + 11.5;
  if (d.company) {
    doc.text(d.company, M, cy);
    cy += 5;
  }
  if (d.rfc) {
    doc.text(`RFC: ${d.rfc.toUpperCase()}`, M, cy);
    cy += 5;
  }
  const until = new Date(d.date.getTime() + d.days * 86400000);
  doc.text(`Válida hasta el ${longDate(until)}`, W - M, y + 6, { align: 'right' });
  y = Math.max(cy, y + 12) + 6;

  const cw = W - 2 * M;
  const cols = [
    { title: 'Descripción', w: cw - 100 },
    { title: 'Cantidad', w: 24, align: 'right' as const },
    { title: d.invoice === 'none' ? 'Precio unitario' : 'P. unitario (sin IVA)', w: 40, align: 'right' as const },
    { title: 'Importe', w: 36, align: 'right' as const },
  ];
  const rows = d.lines.map((l) => {
    const unit = netUnit(l.unit, d);
    return [l.name, String(l.qty), money(unit), money(unit * l.qty)];
  });
  y = table(y, cols, rows) + 9;

  const t = quoteTotals(d);
  if (y > H - 70) {
    doc.addPage();
    y = 24;
  }
  if (d.invoice === 'none') {
    y = sumRow(y, 'Total', money(t.total), true);
  } else {
    y = sumRow(y, 'Subtotal', money(t.subtotal));
    y = sumRow(y, `IVA ${d.ivaRate}%`, money(t.iva));
    if (t.isr) y = sumRow(y, `Retención ISR ${d.isrRetRate}%`, `-${money(t.isr)}`);
    y = sumRow(y + 1, 'Total', money(t.total), true);
  }

  y += 6;
  const notes = [
    'Precios en pesos mexicanos (MXN).',
    d.invoice === 'none' ? 'Precio sin factura.' : 'Precio con factura (CFDI).',
    ...d.notes
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean),
  ];
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(10)
    .setTextColor(...INK)
    .text('Notas', M, y);
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(9.5)
    .setTextColor(...MUTED);
  y += 5.5;
  for (const n of notes) {
    const ls = doc.splitTextToSize(`•  ${n}`, cw) as string[];
    if (y + ls.length * 4.6 > H - 22) {
      doc.addPage();
      y = 24;
    }
    doc.text(ls, M, y);
    y += ls.length * 4.6 + 1;
  }

  const footer = () => {
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(8.5)
      .setTextColor(...MUTED);
    doc.text(`Gracias por tu preferencia · ${SITE.name} · ${SITE.domain}`, W / 2, H - 10, { align: 'center' });
  };
  const pagesClient = doc.getNumberOfPages();
  for (let p = 1; p <= pagesClient; p++) {
    doc.setPage(p);
    footer();
  }

  // ── Página 2: desglose interno (solo para ti) ──
  if (d.internal) {
    doc.addPage();
    header('DESGLOSE INTERNO');
    doc.setFillColor(253, 236, 234).rect(M, 46, cw, 9, 'F');
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(10)
      .setTextColor(180, 35, 24)
      .text('Solo para ti: no le mandes esta página al cliente.', M + 3, 52);
    let iy = 64;
    const c = d.internal.costs;
    const partCols = [
      { title: 'Pieza (costo c/u)', w: cw - 6 * 21 },
      ...['Filamento', 'Luz', 'Desgaste', 'Fallas', 'Extras', 'Trabajo'].map((title) => ({ title, w: 21, align: 'right' as const })),
    ];
    iy =
      table(
        iy,
        partCols,
        d.lines.map((l, i) => [
          l.name,
          money(c[i].material),
          money(c[i].power),
          money(c[i].wear),
          money(c[i].fails),
          money(c[i].extras),
          money(c[i].work),
        ]),
      ) + 8;

    const profitCols = [
      { title: 'Pieza', w: cw - 5 * 24 },
      { title: 'Cant.', w: 18, align: 'right' as const },
      { title: 'Costo c/u', w: 25, align: 'right' as const },
      { title: 'Venta c/u', w: 25, align: 'right' as const },
      { title: 'Ganas c/u', w: 25, align: 'right' as const },
      { title: 'Ganas total', w: 27, align: 'right' as const },
    ];
    let cost = 0;
    let sale = 0;
    iy =
      table(
        iy,
        profitCols,
        d.lines.map((l, i) => {
          const unit = netUnit(l.unit, d);
          cost += c[i].total * l.qty;
          sale += unit * l.qty;
          return [l.name, String(l.qty), money(c[i].total), money(unit), money(unit - c[i].total), money((unit - c[i].total) * l.qty)];
        }),
      ) + 9;

    const isrOwn = d.invoice === 'none' ? 0 : r2((sale * d.internal.isrOwnRate) / 100);
    iy = sumRow(iy, 'Venta (sin IVA)', money(sale));
    iy = sumRow(iy, 'Tus costos', `-${money(cost)}`);
    iy = sumRow(iy, 'Ganancia antes de impuestos', money(sale - cost));
    if (d.invoice !== 'none') iy = sumRow(iy, `ISR aprox. ${d.internal.isrOwnRate}%`, `-${money(isrOwn)}`);
    iy = sumRow(iy + 1, 'Te queda', money(sale - cost - isrOwn), true);

    iy += 6;
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(9)
      .setTextColor(...MUTED);
    const tips = [
      d.invoice !== 'none'
        ? `El IVA que cobras (${money(t.iva)}) no es tuyo: se le paga al SAT; puedes restarle el IVA de tus compras con factura (filamento, chips, etc.).`
        : '',
      t.isr ? `La retención de ISR (${money(t.isr)}) la paga el cliente al SAT por ti; cuenta como ISR ya pagado en tu declaración.` : '',
      'Las tasas de ISR son aproximadas (RESICO: 1% a 2.5% según lo que vendas al mes). Confírmalas con tu contador.',
    ].filter(Boolean);
    for (const n of tips) {
      const ls = doc.splitTextToSize(`•  ${n}`, cw) as string[];
      doc.text(ls, M, iy);
      iy += ls.length * 4.4 + 1;
    }
  }

  const who = d.client
    .normalize('NFD')
    .replace(/[^a-z0-9 ]/gi, '')
    .trim()
    .replace(/\s+/g, '-');
  const url = URL.createObjectURL(doc.output('blob'));
  const link = document.createElement('a');
  link.href = url;
  link.download = `Cotizacion-${d.folio}${who ? `-${who}` : ''}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
