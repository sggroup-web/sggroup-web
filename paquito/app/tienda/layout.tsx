import { Icon } from '@/components/Icon';
import { waLink } from '@/lib/site';
import { CanastaLink } from '@/components/tienda/CanastaLink';
import './tienda.css';

export default function TiendaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="tienda">
      <header className="tienda__top">
        <a href="/" className="tienda__brand" aria-label="Ir al inicio de Paquito life 3D">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        <nav className="tienda__nav" aria-label="Tienda">
          <a href="/">Inicio</a>
          <a href="/tienda" className="tienda__nav-tienda">
            Tienda
          </a>
          <CanastaLink />
          <a className="btn btn--ghost btn--sm" href={waLink('Hola, tengo una duda sobre la tienda')} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" /> Dudas
          </a>
        </nav>
      </header>
      {children}
      <footer className="tienda__foot">
        <a href="/">← Volver a Paquito life 3D</a>
        <span>
          ¿Buscas algo con tu logo, por mayoreo o una pieza a la medida?{' '}
          <a href={waLink('Hola, quiero cotizar una pieza personalizada')} target="_blank" rel="noopener noreferrer">
            Cotiza por WhatsApp
          </a>
        </span>
      </footer>
    </div>
  );
}
