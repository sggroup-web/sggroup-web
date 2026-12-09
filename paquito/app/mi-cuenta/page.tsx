import type { Metadata } from 'next';
import { AccountApp } from '@/components/account/AccountApp';
import '../mi-qr/mi-qr.css';
import './mi-cuenta.css';

export const metadata: Metadata = {
  title: 'Mi cuenta de QR | Paquito life 3D',
  description: 'Crea y edita tus códigos QR dinámicos con tu plan de Paquito life 3D.',
  robots: { index: false, follow: false },
};

export default function MiCuentaPage() {
  return <AccountApp />;
}
