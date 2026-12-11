import { normalizeDestination } from './links';
import { PAGE_LIMITS, cleanPage, type LinkPage, type PageColors, type PageTheme } from './link-page';

/**
 * Tipos de destino que el comprador puede elegir en el panel «Mi QR».
 * Cada uno sabe convertir lo que escribe la persona (número, @usuario o enlace) en un enlace https,
 * y al revés: leer un enlace guardado para mostrarlo de nuevo en el formulario.
 */
export type DestinationKind = 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'linkedin' | 'pinterest' | 'link';

export type DestinationDraft = {
  kind: DestinationKind;
  value: string;
  message: string;
};

export const KINDS: {
  id: DestinationKind;
  label: string;
  field: string;
  placeholder: string;
  hint: string;
  /** Solo como botón dentro de «Varios enlaces». */
  pageOnly?: boolean;
}[] = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    field: 'Tu número de WhatsApp',
    placeholder: '55 1234 5678',
    hint: 'A 10 dígitos. Si no es de México, escríbelo con la clave del país.',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    field: 'Tu usuario de Instagram',
    placeholder: '@tu.usuario',
    hint: 'También puedes pegar el enlace de tu perfil.',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    field: 'Tu usuario de TikTok',
    placeholder: '@tu.usuario',
    hint: 'También puedes pegar el enlace de tu perfil.',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    field: 'Tu página o perfil de Facebook',
    placeholder: 'tu.pagina o enlace',
    hint: 'Pega el enlace de tu perfil o escribe el nombre de tu página.',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    field: 'Tu canal de YouTube',
    placeholder: '@tu.canal o enlace',
    hint: 'Escribe tu @canal o pega el enlace de tu canal o video.',
    pageOnly: true,
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    field: 'Tu perfil de LinkedIn',
    placeholder: 'enlace de tu perfil',
    hint: 'Pega el enlace de tu perfil o de tu empresa.',
    pageOnly: true,
  },
  {
    id: 'pinterest',
    label: 'Pinterest',
    field: 'Tu usuario de Pinterest',
    placeholder: '@tu.usuario',
    hint: 'También puedes pegar el enlace de tu perfil.',
    pageOnly: true,
  },
  {
    id: 'link',
    label: 'Otro enlace',
    field: 'Enlace',
    placeholder: 'tupagina.com',
    hint: 'Cualquier página: menú, tienda, reseñas de Google, Linktree, YouTube…',
  },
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

