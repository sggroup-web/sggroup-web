import { NextResponse, type NextRequest } from 'next/server';
import { isMainHost } from '@/lib/domains';

// Dominios propios de clientes (plan Marca propia).
// En qr.sunegocio.com/<código> el QR se resuelve con /d/<código>, que solo acepta QR de ese cliente.
// En paquitolife3d.com.mx no se cambia nada.
export function proxy(request: NextRequest) {
  const host = request.headers.get('host') ?? '';
  if (isMainHost(host)) return NextResponse.next();

  const url = request.nextUrl.clone();
  const match = /^\/(?:t\/)?([a-z0-9][a-z0-9-]{2,31})\/?$/i.exec(url.pathname);
  // Botón de la página de enlaces: /<código>/b/<número> (cuenta el toque y manda al destino).
  const button = /^\/(?:t\/)?([a-z0-9][a-z0-9-]{2,31})\/b\/(\d{1,2})$/i.exec(url.pathname);
  url.pathname = match ? `/d/${match[1].toLowerCase()}` : button ? `/d/${button[1].toLowerCase()}/b/${button[2]}` : '/d';
  return NextResponse.rewrite(url);
}

export const config = {
  // No toca archivos (imágenes, CSS, JS) ni las rutas internas de Next.
  matcher: ['/((?!_next/|api/|.*\\.[a-z0-9]+$).*)'],
};
