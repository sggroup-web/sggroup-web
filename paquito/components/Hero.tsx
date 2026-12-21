import { HeroVideo } from './HeroVideo';
import { Icon } from './Icon';
import { InstallApp } from './InstallApp';
import { WA_DEFAULT } from '@/lib/site';

export function Hero() {
  return (
    <section id="inicio" className="hero" aria-labelledby="hero-title">
      <div className="hero__layers" aria-hidden="true" />

      <div className="hero__copy">
        {/* El logo se "imprime" capa por capa al cargar. */}
        <div className="print-logo">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} fetchPriority="high" />
          <span className="print-logo__nozzle" aria-hidden="true" />
        </div>

        <p className="eyebrow">Impresión 3D · Personalizados · NFC y QR</p>
        <h1 id="hero-title" className="hero__title">
          Ideas que se imprimen <span className="hl">capa por capa.</span>
        </h1>
        <p className="hero__lead">
          Diseñamos e imprimimos en 3D regalos con nombre, exhibidores con NFC y QR para tu negocio, logos en relieve, trofeos y llaveros. Multicolor,
          a tu medida.
        </p>

        <div className="hero__actions">
          <a className="btn btn--primary btn--lg" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" />
            Cotiza tu pieza
          </a>
          <a className="btn btn--ghost btn--lg" href="#trabajos">
            Ver trabajos
            <Icon name="arrow" size={20} />
          </a>
        </div>

        <ul className="hero__chips" aria-label="Lo que hacemos">
          <li>Multicolor</li>
          <li>Con tu nombre o logo</li>
          <li>Tecnología NFC</li>
        </ul>

        <InstallApp />
      </div>

      <div className="hero__media">
        <div className="hero__bed extrude">
          <HeroVideo />
        </div>
        <img className="hero__mascot" src="/brand/paquito.webp" alt="" width={311} height={420} />
        <p className="hero__caption">
          <span className="dot" aria-hidden="true" /> Recién impreso: exhibidor para Tienda Estafeta
        </p>
      </div>
    </section>
  );
}
