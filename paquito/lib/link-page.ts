// Página de enlaces: al escanear el QR se abre una mini página con varios botones
// (WhatsApp, Instagram, menú…). Se guarda en links.page; la base de datos la valida (link_page_valid).
// Este archivo la valida también aquí y la dibuja como HTML simple, sin JavaScript.
// Hay 7 diseños (plata, limpio, divertido, dorado, acuarela, neón, cristal); en cada uno
// la persona puede cambiar el color de fondo y el de los detalles sin perder el estilo.
import { SITE, waLink } from './site';

export type PageButtonKind = 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'youtube' | 'linkedin' | 'pinterest' | 'link';
export type PageButton = { label: string; sub?: string; url: string; kind: PageButtonKind };
export type PageTheme = 'plata' | 'limpio' | 'pop' | 'dorado' | 'acuarela' | 'neon' | 'cristal';
export type PageColors = { bg?: string; accent?: string };
export type LinkPage = {
  title: string;
  handle?: string;
  bio?: string;
  theme: PageTheme;
  colors?: PageColors;
  /** Todos los botones del color de detalles en vez del color de cada red. */
  mono?: boolean;
  buttons: PageButton[];
  avatar?: string;
  cover?: string;
};

/** Fotos (logo y portada): se guardan en Supabase Storage, carpeta pública "link-images". Aquí solo va la ruta. */
export const IMAGE_BUCKET = 'link-images';
export const IMAGE_PATH_RE = /^(k|u)\/[0-9a-f-]{36}\/[a-z0-9]{16}\.(webp|jpg)$/;
export const imageUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/${IMAGE_BUCKET}/${path}`;

export const PAGE_LIMITS = {
  title: 60,
  handle: 40,
  bio: 160,
  label: 40,
  sub: 40,
  buttons: 8,
} as const;

export const HEX_RE = /^#[0-9a-f]{6}$/i;

type Swatch = [color: string, text: string];
export type ThemeDef = {
  id: PageTheme;
  label: string;
  /** Color de fondo y de detalles de fábrica. */
  bg: string;
  accent: string;
  /** Si los botones usan el color de cada red (se puede cambiar a un solo color). */
  brandable: boolean;
  palette: Partial<Record<PageButtonKind, Swatch>>;
  css: string;
};

const BRAND: Partial<Record<PageButtonKind, Swatch>> = {
  whatsapp: ['#25d366', '#ffffff'],
  instagram: ['#e1306c', '#ffffff'],
  tiktok: ['#111111', '#ffffff'],
  facebook: ['#1877f2', '#ffffff'],
  youtube: ['#ff0000', '#ffffff'],
  linkedin: ['#0a66c2', '#ffffff'],
  pinterest: ['#e60023', '#ffffff'],
};

/* Mezcla de color en CSS (navegadores de 2023 en adelante). */
const mix = (a: string, pct: number, b: string) => `color-mix(in srgb,${a} ${pct}%,${b})`;

export const THEMES: ThemeDef[] = [
  {
    id: 'plata',
    label: 'Plata',
    bg: '#0b0b0d',
    accent: '#d4d8de',
    brandable: false,
    palette: {},
    css: `
