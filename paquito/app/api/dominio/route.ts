import { normalizeDomain } from '@/lib/domains';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import { addDomain, domainStatus, isVercelDomainsConfigured, removeDomain } from '@/lib/vercel-domains';

export const dynamic = 'force-dynamic';

async function context(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return { error: json({ error: 'auth' }, 401) } as const;
  const db = getServiceSupabase();
  if (!db || !isVercelDomainsConfigured()) return { error: json({ error: 'domains_off' }, 503) } as const;
  return { user, db } as const;
}

// GET → estado del dominio del cliente (¿ya apunta bien?) y el registro DNS que debe crear.
export async function GET(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const { data: row } = await ctx.db.from('custom_domains').select('domain, verified').eq('user_id', ctx.user.id).maybeSingle();
  if (!row) return json({ domain: null });
  const status = await domainStatus(row.domain);
  if (status && status.ready !== row.verified) {
    await ctx.db.from('custom_domains').update({ verified: status.ready }).eq('user_id', ctx.user.id);
  }
  return json({ domain: row.domain, status });
}

// POST { domain } → conecta (o cambia) el dominio propio. Solo con el plan Marca propia activo.
export async function POST(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const { db, user } = ctx;

  const { data: allowed } = await db.rpc('customer_has_domain_plan', { p_user: user.id });
  if (allowed !== true) return json({ error: 'plan' }, 403);

  const { domain: raw } = (await request.json().catch(() => ({}))) as { domain?: string };
  const domain = normalizeDomain(raw ?? '');
  if (!domain) return json({ error: 'invalid' }, 400);

  const { data: taken } = await db.from('custom_domains').select('user_id').eq('domain', domain).maybeSingle();
  if (taken && taken.user_id !== user.id) return json({ error: 'in_use' }, 409);
  const { data: batchTaken } = await db.from('batch_domains').select('batch').eq('domain', domain).maybeSingle();
  if (batchTaken) return json({ error: 'in_use' }, 409);

  const added = await addDomain(domain);
  if (!added.ok) return json({ error: added.reason }, added.reason === 'in_use' ? 409 : 502);

  const { data: prev } = await db.from('custom_domains').select('domain').eq('user_id', user.id).maybeSingle();
  const { error } = await db
    .from('custom_domains')
    .upsert({ user_id: user.id, domain, verified: false }, { onConflict: 'user_id' });
  if (error) {
    console.error('guardar dominio', error.message);
    return json({ error: 'db' }, 500);
  }
  if (prev?.domain && prev.domain !== domain) await removeDomain(prev.domain);

  return json({ domain, status: await domainStatus(domain) });
}

// DELETE → quita el dominio propio.
export async function DELETE(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const { data: row } = await ctx.db.from('custom_domains').select('domain').eq('user_id', ctx.user.id).maybeSingle();
  if (row) {
    await removeDomain(row.domain);
    await ctx.db.from('custom_domains').delete().eq('user_id', ctx.user.id);
  }
  return json({ ok: true });
}