/** Si es un enlace de uno de esos sitios, lo devuelve listo (https). */
function siteLink(input: string, hosts: string[]): string | null {
  if (!/[./]/.test(input) || /^@/.test(input)) return null;
  const url = normalizeDestination(input);
  if (!url) return null;
  const host = new URL(url).hostname.replace(/^(www|m)\./, '');
  return hosts.some((h) => host === h || host.endsWith(`.${h}`)) ? url.replace(/^http:/, 'https:') : null;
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
      if (!n)
        return {
          error: 'Escribe tu número de WhatsApp a 10 dígitos, por ejemplo 55 1234 5678.',
        };
      const msg = d.message.trim();
      return {
        url: `https://wa.me/${n}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`,
      };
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
    case 'youtube': {
      const v = d.value.trim();
      const link = siteLink(v, ['youtube.com', 'youtu.be']);
      if (link) return { url: link };
      const u = extractUser(v.replace(/^@/, ''), []);
      return u ? { url: `https://www.youtube.com/@${u}` } : { error: 'Escribe tu @canal de YouTube o pega el enlace.' };
    }
    case 'linkedin': {
      const v = d.value.trim();
      const link = siteLink(v, ['linkedin.com']);
      if (link) return { url: link };
      const u = /^[a-z0-9-]{3,100}$/i.test(v.replace(/^@/, '')) ? v.replace(/^@/, '') : null;
      return u ? { url: `https://www.linkedin.com/in/${u}` } : { error: 'Pega el enlace de tu perfil de LinkedIn.' };
    }
    case 'pinterest': {
      const v = d.value.trim();
      const link = siteLink(v, ['pinterest.com', 'pinterest.com.mx', 'pin.it']);
      if (link) return { url: link };
      const u = extractUser(v, []);
      return u ? { url: `https://www.pinterest.com/${u}` } : { error: 'Escribe tu usuario de Pinterest, por ejemplo @tu.usuario' };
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
      return {
        kind: 'whatsapp',
        value: local,
        message: u.searchParams.get('text') ?? '',
      };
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

/* ───────────── Destino completo: un solo enlace o una página de enlaces ───────────── */

export type TargetKind = DestinationKind | 'page';
export type PageButtonDraft = { label: string; sub: string; draft: DestinationDraft };
export type PageDraft = {
  title: string;
  handle: string;
  bio: string;
  theme: PageTheme;
  colors: PageColors;
  mono: boolean;
  buttons: PageButtonDraft[];
  avatar: string | null;
  cover: string | null;
};
/** Lo que se edita en el formulario: kind 'page' usa `page`; los demás, value/message como siempre. */
export type TargetDraft = {
  kind: TargetKind;
  value: string;
  message: string;
  page: PageDraft;
};
export type Target = { destination: string; page: null } | { destination: null; page: LinkPage };

export const PAGE_KIND = {
  id: 'page' as const,
  label: 'Varios enlaces',
  hint: 'Al escanear se abre una mini página con varios botones: WhatsApp, Instagram, menú, ubicación…',
};

/** Nombre que lleva el botón si la persona no escribe otro. */
export const DEFAULT_LABEL: Record<DestinationKind, string> = {
  whatsapp: 'Escríbeme por WhatsApp',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  facebook: 'Facebook',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  pinterest: 'Pinterest',
  link: 'Ver página',
};

export const emptyButton = (kind: DestinationKind = 'whatsapp'): PageButtonDraft => ({ label: '', sub: '', draft: { kind, value: '', message: '' } });
export const emptyPage = (): PageDraft => ({
  title: '',
  handle: '',
  bio: '',
  theme: 'limpio',
  colors: {},
  mono: false,
  buttons: [emptyButton('whatsapp'), emptyButton('instagram')],
  avatar: null,
  cover: null,
});

/** Convierte el formulario en lo que se guarda: { destination } o { page }. */
export function buildTarget(t: TargetDraft): Target | { error: string } {
  if (t.kind !== 'page') {
    const r = buildDestination({
      kind: t.kind,
      value: t.value,
      message: t.message,
    });
    return 'error' in r ? r : { destination: r.url, page: null };
  }
  const p = t.page;
  const title = p.title.trim();
  if (!title)
    return {
      error: 'Escribe el título de tu página (por ejemplo, el nombre de tu negocio).',
    };
  if (title.length > PAGE_LIMITS.title)
    return {
      error: `El título puede tener hasta ${PAGE_LIMITS.title} letras.`,
    };
  if (p.handle.trim().length > PAGE_LIMITS.handle)
    return {
      error: `La línea debajo del nombre puede tener hasta ${PAGE_LIMITS.handle} letras.`,
    };
  if (p.bio.trim().length > PAGE_LIMITS.bio)
    return {
      error: `La descripción puede tener hasta ${PAGE_LIMITS.bio} letras.`,
    };
  const filled = p.buttons.filter((b) => b.draft.value.trim());
  if (!filled.length) return { error: 'Agrega al menos un botón con su enlace.' };
  if (filled.length > PAGE_LIMITS.buttons) return { error: `Puedes poner hasta ${PAGE_LIMITS.buttons} botones.` };
  const buttons: LinkPage['buttons'] = [];
  for (const [i, b] of filled.entries()) {
    const r = buildDestination(b.draft);
    if ('error' in r) return { error: `Botón ${i + 1}: ${r.error}` };
    const label = b.label.trim() || DEFAULT_LABEL[b.draft.kind];
    if (label.length > PAGE_LIMITS.label)
      return {
        error: `Botón ${i + 1}: el texto puede tener hasta ${PAGE_LIMITS.label} letras.`,
      };
    const sub = b.sub.trim();
    if (sub.length > PAGE_LIMITS.sub)
      return {
        error: `Botón ${i + 1}: el texto pequeño puede tener hasta ${PAGE_LIMITS.sub} letras.`,
      };
    buttons.push({ label, sub, url: r.url, kind: b.draft.kind });
  }
  const page = cleanPage({
    title,
    handle: p.handle.trim(),
    bio: p.bio.trim(),
    theme: p.theme,
    colors: p.colors,
    mono: p.mono,
    buttons,
    avatar: p.avatar,
    cover: p.cover,
  });
  return page ? { destination: null, page } : { error: 'Revisa los datos de tu página.' };
}

/** Lee lo guardado para precargar el formulario. */
export function parseTarget(destination: string | null, saved: LinkPage | null): TargetDraft {
  // cleanPage también traduce los colores de la primera versión (azul, negro…) a los diseños nuevos.
  const page = saved ? (cleanPage(saved) ?? saved) : null;
  if (page) {
    return {
      kind: 'page',
      value: '',
      message: '',
      page: {
        title: page.title,
        handle: page.handle ?? '',
        bio: page.bio ?? '',
        theme: page.theme,
        colors: page.colors ?? {},
        mono: page.mono ?? false,
        avatar: page.avatar ?? null,
        cover: page.cover ?? null,
        buttons: page.buttons.map((b) => {
          const draft = parseDestination(b.url);
          // Si el enlace parece de otro tipo (ej. un "link" que en realidad es wa.me), respetamos el que eligió.
          return {
            label: b.label === DEFAULT_LABEL[b.kind] ? '' : b.label,
            sub: b.sub ?? '',
            draft: draft.kind === b.kind ? draft : { kind: b.kind, value: b.url, message: '' },
          };
        }),
      },
    };
  }
  return { ...parseDestination(destination), page: emptyPage() };
}

/** Texto corto: "WhatsApp 55 1234 5678" o "Página «Tacos Paco» con 3 botones". */
export function describeTarget(destination: string | null, page: LinkPage | null): string {
  if (page) return `Página «${page.title}» con ${page.buttons.length} ${page.buttons.length === 1 ? 'botón' : 'botones'}`;
  return describeDestination(destination);
}

/** ¿Ya tiene a dónde llevar? */
export const hasTarget = (l: { destination: string | null; page?: LinkPage | null }) => Boolean(l.destination || l.page);
