import { compraPorEnlace, enlaceDescarga } from '@/lib/compras';

export const dynamic = 'force-dynamic';

// Descarga de un archivo comprado: revisa el enlace y manda a un enlace firmado de Supabase (vale 10 minutos).
export async function GET(request: Request) {
  const u = new URL(request.url);
  const c = await compraPorEnlace(u.searchParams.get('c') ?? '', u.searchParams.get('k') ?? '');
  const url = c ? await enlaceDescarga(c, u.searchParams.get('a') ?? '') : null;
  if (!url) return new Response('Enlace no válido o vencido. Escríbenos por WhatsApp y te ayudamos.', { status: 404 });
  return Response.redirect(url, 302);
}
