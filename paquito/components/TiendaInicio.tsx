import { Icon } from './Icon';
import { Catalogo, Ventajas } from './tienda/Catalogo';

/** La tienda en la página principal: lo primero después de la portada. */
export function TiendaInicio() {
  return (
    <section id="tienda" className="section tienda-inicio" aria-labelledby="tienda-title">
      <div className="section__head reveal">
        <p className="eyebrow">Tienda en línea</p>
        <h2 id="tienda-title" className="section__title">
          Compra en línea y te lo <span className="hl">llevamos</span>
        </h2>
        <p className="section__lead">Elige tu producto, personalízalo y paga con tarjeta. Lo imprimimos nosotros y te lo entregamos o enviamos.</p>
      </div>
      <Ventajas />
      <Catalogo titulo="h3" deslizar />
      <p className="tienda-inicio__more">
        <a className="btn btn--ghost" href="/tienda">
          Entrar a la tienda <Icon name="arrow" size={20} />
        </a>
      </p>
    </section>
  );
}
