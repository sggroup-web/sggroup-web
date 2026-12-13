import { type NextRequest } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase-server';
import { escHtml } from '@/lib/email';
import { SITE } from '@/lib/site';

// Darse de baja de los avisos por correo con el enlace del correo.
// GET muestra un botón (los filtros de correo abren los enlaces solos; así no se da de baja nadie sin querer).
// POST la aplica; también sirve para el botón «Cancelar suscripción» de Gmail (List-Unsubscribe-Post).
export const dynamic = 'force-dynamic';

const KINDS = { weekly: 'el resumen semanal', milestones: 'los avisos de logros', all: 'todos los avisos por correo' } as const;
type Kind = keyof typeof KINDS;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title: string, body: string, status = 200) {
  return new Response(
    `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escHtml(title)}</title>
<style>body{margin:0;font-family:system-ui,sans-serif;background:#f7f7f4;color:#1c1c1c;display:grid;place-items:center;min-height:100svh;padding:20px}main{background:#fff;border-radius:18px;padding:28px 24px;max-width:420px}h1{font-size:1.4rem;margin:0 0 12px}button{font:inherit;font-weight:700;background:#1567d8;color:#fff;border:0;border-radius:12px;padding:12px 20px;cursor:pointer}a{color:#1567d8}</style>
</head><body><main><h1>${escHtml(title)}</h1>${body}</main></body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      },
    },
  );
}

function params(request: NextRequest) {
  const t = request.nextUrl.searchParams.get('t') ?? '';
  const k = request.nextUrl.searchParams.get('tipo') ?? 'all';
  return { token: UUID.test(t) ? t : null, kind: (k in KINDS ? k : 'all') as Kind };
}

export async function GET(request: NextRequest) {
  const { token, kind } = params(request);
  if (!token)
    return page('Enlace no válido', `<p>Revisa que el enlace esté completo.</p><p><a href="${SITE.url}">Ir a ${escHtml(SITE.name)}</a></p>`, 400);
  return page(
    '¿Dejar de recibir estos correos?',
    `<p>Ya no te mandaremos ${KINDS[kind]}.</p><form method="post"><button type="submit">Sí, ya no quiero recibirlos</button></form><p style="font-size:.9rem;color:#55575d">También puedes cambiarlo cuando quieras en tu cuenta: <a href="${SITE.url}/#mi-qr">Mi QR → Mi cuenta</a>.</p>`,
  );
}

export async function POST(request: NextRequest) {
  const { token, kind } = params(request);
  const db = getServiceSupabase();
  if (!token || !db) return page('No pudimos hacerlo', '<p>El enlace no es válido. Puedes cambiarlo en tu cuenta.</p>', 400);
  const { data, error } = await db.rpc('notify_unsubscribe', { p_token: token, p_kind: kind });
  if (error || data !== true)
    return page('No pudimos hacerlo', `<p>Intenta de nuevo o cámbialo en tu cuenta: <a href="${SITE.url}/#mi-qr">Mi QR → Mi cuenta</a>.</p>`, 400);
  return page('Listo', `<p>Ya no te mandaremos ${KINDS[kind]}.</p><p><a href="${SITE.url}">Volver a ${escHtml(SITE.name)}</a></p>`);
}