body{--metal:linear-gradient(135deg,#fff 0%,var(--ac) 22%,${mix('var(--ac)', 40, '#000')} 50%,var(--ac) 78%,#fff 100%);
background:radial-gradient(1.2px 1.2px at 12% 18%,#fffc 50%,#0000 51%) 0 0/190px 210px,radial-gradient(1px 1px at 64% 42%,#fff9 50%,#0000 51%) 0 0/150px 170px,radial-gradient(1.6px 1.6px at 82% 76%,#fffd 50%,#0000 51%) 0 0/260px 240px,radial-gradient(ellipse at 50% 0%,${mix('var(--ac)', 16, 'var(--bg)')},var(--bg) 65%);background-color:var(--bg)}
.cv{border:2px solid ${mix('var(--ac)', 60, 'transparent')}}
.av{padding:7px;background:var(--metal);box-shadow:0 0 34px ${mix('var(--ac)', 38, 'transparent')}}
.avi{background:radial-gradient(circle at 50% 30%,#2a2c30,#0a0a0b);color:var(--ac)}
h1{text-transform:uppercase;font-weight:900;font-size:2.15rem;letter-spacing:.02em;background:linear-gradient(180deg,#fff 0%,var(--ac) 42%,${mix('var(--ac)', 38, '#000')} 54%,#fff 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.hd{font-weight:800}
.bio{text-transform:uppercase;letter-spacing:.07em;font-size:.84rem}
.b{border-radius:999px;border:3px solid #0000;background:linear-gradient(180deg,#2d2f34,#0c0d0f 60%) padding-box,var(--metal) border-box;color:#fff;box-shadow:0 0 18px ${mix('var(--ac)', 26, 'transparent')},inset 0 12px 16px #ffffff12}
.ic{color:#fff}.tx small{color:#d8dbe0}.ch{color:#fff}`,
  },
  {
    id: 'limpio',
    label: 'Limpio',
    bg: '#eef2f7',
    accent: '#2563eb',
    brandable: true,
    palette: BRAND,
    css: `
body{background:linear-gradient(180deg,var(--bg),${mix('var(--bg)', 45, '#fff')})}
.av{padding:5px;background:#fff;box-shadow:0 8px 26px #0000001f}
.avi{background:${mix('var(--ac)', 16, '#fff')};color:var(--ac)}
h1{font-weight:800}
.b{background:#fff;color:#16181d;border:1px solid #dde2ea;border-radius:16px;box-shadow:0 4px 14px #141e320f}
.ic{border-radius:12px;background:var(--g,var(--c));color:var(--o)}
.tx small{color:#5b6372;opacity:1}.ch{color:#9aa3b2}`,
  },
  {
    id: 'pop',
    label: 'Divertido',
    bg: '#ffb321',
    accent: '#ffd23f',
    brandable: true,
    palette: {
      whatsapp: ['#3be14b', '#ffffff'],
      instagram: ['#ff2a9d', '#ffffff'],
      tiktok: ['#22e3dc', '#ffffff'],
      facebook: ['#2d6cf0', '#ffffff'],
      youtube: ['#ff3b2f', '#ffffff'],
      linkedin: ['#0a8fd6', '#ffffff'],
      pinterest: ['#e60023', '#ffffff'],
    },
    css: `
body{background:repeating-conic-gradient(var(--bg) 0 25%,${mix('var(--bg)', 70, '#fff')} 0 50%) 0 0/64px 64px}
body{position:relative}body::before,body::after{content:"✦";position:absolute;color:#fff;-webkit-text-stroke:2px #111;font-size:34px;pointer-events:none}
body::before{top:22px;left:18px}body::after{content:"✦ ✧";bottom:22px;right:18px;font-size:28px}
.cv{border:3px solid #111;box-shadow:6px 6px 0 #111;border-radius:16px}
.av{padding:7px;background:var(--ac);border:4px solid #111;box-shadow:6px 6px 0 #111}
.avi{background:#fff6e2;color:#111;border:3px solid #111}
h1{font-weight:900;font-size:2.2rem;text-transform:uppercase;color:#fff;-webkit-text-stroke:7px #111;paint-order:stroke fill}
.hd{font-weight:800}.bio{color:var(--fg);font-weight:600}
.b{justify-content:center;background:var(--c);color:var(--o);border:3px solid #111;border-radius:14px;box-shadow:6px 6px 0 #111}
.b:active{transform:translate(4px,4px);box-shadow:2px 2px 0 #111}
.tx{flex:0 1 auto;text-align:center}
.tx b,.tx small{color:#fff;-webkit-text-stroke:4px #111;paint-order:stroke fill;opacity:1}
.tx b{font-size:1.18rem;font-weight:900}.tx small{-webkit-text-stroke-width:2.5px;font-weight:800;font-size:.9rem;letter-spacing:.02em}
.ic{width:32px;color:#fff;filter:drop-shadow(1.5px 1.5px 0 #111) drop-shadow(-1px -1px 0 #111)}
.ch{display:none}`,
  },
  {
    id: 'dorado',
    label: 'Dorado',
    bg: '#0d0d0e',
    accent: '#c9a35a',
    brandable: false,
    palette: {},
    css: `
body{--gold:linear-gradient(180deg,${mix('var(--ac)', 55, '#fff')},var(--ac) 50%,${mix('var(--ac)', 62, '#000')});
background:linear-gradient(118deg,#0000 30%,${mix('var(--ac)', 45, 'transparent')} 30.1%,#0000 30.3%),linear-gradient(64deg,#0000 80%,${mix('var(--ac)', 40, 'transparent')} 80.1%,#0000 80.3%),linear-gradient(150deg,#0000 88%,${mix('var(--ac)', 40, 'transparent')} 88.1%,#0000 88.3%),radial-gradient(ellipse at 50% 15%,${mix('var(--bg)', 88, '#fff')},var(--bg) 70%);background-color:var(--bg)}
.cv{border:1px solid ${mix('var(--ac)', 75, 'transparent')};border-radius:12px}
.av{padding:3px;background:var(--gold);box-shadow:0 0 0 7px var(--bg),0 0 0 8.5px ${mix('var(--ac)', 70, 'transparent')},0 0 40px ${mix('var(--ac)', 30, 'transparent')}}
.avi{background:#111;color:var(--ac);font-family:Georgia,"Times New Roman",serif}
h1{font-family:"Times New Roman",Georgia,serif;text-transform:uppercase;font-size:2.25rem;letter-spacing:.05em;font-weight:700;background:var(--gold);-webkit-background-clip:text;background-clip:text;color:transparent}
.hd,.bio{color:${mix('var(--ac)', 75, 'var(--fg)')}}
.b{border-radius:12px;background:linear-gradient(180deg,#1b1b1c,#0d0d0e);border:1px solid ${mix('var(--ac)', 75, 'transparent')};color:#fff;box-shadow:inset 0 1px 0 ${mix('var(--ac)', 70, 'transparent')},0 -2px 14px -6px var(--ac)}
.ic{color:var(--ac)}.tx small{color:var(--ac);opacity:.9}.ch{display:none}`,
  },
  {
    id: 'acuarela',
    label: 'Acuarela',
    bg: '#f8f2e8',
    accent: '#b8543c',
    brandable: true,
    palette: {
      whatsapp: ['#cfe6d6', '#2f5d43'],
      instagram: ['#e8957a', '#ffffff'],
      tiktok: ['#dcc7ad', '#3f3024'],
      facebook: ['#4f7088', '#ffffff'],
      youtube: ['#c4573f', '#ffffff'],
      linkedin: ['#6f8fa6', '#ffffff'],
      pinterest: ['#b9533f', '#ffffff'],
    },
    css: `
body{background:radial-gradient(circle at 100% 0%,${mix('var(--ac)', 50, 'transparent')} 0 70px,#0000 150px),radial-gradient(circle at 90% 15%,#7a8c6e88 0 40px,#0000 90px),radial-gradient(circle at 0% 100%,${mix('var(--ac)', 45, 'transparent')} 0 80px,#0000 160px),radial-gradient(circle at 10% 86%,#d6a04888 0 26px,#0000 70px);background-color:var(--bg)}
.av{padding:9px;background:${mix('var(--ac)', 14, 'var(--bg)')};border-radius:46% 54% 50% 50%/52% 46% 54% 48%}
.avi{background:${mix('var(--ac)', 8, '#fff')};color:var(--ac);border:4px solid #fff;font-family:Georgia,serif}
h1{font-family:Georgia,"Times New Roman",serif;color:var(--ac);font-size:2.2rem;font-weight:700}
.b{border-radius:999px;background:var(--c);color:var(--o);box-shadow:0 6px 14px #5a3c281f;padding-left:24px}
.tx b{font-weight:600}.ch{display:none}`,
  },
  {
    id: 'neon',
    label: 'Neón',
    bg: '#0b0f17',
    accent: '#3fe0e8',
    brandable: true,
    palette: {
      whatsapp: ['#2ee66b', '#ffffff'],
      instagram: ['#c35cff', '#ffffff'],
      tiktok: ['#22f0e6', '#ffffff'],
      facebook: ['#2f80ff', '#ffffff'],
      youtube: ['#ff2d55', '#ffffff'],
      linkedin: ['#2f80ff', '#ffffff'],
      pinterest: ['#ff2d55', '#ffffff'],
    },
    css: `
body{background:linear-gradient(${mix('var(--ac)', 10, 'transparent')} 1px,#0000 1px) 0 0/44px 44px,linear-gradient(90deg,${mix('var(--ac)', 10, 'transparent')} 1px,#0000 1px) 0 0/44px 44px,radial-gradient(ellipse at 50% 0%,${mix('var(--ac)', 14, 'var(--bg)')},var(--bg) 70%);background-color:var(--bg)}
.cv{border:2px solid var(--ac);box-shadow:0 0 16px ${mix('var(--ac)', 60, 'transparent')}}
.av{padding:4px;background:linear-gradient(135deg,var(--ac),#b44dff);box-shadow:0 0 26px ${mix('var(--ac)', 60, 'transparent')}}
.avi{background:${mix('var(--bg)', 93, '#fff')};color:var(--ac)}
h1{font-weight:800;letter-spacing:.02em}
.hd{color:var(--ac)}
.b{justify-content:center;border-radius:999px;background:${mix('var(--bg)', 92, '#fff')};border:2px solid var(--c);color:var(--fg);box-shadow:0 0 14px ${mix('var(--c)', 70, 'transparent')},inset 0 0 12px ${mix('var(--c)', 35, 'transparent')}}
.tx{flex:0 1 auto;text-align:center}
.ic{width:32px;color:var(--c);filter:drop-shadow(0 0 6px var(--c))}.ch{display:none}`,
  },
  {
    id: 'cristal',
    label: 'Cristal',
    bg: '#f9dfe6',
    accent: '#ddd7f4',
    brandable: true,
    palette: BRAND,
    css: `
body{background:radial-gradient(circle at 88% 8%,#ffffff8c 0 110px,#0000 250px),radial-gradient(circle at 0% 78%,#ffffff66 0 90px,#0000 230px),linear-gradient(160deg,var(--bg),var(--ac));background-attachment:fixed}
.cv{border:1.5px solid #ffffffd9}
.av{padding:6px;background:#ffffff80;box-shadow:0 0 0 1.5px #ffffffe6,0 12px 30px #50407826}
.avi{background:linear-gradient(135deg,#ffffffcc,#ffffff66);color:#5a4b7a}
h1{font-weight:800}
.b{border-radius:999px;background:#ffffff73;border:1.5px solid #ffffffd9;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#16181d;box-shadow:0 8px 24px #5040781f}
.ic{border-radius:14px;background:var(--g,var(--c));color:var(--o)}
.tx small{color:#5b6070;opacity:1}.ch{display:none}`,
  },
];

/** Temas de la primera versión: se leen como uno de los nuevos. */
const LEGACY: Record<string, { theme: PageTheme; colors?: PageColors }> = {
  azul: { theme: 'limpio', colors: { bg: '#1565d8' } },
  negro: { theme: 'neon' },
  claro: { theme: 'limpio' },
  amarillo: { theme: 'pop' },
};

export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[1];

const KINDS: PageButtonKind[] = ['whatsapp', 'instagram', 'tiktok', 'facebook', 'youtube', 'linkedin', 'pinterest', 'link'];
const URL_RE = /^https?:\/\/\S+$/i;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Igual que link_page_valid en la base de datos: devuelve la página limpia o null. */
export function cleanPage(input: unknown): LinkPage | null {
  if (!input || typeof input !== 'object') return null;
  const p = input as Record<string, unknown>;
  const title = str(p.title);
  const bio = str(p.bio);
  const handle = str(p.handle);
  let theme: PageTheme = 'limpio';
  let legacyColors: PageColors | undefined;
  if (THEMES.some((t) => t.id === p.theme)) theme = p.theme as PageTheme;
  else if (typeof p.theme === 'string' && LEGACY[p.theme]) ({ theme, colors: legacyColors } = LEGACY[p.theme]);
  if (!title || title.length > PAGE_LIMITS.title || bio.length > PAGE_LIMITS.bio || handle.length > PAGE_LIMITS.handle || !Array.isArray(p.buttons))
    return null;
  const buttons: PageButton[] = [];
  for (const raw of p.buttons) {
    if (!raw || typeof raw !== 'object') return null;
    const b = raw as Record<string, unknown>;
    const label = str(b.label);
    const sub = str(b.sub);
    const url = str(b.url);
    const kind = KINDS.includes(b.kind as PageButtonKind) ? (b.kind as PageButtonKind) : 'link';
    if (!label || label.length > PAGE_LIMITS.label || sub.length > PAGE_LIMITS.sub || !URL_RE.test(url) || url.length > 2048) return null;
    buttons.push(sub ? { label, sub, url, kind } : { label, url, kind });
  }
  if (buttons.length < 1 || buttons.length > PAGE_LIMITS.buttons) return null;
  const page: LinkPage = { title, theme, buttons };
  if (handle) page.handle = handle;
  if (bio) page.bio = bio;
  const rawColors = (p.colors && typeof p.colors === 'object' ? p.colors : legacyColors) as Record<string, unknown> | undefined;
  if (rawColors) {
    const colors: PageColors = {};
    for (const k of ['bg', 'accent'] as const) {
      const v = rawColors[k];
      if (v == null || v === '') continue;
      if (typeof v !== 'string' || !HEX_RE.test(v)) return null;
      colors[k] = v.toLowerCase();
    }
    if (colors.bg || colors.accent) page.colors = colors;
  }
  if (p.mono === true) page.mono = true;
  for (const k of ['avatar', 'cover'] as const) {
    const v = p[k];
    if (v == null || v === '') continue;
    if (typeof v !== 'string' || !IMAGE_PATH_RE.test(v)) return null;
    page[k] = v;
  }
  return page;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** ¿Este color es claro? (para elegir letra negra o blanca encima). */
export function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return l > 0.36;
}

function mixHex(a: string, b: string) {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round((((x >> s) & 255) + ((y >> s) & 255)) / 2);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

const ICONS: Record<PageButtonKind, string> = {
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/>',
  tiktok:
    '<path fill="currentColor" d="M16.6 3c.4 2.3 1.9 3.9 4.2 4.1v3.2c-1.6 0-3-.5-4.2-1.3v6.2c0 3.4-2.6 5.8-5.9 5.8A5.8 5.8 0 0 1 4.9 15c0-3.5 3-6.1 6.6-5.7v3.3c-1.6-.4-3.3.7-3.3 2.4 0 1.4 1.1 2.5 2.5 2.5 1.6 0 2.6-1.1 2.6-2.9V3h3.3Z"/>',
  facebook:
    '<path fill="currentColor" d="M13.6 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.5 1.5-1.5h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.3H8.2v3h2.5V21h2.9Z"/>',
  whatsapp:
    '<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M4.2 19.8l1.1-3.9A8.4 8.4 0 1 1 8.4 19l-4.2.8Z"/><path fill="currentColor" d="M9.3 7.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.6 1 1.4 1.8 2.5 2.3.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.4 0 .5-.2 1.1-.6 1.4-.5.4-1.2.6-1.9.5-1.5-.3-2.9-1.1-4-2.2-1-1-1.8-2.2-2-3.6-.1-.8.2-1.5.7-2.1Z"/>',
  youtube:
    '<rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path fill="currentColor" d="M10 9v6l5.2-3L10 9Z"/>',
  linkedin:
    '<path fill="currentColor" d="M4.5 9h3v10.5h-3V9Zm1.5-5a1.75 1.75 0 1 1 0 3.5A1.75 1.75 0 0 1 6 4Zm3.6 5h2.9v1.5c.4-.8 1.5-1.7 3.1-1.7 3.2 0 3.9 2.1 3.9 4.9v5.8h-3v-5.1c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7v5.2h-3V9Z"/>',
  pinterest:
    '<path fill="currentColor" d="M12 2.5a9.5 9.5 0 0 0-3.5 18.3c-.1-.8-.2-2 0-2.8l1.2-5.1s-.3-.6-.3-1.5c0-1.4.8-2.5 1.8-2.5.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.2-1.9 3.2-4.7 0-2.4-1.8-4.1-4.3-4.1-2.9 0-4.6 2.2-4.6 4.4 0 .9.3 1.8.8 2.3.1.1.1.2.1.3l-.3 1.2c0 .2-.2.3-.4.2-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8A9.5 9.5 0 1 0 12 2.5Z"/>',
  link: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
};
const CHEVRON =
  '<svg class="ch" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m9 5 7 7-7 7"/></svg>';

/** Colores que usa la página: los del tema o los que eligió la persona. */
export function pageColors(page: Pick<LinkPage, 'theme' | 'colors'>) {
  const t = themeById(page.theme);
  return { bg: page.colors?.bg ?? t.bg, accent: page.colors?.accent ?? t.accent };
}

/**
 * HTML completo de la página de enlaces. Todo el texto va escapado y no lleva JavaScript.
 * withBrand: muestra "Hecho por Paquito life 3D" (se oculta en dominios propios: ahí se ve solo la marca del cliente).
 * preview: para la vista previa del editor (los botones no llevan a ningún lado).
 */
export function renderLinkPage(
  page: LinkPage,
  {
    withBrand = true,
    preview = false,
    reportCode = '',
    clickBase = '',
  }: { withBrand?: boolean; preview?: boolean; reportCode?: string; clickBase?: string } = {},
): string {
  const t = themeById(page.theme);
  const { bg, accent } = pageColors(page);
  // En Cristal el fondo es una mezcla del color de fondo y el de detalles.
  const surface = t.id === 'cristal' ? mixHex(bg, accent) : bg;
  const light = isLight(surface);
  const fg = light ? '#16181d' : '#ffffff';
  const mu = light ? '#4f5565' : 'rgba(255,255,255,.76)';
  const onAccent = isLight(accent) ? '#16181d' : '#ffffff';
  const kindCss =
    t.brandable && !page.mono
      ? Object.entries(t.palette)
          .map(([k, [c, o]]) => `.k-${k}{--c:${c};--o:${o}}`)
          .join('') + (t.palette === BRAND ? '.k-instagram{--g:linear-gradient(45deg,#f9ce34,#ee2a7b 50%,#6228d7)}' : '')
      : '';
  const initial = esc([...page.title.trim()][0]?.toUpperCase() ?? '•');
  const avatar = `<div class="av"><div class="avi">${
    page.avatar ? `<img src="${esc(imageUrl(page.avatar))}" alt="" width="112" height="112">` : `<span aria-hidden="true">${initial}</span>`
  }</div></div>`;
  // La portada siempre ocupa su lugar detrás del logo; sin foto se ve un degradado del color del diseño.
  const cover = page.cover
    ? `<div class="cv"><img src="${esc(imageUrl(page.cover))}" alt="" width="1200" height="400"></div>`
    : '<div class="cv cv--empty" aria-hidden="true"></div>';
  const buttons = page.buttons
    .map(
      (b, i) =>
        // Con clickBase el botón pasa por /…/b/<número> para contar el toque; ahí mismo se manda al destino guardado.
        `<a class="b k-${b.kind}"${preview ? '' : ` href="${esc(clickBase ? `${clickBase}/${i}` : b.url)}" rel="noopener noreferrer"`}><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">${
          ICONS[b.kind]
        }</svg></span><span class="tx"><b>${esc(b.label)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</span>${CHEVRON}</a>`,
    )
    .join('');
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="theme-color" content="${bg}"><title>${esc(page.title)}</title>
<style>
*{box-sizing:border-box;margin:0}
html{background:${bg}}
body{--bg:${bg};--ac:${accent};--fg:${fg};--mu:${mu};--c:var(--ac);--o:${onAccent};min-height:100svh;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--fg);display:flex;justify-content:center;padding:32px 18px 26px}
main{position:relative;width:100%;max-width:440px;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.cv{width:100%;aspect-ratio:3/1;border-radius:20px;overflow:hidden;background:#0000001f}
.cv--empty{background:linear-gradient(135deg,${mix('var(--ac)', 55, 'var(--bg)')},${mix('var(--ac)', 18, 'var(--bg)')} 60%,${mix('var(--ac)', 35, 'var(--bg)')})}
.cv img{width:100%;height:100%;object-fit:cover;display:block}
.cv+.av{margin-top:-64px}
.av{width:120px;height:120px;border-radius:50%;flex:none;margin-bottom:8px}
.avi{width:100%;height:100%;border-radius:50%;overflow:hidden;display:grid;place-items:center;font-size:2.8rem;font-weight:800}
.avi img{width:100%;height:100%;object-fit:cover;display:block;background:#fff}
h1{font-size:1.9rem;line-height:1.15;word-break:break-word}
.hd{font-size:1.05rem;font-weight:700;opacity:.9;word-break:break-word}
.bio{color:var(--mu);line-height:1.45;word-break:break-word;margin-top:2px}
nav{width:100%;display:grid;gap:14px;margin-top:22px}
.b{display:flex;align-items:center;gap:14px;min-height:66px;padding:10px 18px 10px 12px;text-decoration:none;color:inherit;transition:transform .12s;cursor:pointer}
.b:active{transform:scale(.98)}
.ic{flex:none;width:46px;height:46px;display:grid;place-items:center}
.ic svg{width:26px;height:26px}
.tx{flex:1;min-width:0;display:flex;flex-direction:column;text-align:left;gap:1px}
.tx b{font-size:1.1rem;font-weight:700;word-break:break-word}
.tx small{font-size:.88rem;opacity:.78;word-break:break-word}
.ch{flex:none;width:20px;height:20px;opacity:.7}
footer{margin-top:auto;padding-top:34px;font-size:.78rem}
footer a{color:var(--mu)}
${t.css}
${kindCss}
</style></head>
<body><main>
${cover}
${avatar}
<h1>${esc(page.title)}</h1>
${page.handle ? `<p class="hd">${esc(page.handle)}</p>` : ''}
${page.bio ? `<p class="bio">${esc(page.bio)}</p>` : ''}
<nav>${buttons}</nav>
${
  withBrand
    ? `<footer><a${preview ? '' : ` href="${SITE.url}" rel="noopener"`}>Hecho por ${esc(SITE.name)}</a>${
        reportCode && !preview
          ? ` · <a href="${esc(waLink(`Hola ${SITE.name}, quiero reportar el QR ${reportCode}: lleva a algo sospechoso.`))}" rel="noopener noreferrer">Reportar</a>`
          : ''
      }</footer>`
    : ''
}
</main></body></html>`;
}

function imageOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').origin;
  } catch {
    return '';
  }
}

/** Respuesta HTTP con la página. Sin scripts ni recursos externos: la política de seguridad lo prohíbe todo menos el estilo. */
export function linkPageResponse(page: LinkPage, opts?: { withBrand?: boolean; reportCode?: string; clickBase?: string }) {
  return new Response(renderLinkPage(page, opts), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; img-src data: ${imageOrigin()}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
