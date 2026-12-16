import { createHmac, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { POSTBACK_PREFIX, hasButtons, matchRule, normalize, type SocialPlatform, type SocialRule } from './social-match';

// SOLO SERVIDOR. Respuestas automáticas en Instagram y Facebook con la API oficial de Meta (Graph API).
// Claves en Vercel (nunca en el código): META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN y META_PAGE_TOKEN.

const GRAPH = process.env.META_GRAPH_URL ?? 'https://graph.facebook.com/v24.0';

export const metaEnv = () => ({
  appId: process.env.META_APP_ID ?? '',
  appSecret: process.env.META_APP_SECRET ?? '',
  verifyToken: process.env.META_VERIFY_TOKEN ?? '',
  pageToken: process.env.META_PAGE_TOKEN ?? '',
});

/** Firma que Meta pone en cada aviso (X-Hub-Signature-256): así sabemos que de verdad viene de Meta. */
export function validSignature(raw: string, header: string | null) {
  const { appSecret } = metaEnv();
  if (!appSecret || !header?.startsWith('sha256=')) return false;
  const expected = Buffer.from(createHmac('sha256', appSecret).update(raw).digest('hex'));
  const got = Buffer.from(header.slice(7));
  return got.length === expected.length && timingSafeEqual(got, expected);
}

type GraphError = { error?: { message?: string; code?: number } };

/** Llamada a la Graph API con el token de la página (o el que se indique). */
export async function graph<T>(path: string, init: { method?: 'GET' | 'POST'; body?: unknown; token?: string; query?: Record<string, string> } = {}) {
  const { appSecret, pageToken } = metaEnv();
  const token = init.token ?? pageToken;
  const url = new URL(GRAPH + path);
  for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
  if (appSecret && token) url.searchParams.set('appsecret_proof', createHmac('sha256', appSecret).update(token).digest('hex'));
  const res = await fetch(url, {
    method: init.method ?? 'GET',
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });
  const data = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok || data.error) throw new Error(data.error?.message ?? `Meta respondió ${res.status}`);
  return data as T;
}

export type IncomingComment = {
  platform: SocialPlatform;
  /** Cuenta que recibió el comentario (id de la página o de la cuenta de Instagram). */
  accountId: string;
  commentId: string;
  postId: string | null;
  fromId: string | null;
  fromName: string | null;
  text: string;
};

type Change = { field?: string; value?: Record<string, unknown> };
type Payload = { object?: string; entry?: { id?: string; changes?: Change[] }[] };

const str = (v: unknown) => (typeof v === 'string' ? v : null);
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Saca los comentarios nuevos de un aviso de Meta (los de la propia cuenta se ignoran). */
export function parseComments(payload: Payload): IncomingComment[] {
  const out: IncomingComment[] = [];
  for (const entry of payload.entry ?? []) {
    const accountId = String(entry.id ?? '');
    for (const ch of entry.changes ?? []) {
      const v = ch.value ?? {};
      let c: IncomingComment | null = null;
      if (payload.object === 'page' && ch.field === 'feed' && v.item === 'comment' && v.verb === 'add') {
        c = {
          platform: 'facebook',
          accountId,
          commentId: str(v.comment_id) ?? '',
          postId: str(v.post_id),
          fromId: str(obj(v.from).id),
          fromName: str(obj(v.from).name),
          text: str(v.message) ?? '',
        };
      } else if (payload.object === 'instagram' && ch.field === 'comments') {
        c = {
          platform: 'instagram',
          accountId,
          commentId: str(v.id) ?? '',
          postId: str(obj(v.media).id),
          fromId: str(obj(v.from).id),
          fromName: str(obj(v.from).username),
          text: str(v.text) ?? '',
        };
      }
      if (c && c.commentId && c.text && c.fromId !== accountId) out.push(c);
    }
  }
  return out;
}

type Message = Record<string, unknown>;

/** Mensaje con texto y un botón (plantilla de botones de Meta). */
const buttonMessage = (text: string, button: Record<string, string>): Message => ({
  attachment: { type: 'template', payload: { template_type: 'button', text, buttons: [button] } },
});

/** Mensaje privado a quien comentó (Meta permite uno por comentario, dentro de los 7 días). */
export const sendPrivateReply = (commentId: string, message: Message) =>
  graph('/me/messages', { method: 'POST', body: { recipient: { comment_id: commentId }, message } });

/** Mensaje normal a alguien que ya nos escribió o tocó un botón (dentro de las 24 h). */
export const sendMessage = (recipientId: string, message: Message) =>
  graph('/me/messages', { method: 'POST', body: { recipient: { id: recipientId }, messaging_type: 'RESPONSE', message } });

/** 1er mensaje de la regla: con botón «Obtener…» o solo texto. */
export const openingMessage = (r: SocialRule): Message =>
  hasButtons(r) ? buttonMessage(r.dm_text, { type: 'postback', title: r.open_button!, payload: POSTBACK_PREFIX + r.id }) : { text: r.dm_text };

/** 2º mensaje (al tocar el botón): texto con botón que abre el enlace. */
export const linkMessage = (r: SocialRule): Message => buttonMessage(r.reply_text!, { type: 'web_url', title: r.link_title!, url: r.link_url! });

