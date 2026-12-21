import type { Metadata, Viewport } from 'next';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource-variable/manrope';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';
import { SITE, SOCIALS } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: 'Paquito life 3D | Impresión 3D personalizada, NFC y archivos STL',
  description:
    'Regalos personalizados, exhibidores con NFC y QR para negocios, logos 3D, trofeos y llaveros impresos en 3D multicolor. Cotiza por WhatsApp.',
  openGraph: {
    type: 'website',
    locale: 'es_MX',
    url: SITE.url,
    siteName: SITE.name,
    title: 'Paquito life 3D | Ideas que se imprimen capa por capa',
    description: 'Impresión 3D personalizada, exhibidores con NFC y QR, trofeos, llaveros y archivos STL.',
    images: [{ url: '/og.jpg', width: 1200, height: 630, alt: 'Paquito life 3D' }],
  },
  alternates: { canonical: '/' },
  appleWebApp: { capable: true, title: 'Paquito 3D', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#F7F7F4',
  width: 'device-width',
  initialScale: 1,
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/logo.png`,
  sameAs: SOCIALS.map((s) => s.href),
  contactPoint: { '@type': 'ContactPoint', telephone: `+${SITE.whatsapp}`, contactType: 'sales', availableLanguage: 'es' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <head>
        {/* Marca que hay JS antes de pintar, para que las animaciones de entrada no parpadeen. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </head>
      <body>
        <a className="skip-link" href="#contenido">
          Saltar al contenido
        </a>
        {children}
        {/* Visitas anónimas (Vercel Web Analytics, sin cookies). Solo cuenta si se activa en el panel de Vercel. */}
        <Analytics />
      </body>
    </html>
  );
}
