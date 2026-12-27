import type { Metadata } from 'next';
import { PedidosAdmin } from '@/components/admin/PedidosAdmin';

export const metadata: Metadata = { title: 'Pedidos de la tienda | Paquito life 3D', robots: { index: false, follow: false } };

export default function PedidosPage() {
  return <PedidosAdmin />;
}
