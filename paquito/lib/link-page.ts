// Página de enlaces: al escanear el QR se abre una mini página con varios botones
// (WhatsApp, Instagram, menú…). Se guarda en links.page; la base de datos la valida (link_page_valid).
// Este archivo la valida también aquí y la dibuja como HTML simple, sin JavaScript.
import { SITE } from './site';

export type PageButtonKind = 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'link';
export type PageButton = { label: string; url: string; kind: PageButtonKind };
export type PageTheme = 'azul' | 'negro' | 'claro' | 'amarillo';
export type LinkPage = {
  title: string;
  bio?: string;
  theme: PageTheme;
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
  bio: 160,
  label: 40,
  buttons: 8,
} as const;

export const THEMES: {
  id: PageTheme;
  label: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  btn: string;
  btnText: string;
}[] = [
  {
    id: 'azul',
    label: 'Azul',
    bg: '#1565d8',
    card: '#ffffff',
    text: '#ffffff',
    muted: 'rgba(255,255,255,.82)',
    btn: '#ffffff',
    btnText: '#0d3f8f',
  },
  {
    id: 'negro',
    label: 'Negro',
    bg: '#121417',
    card: '#1e2126',
    text: '#ffffff',
    muted: 'rgba(255,255,255,.7)',
    btn: '#ffd23f',
    btnText: '#121417',
  },
  {
    id: 'claro',
    label: 'Claro',
    bg: '#f7f7f4',
    card: '#ffffff',
    text: '#16181d',
    muted: '#5b6070',
    btn: '#16181d',
    btnText: '#ffffff',
  },
  {
    id: 'amarillo',
    label: 'Amarillo',
    bg: '#ffd23f',
    card: '#ffffff',
    text: '#16181d',
    muted: '#4a4a3a',
    btn: '#16181d',
    btnText: '#ffd23f',
  },
];

const KINDS: PageButtonKind[] = ['whatsapp', 'instagram', 'tiktok', 'facebook', 'link'];
const URL_RE = /^https?:\/\/\S+$/i;

