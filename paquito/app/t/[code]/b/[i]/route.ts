import type { NextRequest } from 'next/server';
import { handleButtonClick } from '@/lib/click';

// Botón de la página de enlaces: paquitolife3d.com.mx/t/<código>/b/<número>.
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, ctx: RouteContext<'/t/[code]/b/[i]'>) {
  const { code, i } = await ctx.params;
  return handleButtonClick(request, code, i, { host: null, back: `/t/${encodeURIComponent(code)}` });
}
