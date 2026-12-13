/** Invitación a la calculadora gratis para quienes tienen impresora 3D (se abre con #calculadora). */
export function MakersTeaser() {
  return (
    <section id="makers" className="section makers" aria-labelledby="makers-title">
      <div className="makers__card reveal">
        <div className="makers__copy">
          <p className="eyebrow">Herramienta gratis</p>
          <h2 id="makers-title" className="section__title">
            ¿Tienes impresora 3D? Calcula <span className="hl">cuánto cobrar</span>.
          </h2>
          <p>
            Pon los gramos y el tiempo de tu laminador y te decimos cuánto te cuesta cada pieza, cuánto cobrar y qué precio darle a quien te pide
            varias.
          </p>
          <a className="btn btn--primary" href="#calculadora">
            Abrir la calculadora
          </a>
        </div>
        <ul className="makers__list">
          <li>Filamento, luz y desgaste de la impresora</li>
          <li>Piezas que salen mal y tu tiempo de trabajo</li>
          <li>Una pieza o un lote completo en la cama</li>
          <li>Precios de mayoreo sugeridos</li>
        </ul>
      </div>
    </section>
  );
}