/** Si Meta no acepta botones, el mismo mensaje en texto con el enlace escrito. */
const plainFallback = (text: string, url: string | null) => ({ text: url && !text.includes(url) ? `${text}\n\n👉 ${url}` : text });

/** Respuesta pública debajo del comentario. */
export const replyPublicly = (c: Pick<IncomingComment, 'platform' | 'commentId'>, text: string) =>
  graph(c.platform === 'instagram' ? `/${c.commentId}/replies` : `/${c.commentId}/comments`, { method: 'POST', body: { message: text } });

/** Contesta los comentarios de un aviso según las reglas activas. Devuelve qué pasó con cada uno (para los registros). */
export async function handleComments(db: SupabaseClient, comments: IncomingComment[]) {
  if (!comments.length) return [];
  const { data, error } = await db.from('social_rules').select('*').eq('active', true).order('created_at');
  if (error) throw new Error(error.message);
  const rules = (data ?? []) as SocialRule[];
  // Nuestras propias respuestas públicas no deben volver a disparar la regla.
  const ownReplies = new Set(rules.flatMap((r) => r.public_replies.map(normalize)));
  const results: string[] = [];

  for (const c of comments) {
    if (ownReplies.has(normalize(c.text))) continue;
    const rule = matchRule(c.text, c.platform, rules);
    if (!rule) continue;
    const { data: claim, error: cErr } = await db.rpc('social_claim', {
      p_platform: c.platform,
      p_comment_id: c.commentId,
      p_post_id: c.postId,
      p_from_id: c.fromId,
      p_from_name: c.fromName,
      p_comment: c.text,
      p_rule: rule.id,
    });
    if (cErr) throw new Error(cErr.message);
    const row = (Array.isArray(claim) ? claim[0] : claim) as { event_id: number | null; state: string } | undefined;
    if (!row || row.state !== 'new' || !row.event_id) {
      results.push(`${c.commentId}: ${row?.state ?? 'sin respuesta'}`);
      continue;
    }

    const problems: string[] = [];
    let dmOk = false;
    let replyOk = false;
    try {
      await sendPrivateReply(c.commentId, openingMessage(rule));
      dmOk = true;
    } catch (e) {
      if (hasButtons(rule)) {
        // Por si Meta no acepta el botón en ese caso: se manda el texto con el enlace escrito.
        try {
          await sendPrivateReply(c.commentId, plainFallback(rule.dm_text, rule.link_url));
          dmOk = true;
          problems.push(`Sin botón (se mandó el enlace en texto): ${(e as Error).message}`);
        } catch (e2) {
          problems.push(`Mensaje: ${(e2 as Error).message}`);
        }
      } else problems.push(`Mensaje: ${(e as Error).message}`);
    }
    const replies = rule.public_replies.filter(Boolean);
    if (replies.length) {
      try {
        await replyPublicly(c, replies[Math.floor(Math.random() * replies.length)]);
        replyOk = true;
      } catch (e) {
        problems.push(`Respuesta pública: ${(e as Error).message}`);
      }
    }
    const status = dmOk && (replyOk || !replies.length) ? 'sent' : dmOk || replyOk ? 'partial' : 'error';
    await db.rpc('social_finish', { p_id: row.event_id, p_status: status, p_detail: problems.join(' · ') || null });
    results.push(`${c.commentId}: ${status}`);
  }
  return results;
}

export type IncomingPostback = { platform: SocialPlatform; senderId: string; ruleId: string };

/** Toques al botón de apertura (Meta los manda como «messaging» con postback). */
export function parsePostbacks(payload: { object?: string; entry?: { messaging?: Record<string, unknown>[] }[] }): IncomingPostback[] {
  const platform: SocialPlatform | null = payload.object === 'instagram' ? 'instagram' : payload.object === 'page' ? 'facebook' : null;
  if (!platform) return [];
  const out: IncomingPostback[] = [];
  for (const entry of payload.entry ?? []) {
    for (const m of entry.messaging ?? []) {
      const data = str(obj(m.postback).payload) ?? '';
      const senderId = str(obj(m.sender).id);
      if (senderId && data.startsWith(POSTBACK_PREFIX)) out.push({ platform, senderId, ruleId: data.slice(POSTBACK_PREFIX.length) });
    }
  }
  return out;
}

/** Al tocar «Obtener…»: se manda el 2º mensaje con el botón que abre el enlace. */
export async function handlePostbacks(db: SupabaseClient, list: IncomingPostback[]) {
  const results: string[] = [];
  for (const p of list) {
    const { data } = await db.from('social_rules').select('*').eq('id', p.ruleId).maybeSingle();
    const rule = data as SocialRule | null;
    if (!rule || !hasButtons(rule)) continue;
    let ok = true;
    let detail: string | null = null;
    try {
      await sendMessage(p.senderId, linkMessage(rule));
    } catch (e) {
      try {
        await sendMessage(p.senderId, plainFallback(rule.reply_text!, rule.link_url));
        detail = `Sin botón (se mandó el enlace en texto): ${(e as Error).message}`;
      } catch (e2) {
        ok = false;
        detail = (e2 as Error).message;
      }
    }
    await db.rpc('social_click', { p_rule: rule.id, p_platform: p.platform, p_sender: p.senderId, p_ok: ok, p_detail: detail });
    results.push(`botón ${rule.name}: ${ok ? 'ok' : 'error'}`);
  }
  return results;
}
