import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from '@/lib/supabase';
import { cleanPage, linkPageResponse } from '@/lib/link-page';
import { CODE_PATTERN, selfServiceUrl } from '@/lib/links';
import { scanGeo } from '@/lib/geo';

// Redirección dinámica: paquitolife3d.com.mx/t/<código> → destino guardado en Supabase.
// Siempre se resuelve en el momento (nada de caché) para que cambiar el destino surta efecto al instante.
export const dynamic = 'force-dynamic';

function deviceFrom(userAgent: string): 'ios' | 'android' | 'otro' {
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/android/i.test(userAgent)) return 'android';
  return 'otro';
}

function unavailable(request: NextRequest) {
  const res = NextResponse.redirect(new URL('/?aviso=enlace', request.url), 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

export async function GET(request: NextRequest, ctx: RouteContext<'/t/[code]'>) {
  const code = (await ctx.params).code.toLowerCase();
  if (!CODE_PATTERN.test(code)) return unavailable(request);

  const supabase = getServerSupabase();
  if (!supabase) return unavailable(request);

  const source = request.nextUrl.searchParams.has('n') ? 'nfc' : 'qr';
  const { data, error } = await supabase.rpc('resolve_link', {
    p_code: code,
    p_source: source,
    p_device: deviceFrom(request.headers.get('user-agent') ?? ''),
    ...scanGeo(request.headers),
  });

  if (error) {
    console.error('resolve_link', error.message);
    return unavailable(request);
  }

  const row = Array.isArray(data) ? data[0] : null;

  // Llavero nuevo, sin destino todavía: lo mandamos a configurarlo con su código ya escrito.
  if (row?.setup === true) {
    const res = NextResponse.redirect(new URL(selfServiceUrl(code, true), request.url), 302);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  }

  // Página de enlaces: se muestra aquí mismo en vez de redirigir.
  const page = row?.page ? cleanPage(row.page) : null;
  if (page) return linkPageResponse(page, { withBrand: true, reportCode: code });

  const destination: unknown = row?.destination;
  if (typeof destination !== 'string' || !/^https?:\/\//i.test(destination)) return unavailable(request);

  // 302 (temporal): el navegador no lo memoriza, así el destino se puede cambiar cuando quieras.
  const res = NextResponse.redirect(destination, 302);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
