import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Subpagina } from '@/components/Subpagina';
import { Icon } from '@/components/Icon';
import { waLink } from '@/lib/site';
import { MAX_DESCARGAS, compraPorEnlace, confirmarCompra, modeloDePaga } from '@/lib/compras';
import '@/app/tienda/tienda.css';
import '@/components/hub/hub.css';

export const metadata: Metadata = { title: 'Tus archivos | Paquito life 3D', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

// Al pagar, Stripe regresa aquí con ?s=<sesión>. Confirmamos y mandamos al enlace propio de la compra (?c=&k=),
// el mismo que le llega por correo.
export default async function CompraPage({ searchParams }: { searchParams: Promise<{ s?: string; c?: string; k?: string }> }) {
  const { s = '', c = '', k = '' } = await searchParams;
  if (s.startsWith('cs_')) {
    const compra = await confirmarCompra(s).catch(() => null);
    if (compra?.status === 'pagado') redirect(`/biblioteca/compra?c=${compra.id}&k=${compra.token}`);
    return (
      <Subpagina>
        <section className="tienda__thanks">
          <h1 className="section__title">Estamos confirmando tu pago…</h1>
          <p className="tienda__lead">En unos minutos te llega un correo con el enlace para descargar tus archivos.</p>
          <a className="btn btn--primary" href={waLink('Hola, compré un archivo de la biblioteca y no me ha llegado el enlace')}>
            <Icon name="whatsapp" /> ¿No te llegó? Escríbenos
          </a>
        </section>
      </Subpagina>
    );
  }

  const compra = await compraPorEnlace(c, k);
  const m = compra ? modeloDePaga(compra.modelo) : undefined;
  if (!compra || !m?.venta) {
    return (
      <Subpagina>
        <section className="tienda__thanks">
          <h1 className="section__title">Enlace no válido</h1>
          <p className="tienda__lead">Revisa que lo hayas copiado completo del correo, o escríbenos y te ayudamos.</p>
          <a className="btn btn--primary" href={waLink('Hola, mi enlace de descarga no funciona')}>
            <Icon name="whatsapp" /> Escríbenos por WhatsApp
          </a>
        </section>
      </Subpagina>
    );
  }

  const agotado = compra.descargas >= MAX_DESCARGAS;
  return (
    <Subpagina>
      <section className="tienda__thanks compra">
        <img src={m.thumb} alt="" width={480} height={414} className="compra__img" />
        <h1 className="section__title">
          ¡Gracias! Aquí está tu <span className="hl">{m.title}</span>
        </h1>
        <p className="tienda__lead">También te mandamos este enlace a tu correo para que lo guardes.</p>
        {agotado ? (
          <p className="shop__error">Este enlace ya se usó muchas veces. Escríbenos por WhatsApp y te ayudamos.</p>
        ) : (
          <ul className="compra__files">
            {m.venta.archivos.map((a) => (
              <li key={a.id}>
                <a className="lib-file" href={`/api/biblioteca/descarga?c=${compra.id}&k=${compra.token}&a=${a.id}`}>
                  <span className="lib-file__ext">{a.download.split('.').pop()?.toUpperCase()}</span>
                  <span className="lib-file__text">
                    <strong>
                      {a.label} <small>· {a.size}</small>
                    </strong>
                    <span>{a.hint}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {compra.folio && (
          <p className="compra__nota">
            Tu folio de compra es <strong>{compra.folio}</strong>: va grabado bajo la base de tus archivos 3MF. La primera descarga de cada uno tarda
            unos segundos mientras lo preparamos.
          </p>
        )}
        <p className="compra__nota">
          {compra.licencia_usd > 0 ? (
            <>
              Son archivos digitales para imprimir tú (no incluyen figuras físicas). Con tu <a href="/biblioteca/licencia">licencia comercial</a>{' '}
              puedes vender las figuras impresas; no puedes compartir, revender ni subir los archivos a otras páginas.
            </>
          ) : (
            'Es el archivo digital para imprimirlo tú (no incluye figura física). Uso personal: no compartas ni vendas el archivo ni las impresiones.'
          )}
        </p>
        <a href={`/#${m.id}`}>Ver cómo imprimirlo</a>
      </section>
    </Subpagina>
  );
}
