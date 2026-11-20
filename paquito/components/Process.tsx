const STEPS = [
  {
    title: 'Cuéntanos tu idea',
    text: 'Mándanos por WhatsApp una foto, un boceto, tu logo o solo la idea. Te orientamos sobre tamaño, colores y material.',
  },
  {
    title: 'Diseñamos contigo',
    text: 'Modelamos la pieza en 3D y te mostramos una vista previa para ajustar detalles antes de imprimir.',
  },
  {
    title: 'Imprimimos capa por capa',
    text: 'La pieza se fabrica en multicolor. Revisamos cada detalle y hacemos el acabado a mano.',
  },
  {
    title: 'La recibes',
    text: 'Acordamos contigo la entrega o el envío. Si lleva NFC o QR, te la entregamos ya configurada.',
  },
];

export function Process() {
  return (
    <section id="proceso" className="section process" aria-labelledby="proceso-title">
      <div className="section__head reveal">
        <p className="eyebrow">Cómo funciona</p>
        <h2 id="proceso-title" className="section__title">
          De la idea a tus manos, <span className="hl">en cuatro capas.</span>
        </h2>
      </div>

      <ol className="process__steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="step reveal" style={{ '--d': `${i * 120}ms` } as React.CSSProperties}>
            <span className="step__layer" aria-hidden="true">
              {Array.from({ length: i + 1 }).map((_, k) => (
                <i key={k} />
              ))}
            </span>
            <span className="step__n">Paso {i + 1}</span>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
