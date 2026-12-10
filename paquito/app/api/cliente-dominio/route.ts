import { normalizeDomain } from '@/lib/domains';
import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { addDomain, domainStatus, isVercelDomainsConfigured } from '@/lib/vercel-domains';

export const dynamic = 'force-dynamic';

// El administrador le asigna un dominio a un cliente con plan Marca propia que no tiene uno propio,
// por ejemplo tunegocio.paquitolife3d.com.mx (el registro DNS lo agrega el administrador en Hostinger).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function context(request: Request) {
  const db = getServiceSupabase();
  if (!db) return { error: json({ error: 'server_key' }, 503) } as const;
  if (!(await getRequestAdmin(request))) return { error: json({ error: 'auth' }, 403) } as const;
  if (!isVercelDomainsConfigured()) return { error: json({ error: 'domains_off' }, 503) } as const;
  return { db } as const;
}

// GET ?usuario=… → revisa si el dominio del cliente ya funciona.
export async function GET(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const user = new URL(request.url).searchParams.get('usuario') ?? '';
  if (!UUID.test(user)) return json({ error: 'invalid' }, 400);
  const { data: row } = await ctx.db.from('custom_domains').select('domain, verified').eq('user_id', user).maybeSingle();
  if (!row) return json({ domain: null });
  const status = await domainStatus(row.domain);
  if (status && status.ready !== row.verified) {
    await ctx.db.from('custom_domains').update({ verified: status.ready }).eq('user_id', user);
  }
  return json({ domain: row.domain, status });
}

// POST { user_id, domain } → asigna el dominio. Solo si el cliente tiene el plan Marca propia y aún no tiene dominio.
export async function POST(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const { db } = ctx;
  const body = (await request.json().catch(() => ({}))) as { user_id?: string; domain?: string };
  const user = body.user_id ?? '';
  const domain = normalizeDomain(body.domain ?? '', { allowOwnSubdomain: true });
  if (!UUID.test(user) || !domain) return json({ error: 'invalid' }, 400);

  const { data: allowed } = await db.rpc('customer_has_domain_plan', { p_user: user });
  if (allowed !== true) return json({ error: 'plan' }, 403);

  const { data: current } = await db.from('custom_domains').select('domain').eq('user_id', user).maybeSingle();
  if (current) return json({ error: 'has_domain' }, 409);
  const { data: taken } = await db.from('custom_domains').select('user_id').eq('domain', domain).maybeSingle();
  const { data: batchTaken } = await db.from('batch_domains').select('batch').eq('domain', domain).maybeSingle();
  if (taken || batchTaken) return json({ error: 'in_use' }, 409);

  const added = await addDomain(domain);
  if (!added.ok) return json({ error: added.reason }, added.reason === 'in_use' ? 409 : 502);

  const { error } = await db.from('custom_domains').insert({ user_id: user, domain, verified: false });
  if (error) {
    console.error('asignar dominio a cliente', error.message);
    return json({ error: 'db' }, 500);
  }
  return json({ domain, status: await domainStatus(domain) });
}
