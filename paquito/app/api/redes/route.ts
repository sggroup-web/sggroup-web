import { getRequestAdmin, json } from '@/lib/supabase-server';
import { graph, metaEnv } from '@/lib/social';
import { SITE } from '@/lib/site';

// Cuadro «Conexión con Meta» del panel (solo administrador).
// GET → qué falta configurar y a qué página/Instagram está conectado.
// POST { action: 'subscribe' } → activa los avisos de comentarios en la página.
// POST { action: 'exchange', token } → convierte un token temporal en el token permanente de la página (para pegarlo en Vercel).
export const dynamic = 'force-dynamic';

type Me = { id: string; name: string; instagram_business_account?: { id: string; username?: string } };

export async function GET(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'auth' }, 403);
  const env = metaEnv();
  const out: Record<string, unknown> = {
    env: { appId: !!env.appId, appSecret: !!env.appSecret, verifyToken: !!env.verifyToken, pageToken: !!env.pageToken },
    webhookUrl: `${SITE.url}/api/redes/webhook`,
    page: null,
    instagram: null,
    subscribed: null,
  };
  if (!env.pageToken) return json(out);
  try {
    const me = await graph<Me>('/me', { query: { fields: 'id,name,instagram_business_account{id,username}' } });
    out.page = { id: me.id, name: me.name };
    out.instagram = me.instagram_business_account ?? null;
    const subs = await graph<{ data: { id: string; subscribed_fields?: string[] }[] }>('/me/subscribed_apps');
    out.subscribed = subs.data.some(
      (a) => a.id === env.appId && ['feed', 'messaging_postbacks'].every((f) => (a.subscribed_fields ?? []).includes(f)),
    );
  } catch (e) {
    out.error = (e as Error).message;
  }
  return json(out);
}

export async function POST(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'auth' }, 403);
  const env = metaEnv();
  const body = (await request.json().catch(() => ({}))) as { action?: string; token?: string; pageId?: string };

  if (body.action === 'subscribe') {
    if (!env.pageToken) return json({ message: 'Falta META_PAGE_TOKEN en Vercel.' }, 400);
    try {
      await graph('/me/subscribed_apps', { method: 'POST', query: { subscribed_fields: 'feed,messaging_postbacks' } });
      return json({ ok: true });
    } catch (e) {
      return json({ message: (e as Error).message }, 502);
    }
  }

  if (body.action === 'exchange') {
    const short = body.token?.trim();
    if (!short) return json({ message: 'Pega el token que copiaste del Explorador de la Graph API.' }, 400);
    if (!env.appId || !env.appSecret) return json({ message: 'Primero pon META_APP_ID y META_APP_SECRET en Vercel (y haz Redeploy).' }, 400);
    try {
      // 1) Token de usuario de 1 hora → token de 60 días. Un token de «usuario del sistema» (ya permanente) no se convierte: se usa tal cual.
      const long = await graph<{ access_token: string }>('/oauth/access_token', {
        token: short,
        query: { grant_type: 'fb_exchange_token', client_id: env.appId, client_secret: env.appSecret, fb_exchange_token: short },
      }).catch(() => ({ access_token: short }));
      // 2) Con ese token, el de cada página ya no caduca. Las páginas pueden venir directo o dentro de un portafolio comercial.
      type Page = { id: string; name: string; access_token?: string; instagram_business_account?: { username?: string } };
      const pageFields = 'id,name,access_token,instagram_business_account{username}';
      const found = new Map<string, Page>();
      const direct = await graph<{ data: Page[] }>('/me/accounts', { token: long.access_token, query: { fields: pageFields } });
      for (const p of direct.data) found.set(p.id, p);
      if (!found.size) {
        const biz = await graph<{ data: { owned_pages?: { data: Page[] }; client_pages?: { data: Page[] } }[] }>('/me/businesses', {
          token: long.access_token,
          query: { fields: `owned_pages{${pageFields}},client_pages{${pageFields}}` },
        }).catch(() => ({ data: [] }));
        for (const b of biz.data) for (const p of [...(b.owned_pages?.data ?? []), ...(b.client_pages?.data ?? [])]) found.set(p.id, p);
      }
      // Si se da el número de la página, se pide directo (último recurso).
      const pageId = body.pageId?.replace(/\D/g, '');
      if (!found.size && pageId) {
        const p = await graph<Page>(`/${pageId}`, { token: long.access_token, query: { fields: pageFields } });
        found.set(p.id, p);
      }
      const pages = [...found.values()].filter((p) => p.access_token);
      return json({
        pages: pages.map((p) => ({ id: p.id, name: p.name, token: p.access_token, instagram: p.instagram_business_account?.username ?? null })),
      });
    } catch (e) {
      return json({ message: (e as Error).message }, 502);
    }
  }

  return json({ message: 'Acción desconocida' }, 400);
}
