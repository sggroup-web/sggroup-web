/*
 * Ubicación aproximada de quien escanea: la da la red de Vercel en los encabezados de cada visita
 * (ciudad, estado y país). No se guarda la IP ni nada que identifique a la persona.
 */

function header(headers: Headers, name: string) {
  const v = headers.get(name);
  if (!v) return null;
  try {
    return decodeURIComponent(v).slice(0, 80);
  } catch {
    return v.slice(0, 80);
  }
}

/** Parámetros para resolve_link (p_city, p_region, p_country). Fuera de Vercel vienen vacíos. */
export function scanGeo(headers: Headers) {
  return {
    p_city: header(headers, 'x-vercel-ip-city'),
    p_region: header(headers, 'x-vercel-ip-country-region'),
    p_country: header(headers, 'x-vercel-ip-country'),
  };
}

/** Claves de estado (ISO 3166-2:MX, como las manda Vercel) → nombre. */
const MX_STATES: Record<string, string> = {
  AGU: 'Aguascalientes',
  BCN: 'Baja California',
  BCS: 'Baja California Sur',
  CAM: 'Campeche',
  CHH: 'Chihuahua',
  CHP: 'Chiapas',
  CMX: 'Ciudad de México',
  COA: 'Coahuila',
  COL: 'Colima',
  DUR: 'Durango',
  GRO: 'Guerrero',
  GUA: 'Guanajuato',
  HID: 'Hidalgo',
  JAL: 'Jalisco',
  MEX: 'Estado de México',
  MIC: 'Michoacán',
  MOR: 'Morelos',
  NAY: 'Nayarit',
  NLE: 'Nuevo León',
  OAX: 'Oaxaca',
  PUE: 'Puebla',
  QUE: 'Querétaro',
  ROO: 'Quintana Roo',
  SIN: 'Sinaloa',
  SLP: 'San Luis Potosí',
  SON: 'Sonora',
  TAB: 'Tabasco',
  TAM: 'Tamaulipas',
  TLA: 'Tlaxcala',
  VER: 'Veracruz',
  YUC: 'Yucatán',
  ZAC: 'Zacatecas',
};

/** «Guadalajara, Jalisco». */
export function placeName(city: string, region: string | null) {
  // La red suele decir «Mexico City» o el nombre de la alcaldía: para la capital basta con «Ciudad de México».
  if (region?.toUpperCase() === 'CMX') return 'Ciudad de México';
  const state = region ? (MX_STATES[region.toUpperCase()] ?? null) : null;
  return state && state !== city ? `${city}, ${state}` : city;
}

/** iPhone, Android u otro, según el navegador. */
export function scanDevice(userAgent: string | null): 'ios' | 'android' | 'otro' {
  if (/iphone|ipad|ipod/i.test(userAgent ?? '')) return 'ios';
  if (/android/i.test(userAgent ?? '')) return 'android';
  return 'otro';
}
