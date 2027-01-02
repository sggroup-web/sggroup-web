import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'fotografo',
  personaje: 'Fotógrafo',
  descripcion: 'un fotógrafo de chamarra celeste con su cámara en las manos y una lámpara de estudio en su tripié',
  piezas: 28,
  alt: 'Render 3D del Paqui-Toy Fotógrafo: figura de chamarra celeste con una cámara en las manos y una lámpara de estudio en tripié sobre una base con la placa FOTÓGRAFO',
  render: true,
};

export const metadata = metadataFigura(D);

export default function PaquitoyFotografoPage() {
  return <PaginaFigura d={D} />;
}
