import type { LinkPage } from './link-page';
import { SITE } from './site';

export type LinkRow = {
  id: string;
  code: string;
  title: string;
  client: string | null;
  /** null = llavero de cliente que todavía no se configura. */
  destination: string | null;
  /** Página de enlaces (varios botones). Si existe, destination es null. */
  page: LinkPage | null;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  /** Llavero que el comprador configura con código + PIN en el panel «Mi QR». */
  self_service: boolean;
  /** Llavero al que el admin le permitió la página con varios botones. */
  allow_page: boolean;
  /** Bloqueado por el administrador (seguridad). Solo él lo puede quitar. */
  blocked_at: string | null;
  blocked_reason: string | null;
  pin: string | null;
  batch: string | null;
  claimed_at: string | null;
  /** Cuántos llaveros físicos llevan este mismo QR (mismo código y PIN). */
  copies: number;
  /** Cliente con plan dueño de este QR (null = enlace del administrador). */
  owner_id: string | null;
  /** Llavero agregado a la cuenta de un cliente (con su código + PIN), y desde cuándo. */
  account_id: string | null;
  account_at: string | null;
  /** «Ventajas incluidas» que el administrador le activó a este llavero. perks_months null = para siempre. */
  perks: boolean;
  perks_months: number | null;
};

/** Opciones de «ventajas incluidas» para un lote (meses; null = para siempre). */
export const PERKS_OPTIONS = [null, 12, 6] as const;

export function perksLabel(months: number | null) {
  return months ? `${months} meses` : 'para siempre';
}

/** Hasta cuándo duran las ventajas (null = para siempre o todavía no se agrega a una cuenta). */
export function perksUntil(accountAt: string | null, months: number | null): Date | null {
  if (!months || !accountAt) return null;
  const d = new Date(accountAt);
  d.setMonth(d.getMonth() + months);
  return d;
}

export type LinkStats = {
  link_id: string;
  total: number;
  qr: number;
  nfc: number;
  last_scan: string | null;
};

export const CODE_PATTERN = /^[a-z0-9][a-z0-9-]{2,31}$/;

/**
 * El panel "Mi QR" se abre encima de la página principal (no hay páginas aparte).
 * Con ?c=<código> se abre directo en ese llavero; con ?qr=1 se abre el panel.
 */
export const selfServiceUrl = (code?: string, isNew = false) => (code ? `/?c=${code}${isNew ? '&nuevo=1' : ''}` : '/?qr=1');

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
