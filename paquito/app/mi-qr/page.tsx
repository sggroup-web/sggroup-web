import type { Metadata } from 'next';
import { MyQrApp } from '@/components/selfservice/MyQrApp';
import './mi-qr.css';

export const metadata: Metadata = {
  title: 'Configura tu llavero QR | Paquito life 3D',
  description: 'Elige a dónde lleva el QR y NFC de tu llavero Paquito life 3D y cámbialo cuando quieras.',
  robots: { index: false, follow: false },
};

export default function MiQrPage() {
  return <MyQrApp />;
}
