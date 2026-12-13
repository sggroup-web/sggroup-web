import { NextResponse, type NextRequest } from 'next/server';
import { handleButtonClick } from '@/lib/click';
import { isMainHost } from '@/lib/domains';

// Botón de la página de enlaces en un dominio propio: qr.sunegocio.com/<código>/b/<número> (llega por proxy.ts).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, ctx: RouteContext<'/d/[code]/b/[i]'>) {
  const { code, i } = await ctx.params;
  const host = (request.headers.get('host') ?? '').toLowerCase().split(':')[0];
  if (isMainHost(host)) return NextResponse.redirect(new URL('/', request.url), 302);
  return handleButtonClick(request, code, i, { host, back: `/${encodeURIComponent(code)}` });
}
