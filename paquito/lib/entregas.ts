// Entregas personales en Toluca y Metepec: puntos, horario y días de preparación.
// Lo usan la tienda (calendario) y el servidor (que vuelve a validar todo).

export const ZONA = 'America/Mexico_City';
/** Horario fijo del centro de México (sin horario de verano desde 2022). */
export const OFFSET = '-06:00';

export const PUNTOS = [
  { id: 'galerias-metepec', nombre: 'Galerías Metepec' },
  { id: 'galerias-toluca', nombre: 'Galerías Toluca' },
  { id: 'town-square', nombre: 'Town Square Metepec' },
  { id: 'prepa-1', nombre: 'Prepa 1' },
  { id: 'prepa-5', nombre: 'Prepa 5' },
  { id: 'gran-plaza', nombre: 'Gran Plaza Toluca' },
] as const;
export type PuntoId = (typeof PUNTOS)[number]['id'];
export const punto = (id: string) => PUNTOS.find((p) => p.id === id);

/** De 9:00 a 17:00, cada media hora. */
export const HORAS = Array.from({ length: 17 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
/** Cada entrega dura 30 min y hay 30 min de traslado: entre citas en lugares distintos debe haber 1 hora. */
export const DURACION_MIN = 30;
export const TRASLADO_MIN = 30;
export const SEPARACION_MS = (DURACION_MIN + TRASLADO_MIN) * 60 * 1000;

/** ¿Choca una cita (momento + punto) con otra ya apartada? En el mismo punto nunca choca. */
export function chocaCon(at: number, puntoId: string, otra: { at: number; punto: string }) {
  return otra.punto !== puntoId && Math.abs(otra.at - at) < SEPARACION_MS;
}
/** Cuántos días se pueden apartar hacia adelante. */
export const DIAS_VISIBLES = 21;

export type Cita = { punto: PuntoId; fecha: string; hora: string };

/** Fecha de hoy en Toluca, "AAAA-MM-DD". */
export function hoyMx(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function sumarDias(fecha: string, dias: number) {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Reglas de preparación. Sin importar la hora del pedido, el trabajo empieza al día siguiente a las 8:00
 * y cada día de preparación termina a las 8:00 del día que sigue; la entrega es ese día desde las 15:00.
 * Ej.: pedido el 27 (cualquier hora) con 1 día → trabajo del 28 8:00 al 29 8:00 → entrega desde el 29 a las 15:00.
 * Al reagendar (prepDias = null) el pedido ya está listo: desde mañana, horario normal.
 */
export const HORA_LISTO = '15:00';
/** Los sábados solo se entrega desde las 14:00. */
export const HORA_SABADO = '14:00';

export const primerDia = (prepDias: number | null, now = new Date()) => sumarDias(hoyMx(now), prepDias === null ? 1 : prepDias + 1);
export const esSabado = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay() === 6;

/** Horas que se pueden elegir ese día. */
export function horasDelDia(fecha: string, prepDias: number | null, now = new Date()) {
  let min = HORAS[0];
  if (prepDias !== null && fecha === primerDia(prepDias, now)) min = HORA_LISTO;
  if (esSabado(fecha) && HORA_SABADO > min) min = HORA_SABADO;
  return HORAS.filter((h) => h >= min);
}

/** Momento exacto de la cita (con zona horaria de México). */
export const citaISO = (c: Pick<Cita, 'fecha' | 'hora'>) => new Date(`${c.fecha}T${c.hora}:00${OFFSET}`).toISOString();

export function fechaLarga(fecha: string) {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export const citaTexto = (c: Cita) => `${punto(c.punto)?.nombre ?? c.punto}, ${fechaLarga(c.fecha)} a las ${c.hora}`;

/** Revisa una cita que mandó el navegador. Devuelve el texto del error o null si está bien. */
export function validarCita(raw: unknown, prepDias: number | null, now = new Date()): { cita: Cita } | { error: string } {
  const c = (raw ?? {}) as Partial<Cita>;
  if (!punto(String(c.punto ?? ''))) return { error: 'Elige el punto de entrega.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.fecha ?? ''))) return { error: 'Elige el día de entrega.' };
  if (!HORAS.includes(String(c.hora ?? ''))) return { error: 'Elige la hora de entrega.' };
  const min = primerDia(prepDias, now);
  const max = sumarDias(min, DIAS_VISIBLES - 1);
  if (c.fecha! < min) return { error: `Lo más pronto que podemos entregar es el ${fechaLarga(min)}.` };
  if (c.fecha! > max) return { error: 'Elige un día más cercano.' };
  if (!horasDelDia(c.fecha!, prepDias, now).includes(c.hora!)) return { error: 'Ese día no entregamos a esa hora. Elige otra, por favor.' };
  return { cita: { punto: c.punto as PuntoId, fecha: c.fecha!, hora: c.hora! } };
}

/** El mismo lugar y hora, al día siguiente (para aplazar). Null si esa hora no se puede ese día (sábado antes de las 14:00). */
export function diaSiguiente(c: Cita): Cita | null {
  const fecha = sumarDias(c.fecha, 1);
  return horasDelDia(fecha, null, new Date(0)).includes(c.hora) ? { ...c, fecha } : null;
}

/**
 * Envíos por paquetería: el día en que lo mandamos (cuando termina la preparación).
 * Las paqueterías no reciben en domingo, así que si cae en domingo sale el lunes.
 */
export function fechaEnvio(prepDias: number, now = new Date()) {
  const f = primerDia(prepDias, now);
  return new Date(`${f}T12:00:00Z`).getUTCDay() === 0 ? sumarDias(f, 1) : f;
}
