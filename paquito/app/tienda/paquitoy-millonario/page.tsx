import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'millonario',
  personaje: 'Millonario',
  descripcion: 'un millonario de traje blanco, lentes dorados, abanico de billetes, lingotes de oro y su costal de dinero',
  piezas: 27,
  alt: 'Render 3D del Paqui-Toy Millonario: figura de traje blanco y lentes dorados con billetes y lingotes, un costal de dinero y monedas sobre una base con la placa MILLONARIO',
  render: true,
};

export const metadata = metadataFigura(D);

export default function PaquitoyMillonarioPage() {
  return <PaginaFigura d={D} />;
}
