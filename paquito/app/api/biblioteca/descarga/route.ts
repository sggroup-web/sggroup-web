import { compraPorEnlace, enlaceDescarga } from '@/lib/compras';

export const dynamic = 'force-dynamic';
// La primera descarga de cada 3MF graba el folio bajo la base (unos segundos por archivo).
export const maxDuration = 60;

// Descarga de un archivo comprado: revisa el enlace y manda a un enlace firmado de Supabase (vale 10 minutos).
export async function GET(request: Request) {
  const u = new URL(request.url);
  const c = await compraPorEnlace(u.searchParams.get('c') ?? '', u.searchParams.get('k') ?? '');
  if (!c) return new Response('Enlace no válido o vencido. Escríbenos por WhatsApp y te ayudamos.', { status: 404 });
  const r = await enlaceDescarga(c, u.searchParams.get('a') ?? '');
  if ('error' in r) return new Response(r.error, { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return Response.redirect(r.url, 302);
}
