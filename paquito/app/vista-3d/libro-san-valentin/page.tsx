import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { Visor3D } from '@/components/Visor3D';
import '@/app/tienda/tienda.css';

// Vista previa del visor 3D (aún no está a la venta): no sale en buscadores.
export const metadata: Metadata = { title: 'Vista 3D: Libro de San Valentín | Paquito life 3D', robots: { index: false, follow: false } };

export default function VistaLibro() {
  return (
    <Subpagina>
      <section className="licencia">
        <h1 className="section__title">
          Libro de <span className="hl">San Valentín</span>
        </h1>
        <p className="tienda__lead">Vista previa en 3D. Gíralo con el dedo o el mouse, acércalo y ábrelo.</p>
        <Visor3D
          src="/modelos/libro-san-valentin.glb"
          poster="/modelos/libro-san-valentin.webp"
          alt="Render 3D del libro de San Valentín abierto: página «Capítulo 1, Tú y yo» y página con botones de carta, beso, flor, anillo y corazón"
          width={960}
          height={720}
          nota="Render 3D del modelo armado (los colores reales dependen del filamento)."
        />
      </section>
    </Subpagina>
  );
}
