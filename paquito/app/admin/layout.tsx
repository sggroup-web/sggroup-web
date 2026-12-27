import type { Metadata } from 'next';
import './admin.css';

export const metadata: Metadata = {
  title: 'Panel | Paquito life 3D',
  robots: { index: false, follow: false },
  // Solo el panel se puede instalar como app (Compartir → Agregar a inicio): abre directo en el panel (pestaña Pedidos).
  manifest: '/admin.webmanifest',
  appleWebApp: { capable: true, title: 'Pedidos', statusBarStyle: 'default' },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
