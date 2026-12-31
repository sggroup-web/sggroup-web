import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'gamer',
  personaje: 'Gamer',
  descripcion: 'un gamer con audífonos, control, celular, su gato y su fajo de billetes',
  piezas: 42,
  alt: 'Render 3D del Paqui-Toy Gamer: figura con audífonos, control y celular, un gato naranja y billetes sobre una base con la placa GAMER',
  render: true,
};

export const metadata = metadataFigura(D);

export default function PaquitoyGamerPage() {
  return <PaginaFigura d={D} />;
}
