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

/** De 9:00 a 17:00, cada hora. */
export const HORAS = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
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

/** Primer día que se puede entregar: hoy + días de preparación. */
export const primerDia = (prepDias: number, now = new Date()) => sumarDias(hoyMx(now), prepDias);

/** Momento exacto de la cita (con zona horaria de México). */
export const citaISO = (c: Pick<Cita, 'fecha' | 'hora'>) => new Date(`${c.fecha}T${c.hora}:00${OFFSET}`).toISOString();

export function fechaLarga(fecha: string) {
  return new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export const citaTexto = (c: Cita) => `${punto(c.punto)?.nombre ?? c.punto}, ${fechaLarga(c.fecha)} a las ${c.hora}`;

/** Revisa una cita que mandó el navegador. Devuelve el texto del error o null si está bien. */
export function validarCita(raw: unknown, prepDias: number, now = new Date()): { cita: Cita } | { error: string } {
  const c = (raw ?? {}) as Partial<Cita>;
  if (!punto(String(c.punto ?? ''))) return { error: 'Elige el punto de entrega.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.fecha ?? ''))) return { error: 'Elige el día de entrega.' };
  if (!HORAS.includes(String(c.hora ?? ''))) return { error: 'Elige la hora de entrega.' };
  const min = primerDia(prepDias, now);
  const max = sumarDias(min, DIAS_VISIBLES - 1);
  if (c.fecha! < min)
    return { error: `Necesitamos ${prepDias} día${prepDias === 1 ? '' : 's'} para prepararlo: elige del ${fechaLarga(min)} en adelante.` };
  if (c.fecha! > max) return { error: 'Elige un día más cercano.' };
  return { cita: { punto: c.punto as PuntoId, fecha: c.fecha!, hora: c.hora! } };
}
