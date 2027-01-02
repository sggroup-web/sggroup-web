import { PaginaFigura, metadataFigura, type DatosFigura } from '@/components/tienda/PaginaFigura';

const D: DatosFigura = {
  id: 'mecatronica',
  personaje: 'Mecatrónica',
  descripcion: 'una ingeniera mecatrónica con casco amarillo, lentes, su llave, su tableta y un brazo robótico',
  piezas: 32,
  alt: 'Render 3D del Paqui-Toy Mecatrónica: ingeniera con casco amarillo, lentes, llave y tableta, junto a un brazo robótico naranja sobre una base con la placa MECATRÓNICA',
  render: true,
  archivo: 'US$10',
};

export const metadata = metadataFigura(D);

export default function PaquitoyMecatronicaPage() {
  return <PaginaFigura d={D} />;
}