/** Igual que link_page_valid en la base de datos: devuelve la página limpia o null. */
export function cleanPage(input: unknown): LinkPage | null {
  if (!input || typeof input !== 'object') return null;
  const p = input as Record<string, unknown>;
  const title = typeof p.title === 'string' ? p.title.trim() : '';
  const bio = typeof p.bio === 'string' ? p.bio.trim() : '';
  const theme = THEMES.some((t) => t.id === p.theme) ? (p.theme as PageTheme) : 'azul';
  if (!title || title.length > PAGE_LIMITS.title || bio.length > PAGE_LIMITS.bio || !Array.isArray(p.buttons)) return null;
  const buttons: PageButton[] = [];
  for (const raw of p.buttons) {
    if (!raw || typeof raw !== 'object') return null;
    const b = raw as Record<string, unknown>;
    const label = typeof b.label === 'string' ? b.label.trim() : '';
    const url = typeof b.url === 'string' ? b.url.trim() : '';
    const kind = KINDS.includes(b.kind as PageButtonKind) ? (b.kind as PageButtonKind) : 'link';
    if (!label || label.length > PAGE_LIMITS.label || !URL_RE.test(url) || url.length > 2048) return null;
    buttons.push({ label, url, kind });
  }
  if (buttons.length < 1 || buttons.length > PAGE_LIMITS.buttons) return null;
  const page: LinkPage = { title, theme, buttons };
  if (bio) page.bio = bio;
  for (const k of ['avatar', 'cover'] as const) {
    const v = p[k];
    if (v == null || v === '') continue;
    if (typeof v !== 'string' || !IMAGE_PATH_RE.test(v)) return null;
    page[k] = v;
  }
  return page;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ICONS: Record<PageButtonKind, string> = {
  instagram:
    '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.3" fill="currentColor"/>',
  tiktok:
    '<path fill="currentColor" d="M16.6 3c.4 2.3 1.9 3.9 4.2 4.1v3.2c-1.6 0-3-.5-4.2-1.3v6.2c0 3.4-2.6 5.8-5.9 5.8A5.8 5.8 0 0 1 4.9 15c0-3.5 3-6.1 6.6-5.7v3.3c-1.6-.4-3.3.7-3.3 2.4 0 1.4 1.1 2.5 2.5 2.5 1.6 0 2.6-1.1 2.6-2.9V3h3.3Z"/>',
  facebook:
    '<path fill="currentColor" d="M13.6 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.5 1.5-1.5h1.5V4.6c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.3H8.2v3h2.5V21h2.9Z"/>',
  whatsapp:
    '<path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" d="M4.2 19.8l1.1-3.9A8.4 8.4 0 1 1 8.4 19l-4.2.8Z"/><path fill="currentColor" d="M9.3 7.9c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c-.1.1-.2.3 0 .5.6 1 1.4 1.8 2.5 2.3.2.1.4.1.5-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.4 0 .5-.2 1.1-.6 1.4-.5.4-1.2.6-1.9.5-1.5-.3-2.9-1.1-4-2.2-1-1-1.8-2.2-2-3.6-.1-.8.2-1.5.7-2.1Z"/>',
  link: '<path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12h13m-5-6 6 6-6 6"/>',
};

/**
 * HTML completo de la página de enlaces. Todo el texto va escapado y no lleva JavaScript.
 * withBrand: muestra "Hecho por Paquito life 3D" (se oculta en dominios propios: ahí se ve solo la marca del cliente).
 */
export function renderLinkPage(page: LinkPage, { withBrand = true } = {}): string {
  const t = THEMES.find((x) => x.id === page.theme) ?? THEMES[0];
  const initial = esc([...page.title.trim()][0]?.toUpperCase() ?? '•');
  const avatar = page.avatar
    ? `<img class="av av--img" src="${esc(imageUrl(page.avatar))}" alt="" width="96" height="96">`
    : `<div class="av" aria-hidden="true">${initial}</div>`;
  const cover = page.cover ? `<div class="cv"><img src="${esc(imageUrl(page.cover))}" alt="" width="1200" height="400"></div>` : '';
  const buttons = page.buttons
    .map(
      (b) =>
        `<a class="b" href="${esc(b.url)}" rel="noopener noreferrer"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">${ICONS[b.kind]}</svg><span>${esc(b.label)}</span></a>`,
    )
    .join('');
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(page.title)}</title>
<style>
*{box-sizing:border-box;margin:0}
body{min-height:100svh;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:${t.bg};color:${t.text};display:flex;justify-content:center;padding:28px 18px 32px}
main{width:100%;max-width:440px;display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center}
.av{width:96px;height:96px;border-radius:50%;background:${t.btn};color:${t.btnText};display:grid;place-items:center;font-size:2.6rem;font-weight:800;border:4px solid ${t.bg};flex:none}
.av--img{object-fit:cover;background:#fff}
.cv{width:100%;aspect-ratio:3/1;border-radius:20px;overflow:hidden;background:rgba(0,0,0,.12)}
.cv img{width:100%;height:100%;object-fit:cover;display:block}
.cv+.av{margin-top:-62px}
h1{font-size:1.6rem;line-height:1.2;word-break:break-word}
p{color:${t.muted};line-height:1.45;word-break:break-word}
nav{width:100%;display:grid;gap:12px;margin-top:10px}
.b{display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;padding:12px 18px;border-radius:16px;background:${t.btn};color:${t.btnText};font-weight:700;font-size:1.05rem;text-decoration:none;box-shadow:0 4px 0 rgba(0,0,0,.18)}
.b:active{transform:translateY(2px);box-shadow:0 2px 0 rgba(0,0,0,.18)}
.b span{word-break:break-word}
footer{margin-top:auto;padding-top:28px;font-size:.8rem}
footer a{color:${t.muted}}
</style></head>
<body><main>
${cover}
${avatar}
<h1>${esc(page.title)}</h1>
${page.bio ? `<p>${esc(page.bio)}</p>` : ''}
<nav>${buttons}</nav>
${withBrand ? `<footer><a href="${SITE.url}" rel="noopener">Hecho por ${esc(SITE.name)}</a></footer>` : ''}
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
export function linkPageResponse(page: LinkPage, opts?: { withBrand?: boolean }) {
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
