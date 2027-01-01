import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { Icon } from '@/components/Icon';
import { SITE, waLink } from '@/lib/site';
import { LICENCIA_USD } from '@/lib/library';
import '@/app/tienda/tienda.css';

export const metadata: Metadata = {
  title: 'Licencia de los archivos | Paquito life 3D',
  description:
    'Qué puedes hacer con los archivos 3D que compras en Paquito life 3D: uso personal y licencia comercial para vender las figuras impresas.',
  alternates: { canonical: '/biblioteca/licencia' },
  openGraph: { title: 'Licencia de los archivos | Paquito life 3D', url: `${SITE.url}/biblioteca/licencia` },
};

export default function Licencia() {
  return (
    <Subpagina>
      <section className="licencia">
        <h1 className="section__title">
          Licencia de los <span className="hl">archivos</span>
        </h1>
        <p className="tienda__lead">
          Qué puedes hacer con los archivos 3D que compras en {SITE.name}. Los diseños siguen siendo de {SITE.name}: lo que compras es el permiso para
          usarlos.
        </p>

        <h2>Archivo suelto: uso personal</h2>
        <ul>
          <li>✅ Imprimir las figuras que quieras para ti, tu familia o para regalar.</li>
          <li>❌ Vender las figuras impresas.</li>
          <li>❌ Compartir, revender o subir el archivo a otras páginas, grupos o redes.</li>
        </ul>

        <h2>Paquete: licencia comercial incluida (US${LICENCIA_USD})</h2>
        <p>Todos los paquetes incluyen la licencia comercial; se cobra en el mismo pago.</p>
        <ul>
          <li>✅ Vender las figuras impresas de los diseños del paquete, sin límite de piezas, en tu tienda, bazar o redes.</li>
          <li>✅ Venderlas armadas, para armar o pintadas.</li>
          <li>❌ Compartir, revender o subir los archivos (3MF, STL, guías) a otras páginas, grupos o redes.</li>
          <li>❌ Decir que el diseño es tuyo o usar el nombre {SITE.name} como si fueras nosotros.</li>
          <li>❌ Pasar la licencia a otra persona o negocio: es solo para quien compró.</li>
        </ul>

        <h2>Folio grabado</h2>
        <p>
          Cada archivo vendido lleva grabado bajo la base el folio de su compra (por ejemplo,{' '}
          <strong style={{ whiteSpace: 'nowrap' }}>PL3D C-7K2X9</strong>). Solo es un número: no lleva tu nombre ni tu correo. Si un archivo aparece
          compartido o a la venta en otro lado, con el folio sabemos de qué compra salió y la licencia de esa compra se cancela.
        </p>

        <h2>Lo que no incluye</h2>
        <ul>
          <li>Ninguna figura física: son archivos digitales para imprimir tú.</li>
          <li>Devoluciones: por ser descarga digital, no hay devoluciones.</li>
        </ul>

        <p>
          <a className="btn btn--primary" href={waLink('Hola, tengo una duda sobre la licencia de los archivos')}>
            <Icon name="whatsapp" /> ¿Dudas? Escríbenos
          </a>
        </p>
      </section>
    </Subpagina>
  );
}
