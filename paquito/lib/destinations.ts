import { normalizeDestination } from './links';

/**
 * Tipos de destino que el comprador puede elegir en el panel «Mi QR».
 * Cada uno sabe convertir lo que escribe la persona (número, @usuario o enlace) en un enlace https,
 * y al revés: leer un enlace guardado para mostrarlo de nuevo en el formulario.
 */
export type DestinationKind = 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'link';

export type DestinationDraft = { kind: DestinationKind; value: string; message: string };

export const KINDS: { id: DestinationKind; label: string; field: string; placeholder: string; hint: string }[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    field: 'Tu número de WhatsApp',
    placeholder: '55 1234 5678',
    hint: 'A 10 dígitos. Si no es de México, escríbelo con la clave del país.',
  },
  { id: 'instagram', label: 'Instagram', field: 'Tu usuario de Instagram', placeholder: '@tu.usuario', hint: 'También puedes pegar el enlace de tu perfil.' },
  { id: 'tiktok', label: 'TikTok', field: 'Tu usuario de TikTok', placeholder: '@tu.usuario', hint: 'También puedes pegar el enlace de tu perfil.' },
  { id: 'facebook', label: 'Facebook', field: 'Tu página o perfil de Facebook', placeholder: 'tu.pagina o enlace', hint: 'Pega el enlace de tu perfil o escribe el nombre de tu página.' },
  { id: 'link', label: 'Otro enlace', field: 'Enlace', placeholder: 'tupagina.com', hint: 'Cualquier página: menú, tienda, reseñas de Google, Linktree, YouTube…' },
];

const USER_RE = /^[a-z0-9._]{1,60}$/i;

/** Saca el usuario de "@usuario", "usuario" o "https://instagram.com/usuario/?hl=es". */
function extractUser(input: string, hosts: string[]): string | null {
  let v = input.trim();
  if (!v) return null;
  if (/^(https?:\/\/)?([a-z0-9-]+\.)*[a-z0-9-]+\.[a-z]{2,}\//i.test(v)) {
    try {
      const url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
      const host = url.hostname.replace(/^(www|m|mobile|web)\./, '');
      if (!hosts.includes(host)) return null;
      v = url.pathname.split('/').filter(Boolean)[0] ?? '';
    } catch {
      return null;
    }
  }
  v = v.replace(/^@+/, '');
  return USER_RE.test(v) ? v : null;
}

/** Deja solo dígitos; 10 dígitos se toman como número de México (52). */
function whatsappNumber(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10) return `52${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

/** Devuelve el enlace https listo para guardar, o un mensaje de error. */
export function buildDestination(d: DestinationDraft): { url: string } | { error: string } {
  switch (d.kind) {
    case 'whatsapp': {
      const n = whatsappNumber(d.value);
      if (!n) return { error: 'Escribe tu número de WhatsApp a 10 dígitos, por ejemplo 55 1234 5678.' };
      const msg = d.message.trim();
      return { url: `https://wa.me/${n}${msg ? `?text=${encodeURIComponent(msg)}` : ''}` };
    }
    case 'instagram': {
      const u = extractUser(d.value, ['instagram.com']);
      return u ? { url: `https://www.instagram.com/${u}` } : { error: 'Escribe tu usuario de Instagram, por ejemplo @tu.usuario' };
    }
    case 'tiktok': {
      const u = extractUser(d.value, ['tiktok.com']);
      return u ? { url: `https://www.tiktok.com/@${u}` } : { error: 'Escribe tu usuario de TikTok, por ejemplo @tu.usuario' };
    }
    case 'facebook': {
      const v = d.value.trim();
      if (/facebook\.com\/|fb\.com\/|fb\.me\//i.test(v)) {
        const url = normalizeDestination(v);
        return url ? { url: url.replace(/^http:/, 'https:') } : { error: 'Ese enlace de Facebook no parece válido.' };
      }
      const u = extractUser(v, ['facebook.com']);
      return u ? { url: `https://www.facebook.com/${u}` } : { error: 'Pega el enlace de tu perfil o página de Facebook.' };
    }
    case 'link': {
      const url = normalizeDestination(d.value);
      if (!url) return { error: 'Escribe un enlace válido, por ejemplo tupagina.com' };
      return { url: url.replace(/^http:/, 'https:') };
    }
  }
}

/** Lee un enlace guardado para precargar el formulario. */
export function parseDestination(url: string | null): DestinationDraft {
  const empty: DestinationDraft = { kind: 'whatsapp', value: '', message: '' };
  if (!url) return empty;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const first = u.pathname.split('/').filter(Boolean)[0] ?? '';
    if (host === 'wa.me' && /^\d+$/.test(first)) {
      const local = first.startsWith('52') && first.length === 12 ? first.slice(2) : first;
      return { kind: 'whatsapp', value: local, message: u.searchParams.get('text') ?? '' };
    }
    if (host === 'instagram.com' && first) return { kind: 'instagram', value: `@${first}`, message: '' };
    if (host === 'tiktok.com' && first.startsWith('@')) return { kind: 'tiktok', value: first, message: '' };
    if (host === 'facebook.com' && first) return { kind: 'facebook', value: url, message: '' };
  } catch {
    return empty;
  }
  return { kind: 'link', value: url, message: '' };
}

/** Texto corto para mostrar a dónde lleva: "WhatsApp 55 1234 5678", "Instagram @usuario"… */
export function describeDestination(url: string | null): string {
  if (!url) return 'Todavía no está configurado';
  const d = parseDestination(url);
  switch (d.kind) {
    case 'whatsapp':
      return `WhatsApp ${d.value.length === 10 ? `${d.value.slice(0, 2)} ${d.value.slice(2, 6)} ${d.value.slice(6)}` : `+${d.value}`}`;
    case 'instagram':
      return `Instagram ${d.value}`;
    case 'tiktok':
      return `TikTok ${d.value}`;
    default:
      return url.replace(/^https?:\/\/(www\.)?/, '');
  }
}
