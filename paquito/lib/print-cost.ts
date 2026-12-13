/*
 * Cuentas de costo de una impresión 3D. Las usan la calculadora del admin y la calculadora pública para makers.
 * Todo es aritmética simple; no guarda nada.
 */

export type PrintExtra = { id: string; name: string; packPrice: number; packQty: number };
export type PriceTier = { min: number; price: number };
export type Tier = { min: number; off: number };

export type PrintCosts = {
  spoolPrice: number;
  spoolGrams: number;
  printerPrice: number;
  printerHours: number;
  powerPerHour: number;
  failPct: number;
  hourly: number;
  markup: number;
  floor: number;
  extras: PrintExtra[];
  tiers: Tier[];
};

export type PrintPiece = {
  /** single = una pieza por impresión; batch = un lote (varias piezas en una cama). */
  mode: 'single' | 'batch';
  /** Lote: cuántas piezas salen de la cama. */
  batchQty: number;
  /** Lote: minutos de diseño/preparación, una sola vez por lote. */
  designMin: number;
  grams: number;
  hours: number;
  minutes: number;
  workMin: number;
  extras: Record<string, number>;
  other: number;
};

export const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Precios de venta redondeados a $5 (se ven más limpios). */
export const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

/** Lee un número escrito por la persona (acepta coma decimal); vacío o negativo = 0. */
export const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/** Costo de UNA pieza. En un lote, lo de la cama (filamento, luz, desgaste) y el diseño se reparten entre las piezas. */
export function costOf(piece: PrintPiece, s: PrintCosts) {
  const batch = piece.mode === 'batch';
  const n = batch ? Math.max(1, piece.batchQty) : 1;
  const hours = (piece.hours + piece.minutes / 60) / n;
  const material = (piece.grams / n) * (s.spoolPrice / (s.spoolGrams || 1));
  const power = hours * s.powerPerHour;
  const wear = hours * (s.printerPrice / (s.printerHours || 1));
  const fails = ((material + power + wear) * s.failPct) / 100;
  const extras = s.extras.reduce((sum, e) => sum + (piece.extras[e.id] ?? 0) * (e.packPrice / (e.packQty || 1)), 0) + piece.other;
  const work = ((piece.workMin + (batch ? piece.designMin / n : 0)) / 60) * s.hourly;
  const total = material + power + wear + fails + extras + work;
  return { material, power, wear, fails, extras, work, total };
}

/** Precios sugeridos: costo × margen, y descuentos de mayoreo. */
export function suggested(cost: number, s: Pick<PrintCosts, 'markup' | 'tiers'>): PriceTier[] {
  const retail = round5(cost * s.markup);
  return [{ min: 1, price: retail }, ...s.tiers.map((t) => ({ min: t.min, price: round5(retail * (1 - t.off / 100)) }))];
}

/** ¿Qué tan bien está un precio contra el costo? */
export function verdict(price: number, cost: number, floor: number) {
  if (price < cost) return { cls: 'is-loss', text: 'pierdes' };
  if (price < cost * floor) return { cls: 'is-low', text: 'muy bajo' };
  return { cls: 'is-ok', text: 'bien' };
}
