import { after } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase-server';
import { handleComments, handlePostbacks, metaEnv, parseComments, parsePostbacks, validSignature } from '@/lib/social';

// Aviso de Meta cada vez que alguien comenta en Instagram o Facebook.
// GET  → Meta comprueba que la dirección es nuestra (META_VERIFY_TOKEN).
// POST → comentario nuevo: respondemos «recibido» al momento y lo contestamos justo después.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const { verifyToken } = metaEnv();
  if (verifyToken && p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === verifyToken) {
    return new Response(p.get('hub.challenge') ?? '', { headers: { 'Content-Type': 'text/plain' } });
  }
  return new Response('no autorizado', { status: 403 });
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!validSignature(raw, request.headers.get('x-hub-signature-256'))) return new Response('firma inválida', { status: 401 });

  let payload: Parameters<typeof parseComments>[0];
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response('ok');
  }
  const comments = parseComments(payload);
  const postbacks = parsePostbacks(payload as Parameters<typeof parsePostbacks>[0]);
  const db = getServiceSupabase();
  if ((comments.length || postbacks.length) && db) {
    after(async () => {
      try {
        const r = [...(await handleComments(db, comments)), ...(await handlePostbacks(db, postbacks))];
        if (r.length) console.log('respuestas automáticas', r.join(' | '));
      } catch (e) {
        console.error('respuestas automáticas', (e as Error).message);
      }
    });
  }
  return new Response('ok');
}
