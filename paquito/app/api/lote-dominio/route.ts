import { normalizeDomain } from '@/lib/domains';
import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { addDomain, domainStatus, isVercelDomainsConfigured, removeDomain } from '@/lib/vercel-domains';

export const dynamic = 'force-dynamic';

// Dominios de un lote de llaveros. Solo el administrador.
// Un lote puede tener VARIOS dominios: al agregar uno nuevo, los llaveros impresos con el anterior
// siguen funcionando. Los .zip que se descarguen usan el más reciente que ya funcione.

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

// GET ?lote=… → los dominios del lote (del más viejo al más nuevo) y si ya apuntan bien.
export async function GET(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const batch = batchFrom(new URL(request.url).searchParams.get('lote'));
  if (!batch) return json({ error: 'invalid' }, 400);
  const { data: rows } = await ctx.db
    .from('batch_domains')
    .select('domain, verified')
    .eq('batch', batch)
    .order('created_at', { ascending: true });
  const domains = await Promise.all(
    (rows ?? []).map(async (row: { domain: string; verified: boolean }) => {
      const status = await domainStatus(row.domain);
      if (status && status.ready !== row.verified) {
        await ctx.db.from('batch_domains').update({ verified: status.ready }).eq('domain', row.domain);
      }
      return { domain: row.domain, verified: status?.ready ?? row.verified, status };
    }),
  );
  return json({ domains });
}

// POST { batch, domain } → agrega un dominio al lote (los que ya tenía siguen funcionando).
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

  const { data: existing } = await db.from('batch_domains').select('batch').eq('domain', domain).maybeSingle();
  if (existing && existing.batch !== batch) return json({ error: 'in_use' }, 409);
  const { data: customer } = await db.from('custom_domains').select('user_id').eq('domain', domain).maybeSingle();
  if (customer) return json({ error: 'in_use' }, 409);

  const added = await addDomain(domain);
  if (!added.ok) return json({ error: added.reason }, added.reason === 'in_use' ? 409 : 502);

  if (!existing) {
    const { error } = await db.from('batch_domains').insert({ batch, domain, verified: false });
    if (error) {
      console.error('guardar dominio de lote', error.message);
      return json({ error: 'db' }, 500);
    }
  }
  return json({ domain, status: await domainStatus(domain) });
}

// DELETE ?lote=…&dominio=… → quita ESE dominio del lote. Los llaveros impresos con él dejan de funcionar;
// los impresos con paquitolife3d.com.mx o con otro dominio del lote siguen igual.
export async function DELETE(request: Request) {
  const ctx = await context(request);
  if ('error' in ctx) return ctx.error;
  const params = new URL(request.url).searchParams;
  const batch = batchFrom(params.get('lote'));
  const domain = normalizeDomain(params.get('dominio') ?? '', { allowOwnSubdomain: true });
  if (!batch || !domain) return json({ error: 'invalid' }, 400);
  const { data: row } = await ctx.db.from('batch_domains').select('domain').eq('batch', batch).eq('domain', domain).maybeSingle();
  if (row) {
    await removeDomain(row.domain);
    await ctx.db.from('batch_domains').delete().eq('domain', row.domain);
  }
  return json({ ok: true });
}
