import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from '@/lib/supabase';
import { cleanPage, linkPageResponse } from '@/lib/link-page';
import { CODE_PATTERN } from '@/lib/links';
import { isMainHost } from '@/lib/domains';
import { SITE } from '@/lib/site';
import { selfServiceUrl } from '@/lib/links';
import { scanGeo } from '@/lib/geo';

// QR en el dominio propio de un cliente (plan Marca propia): qr.sunegocio.com/<código> → destino.
// Llega aquí por proxy.ts. Solo resuelve QR que pertenecen al dueño de ese dominio.
export const dynamic = 'force-dynamic';

function home(request: NextRequest) {
  const res = NextResponse.redirect(new URL('/', request.url), 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function GET(request: NextRequest, ctx: RouteContext<'/d/[code]'>) {
  const host = (request.headers.get('host') ?? '').toLowerCase().split(':')[0];
  const code = (await ctx.params).code.toLowerCase();
  if (isMainHost(host) || !CODE_PATTERN.test(code)) return home(request);

  const supabase = getServerSupabase();
  if (!supabase) return home(request);

  const ua = request.headers.get('user-agent') ?? '';
  const { data, error } = await supabase.rpc('resolve_link', {
    p_code: code,
    p_source: request.nextUrl.searchParams.has('n') ? 'nfc' : 'qr',
    p_device: /iphone|ipad|ipod/i.test(ua) ? 'ios' : /android/i.test(ua) ? 'android' : 'otro',
    p_host: host,
    ...scanGeo(request.headers),
  });
  if (error) console.error('resolve_link (dominio)', error.message);

  const row = Array.isArray(data) ? data[0] : null;
  // Llavero de un lote con dominio propio que todavía no se configura: se configura en nuestra página.
  if (row?.setup === true) {
    const res = NextResponse.redirect(`${SITE.url}${selfServiceUrl(code, true)}`, 302);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }
  // Página de enlaces: se muestra aquí mismo en vez de redirigir.
  const page = row?.page ? cleanPage(row.page) : null;
  if (page) return linkPageResponse(page, { withBrand: false });

  const destination: unknown = row?.destination;
  if (typeof destination !== 'string' || !/^https?:\/\//i.test(destination)) return home(request);

  const res = NextResponse.redirect(destination, 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
