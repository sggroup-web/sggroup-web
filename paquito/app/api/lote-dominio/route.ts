import { normalizeDomain } from '@/lib/domains';
import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { addDomain, domainStatus, isVercelDomainsConfigured, removeDomain } from '@/lib/vercel-domains';

export const dynamic = 'force-dynamic';

// Dominio propio para un lote de llaveros. Solo el administrador.
// Se puede activar aunque los llaveros ya estén impresos: los QR viejos siguen funcionando con
// paquitolife3d.com.mx y los nuevos (o el NFC regrabado) usan el dominio del cliente.

async function context(request: Request) {
  const db = getServiceSupabase();
  if (!db) return { error: json({ error: 'server_key' }, 503) } as const;
  if (!(await getRequestAdmin(request))) return { error: json({ error: 'auth' }, 403) } as const;
  if (!isVercelDomainsConfigured()) return { error: json({ error: 'domains_off' }, 503) } as const;
  return { db } as const;
}

function batchFrom(value: unknown) {
  const b = typeof value === 'string' ? value.trim() : '';
  return b && b.length <= 60 ? b : null;
}

// GET ?lote=… → dominio del lote y si ya apunta bien.
export async function GET(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const batch = batchFrom(new URL(request.url).searchParams.get('lote'));
  if (!batch) return json({ error: 'invalid' }, 400);
  const { data: row } = await ctx.db.from('batch_domains').select('domain, verified').eq('batch', batch).maybeSingle();
  if (!row) return json({ domain: null });
  const status = await domainStatus(row.domain);
  if (status && status.ready !== row.verified) {
    await ctx.db.from('batch_domains').update({ verified: status.ready }).eq('batch', batch);
  }
  return json({ domain: row.domain, status });
}

// POST { batch, domain } → conecta (o cambia) el dominio del lote.
export async function POST(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const { db } = ctx;
  const body = (await request.json().catch(() => ({}))) as { batch?: string; domain?: string };
  const batch = batchFrom(body.batch);
  const domain = normalizeDomain(body.domain ?? '', { allowOwnSubdomain: true });
  if (!batch || !domain) return json({ error: 'invalid' }, 400);

  const { count } = await db.from('links').select('id', { count: 'exact', head: true }).eq('batch', batch).is('owner_id', null);
  if (!count) return json({ error: 'invalid' }, 400);

  const { data: other } = await db.from('batch_domains').select('batch').eq('domain', domain).maybeSingle();
  if (other && other.batch !== batch) return json({ error: 'in_use' }, 409);
  const { data: customer } = await db.from('custom_domains').select('user_id').eq('domain', domain).maybeSingle();
  if (customer) return json({ error: 'in_use' }, 409);

  const added = await addDomain(domain);
  if (!added.ok) return json({ error: added.reason }, added.reason === 'in_use' ? 409 : 502);

  const { data: prev } = await db.from('batch_domains').select('domain').eq('batch', batch).maybeSingle();
  const { error } = await db.from('batch_domains').upsert({ batch, domain, verified: false }, { onConflict: 'batch' });
  if (error) {
    console.error('guardar dominio de lote', error.message);
    return json({ error: 'db' }, 500);
  }
  if (prev?.domain && prev.domain !== domain) await removeDomain(prev.domain);

  return json({ domain, status: await domainStatus(domain) });
}

// DELETE ?lote=… → quita el dominio del lote (sus QR con paquitolife3d.com.mx siguen funcionando).
export async function DELETE(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const batch = batchFrom(new URL(request.url).searchParams.get('lote'));
  if (!batch) return json({ error: 'invalid' }, 400);
  const { data: row } = await ctx.db.from('batch_domains').select('domain').eq('batch', batch).maybeSingle();
  if (row) {
    await removeDomain(row.domain);
    await ctx.db.from('batch_domains').delete().eq('batch', batch);
  }
  return json({ ok: true });
}
