import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { NfcDemo } from '@/components/NfcDemo';
import { Llavero } from '@/components/Llavero';
import { Planes } from '@/components/Planes';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'NFC y QR para tu negocio, llaveros y planes de QR | Paquito life 3D',
  description:
    'Exhibidores y llaveros con NFC y QR: acercan el celular y se abre tu WhatsApp, Instagram o reseñas. Configura tu llavero en línea y crea QR editables desde $99 al mes.',
  alternates: { canonical: '/nfc-qr' },
  openGraph: { title: 'NFC y QR | Paquito life 3D', url: `${SITE.url}/nfc-qr` },
};

export default function NfcQr() {
  return (
    <Subpagina>
      <NfcDemo />
      <Llavero />
      <Planes />
    </Subpagina>
  );
}
