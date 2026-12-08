import { SITE } from './site';

export type LinkRow = {
  id: string;
  code: string;
  title: string;
  client: string | null;
  destination: string;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type LinkStats = {
  link_id: string;
  total: number;
  qr: number;
  nfc: number;
  last_scan: string | null;
};

export const CODE_PATTERN = /^[a-z0-9][a-z0-9-]{2,31}$/;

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
