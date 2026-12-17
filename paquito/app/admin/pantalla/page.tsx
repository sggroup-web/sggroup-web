import type { Metadata, Viewport } from 'next';
import { BazarScreen } from '@/components/admin/BazarScreen';
import { buildQrSvg } from '@/lib/qr';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Pantalla para bazar | Paquito life 3D',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Paquito bazar', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { themeColor: '#f7f7f4' };

/** Código de la página de redes (Mi QR) que muestra la pantalla. Se puede cambiar con ?codigo=xxxx. */
const DEFAULT_CODE = '8y6qg3';

export default async function PantallaPage({ searchParams }: { searchParams: Promise<{ codigo?: string }> }) {
  const raw = (await searchParams).codigo?.toLowerCase() ?? DEFAULT_CODE;
  const code = /^[a-z0-9][a-z0-9-]{2,31}$/.test(raw) ? raw : DEFAULT_CODE;
  const url = `${SITE.url}/t/${code}`;
  return <BazarScreen qrSvg={buildQrSvg(url, { margin: 1 })} />;
}
