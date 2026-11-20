export default function NotFound() {
  return (
    <main className="not-found">
      <img src="/brand/paquito.webp" alt="" width={311} height={420} />
      <p className="eyebrow">Error 404</p>
      <h1 className="section__title">Esta página todavía no sale de la impresora.</h1>
      <a className="btn btn--primary" href="/">
        Volver al inicio
      </a>
    </main>
  );
}
