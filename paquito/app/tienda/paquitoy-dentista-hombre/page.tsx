import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'dentista-hombre',
  personaje: 'Dentista hombre',
  descripcion: 'un dentista con gorro y uniforme turquesa, su cepillo, su espejo dental y una muela sonriente',
  piezas: 25,
  alt: 'Render 3D del Paqui-Toy Dentista hombre: uniforme y gorro turquesa, cepillo y espejo dental, junto a una muela sonriente sobre una base con la placa DENTISTA',
  render: true,
  archivo: 'US$10',
};

export const metadata = metadataFigura(D);

export default function PaquitoyDentistaHombrePage() {
  return <PaginaFigura d={D} />;
}
