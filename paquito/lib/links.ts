import { SITE } from './site';

export type LinkRow = {
  id: string;
  code: string;
  title: string;
  client: string | null;
  /** null = llavero de cliente que todavía no se configura. */
  destination: string | null;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  /** Llavero que el comprador configura con código + PIN en /mi-qr. */
  self_service: boolean;
  pin: string | null;
  batch: string | null;
  claimed_at: string | null;
  /** Cuántos llaveros físicos llevan este mismo QR (mismo código y PIN). */
  copies: number;
  /** Cliente con plan dueño de este QR (null = enlace del administrador). */
  owner_id: string | null;
};

export type LinkStats = {
  link_id: string;
  total: number;
  qr: number;
  nfc: number;
  last_scan: string | null;
};

export const CODE_PATTERN = /^[a-z0-9][a-z0-9-]{2,31}$/;

/** Página donde el comprador configura su llavero. */
export const SELF_SERVICE_PATH = '/mi-qr';

/** "K7M2QA9P" → "K7M2-QA9P" (más fácil de leer en la tarjetita). */
export function formatPin(pin: string) {
  return pin.length === 8 ? `${pin.slice(0, 4)}-${pin.slice(4)}` : pin;
}

/** Acepta "k7m2-qa9p", espacios, etc. y lo deja como "K7M2QA9P". */
export function normalizePin(input: string) {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/**
 * Enlace que va impreso en el QR o grabado en la etiqueta NFC.
 * Siempre usa el dominio de producción: así las piezas funcionan aunque se generen en local.
 * El NFC lleva "?n" para distinguir los escaneos de QR y de NFC en las estadísticas.
 */
export function shortUrl(code: string, source: 'qr' | 'nfc' = 'qr') {
  return `${SITE.url}/t/${code}${source === 'nfc' ? '?n' : ''}`;
}

/** Acepta "instagram.com/algo" y lo convierte en "https://instagram.com/algo". */
export function normalizeDestination(input: string): string | null {
  let value = input.trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function slugifyCode(input: string) {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}
