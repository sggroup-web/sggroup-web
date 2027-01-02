import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'dentista-mujer',
  personaje: 'Dentista mujer',
  descripcion: 'una dentista con gorro y uniforme turquesa, su cepillo, su espejo dental y una muela sonriente',
  piezas: 25,
  alt: 'Render 3D del Paqui-Toy Dentista mujer: uniforme y gorro turquesa, cepillo y espejo dental, junto a una muela sonriente sobre una base con la placa DENTISTA',
  render: true,
  archivo: 'US$10',
};

export const metadata = metadataFigura(D);

export default function PaquitoyDentistaMujerPage() {
  return <PaginaFigura d={D} />;
}
