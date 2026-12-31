import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'novios',
  personaje: 'Novios',
  descripcion: 'él con chamarra roja y su ramo de rosas, ella con blusa rosa y su caja de chocolates, tomados de la mano junto a un corazón «Te amo»',
  piezas: 46,
  alt: 'Render 3D del Paqui-Toy Novios: pareja tomada de la mano, él con ramo de rosas y ella con chocolates, junto a un corazón «Te amo» sobre una base con la placa NOVIOS',
  render: true,
  medida: 'Unos 15 cm de alto, sobre una base de 19 × 7 cm. Son dos figuras en la misma base.',
  archivo: 'US$15',
};

export const metadata = metadataFigura(D);

export default function PaquitoyNoviosPage() {
  return <PaginaFigura d={D} />;
}
