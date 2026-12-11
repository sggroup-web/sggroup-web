import { Icon } from './Icon';
import { SITE, SOCIALS, WA_DEFAULT } from '@/lib/site';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__top">
        <img src="/brand/logo-dark.webp" alt="Paquito life 3D" width={921} height={402} loading="lazy" className="site-footer__logo" />
        <p>Impresión 3D personalizada, exhibidores con NFC y QR, y archivos STL. Hecho capa por capa en México.</p>
        <ul className="site-footer__social" aria-label="Redes sociales">
          {SOCIALS.map((s) => (
            <li key={s.id}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={`${s.label} ${s.handle}`}>
                <Icon name={s.id} />
              </a>
            </li>
          ))}
          <li>
            <a href={WA_DEFAULT} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${SITE.whatsappDisplay}`}>
              <Icon name="whatsapp" />
            </a>
          </li>
        </ul>
      </div>
      <div className="site-footer__bottom">
        <span>
          © {new Date().getFullYear()} {SITE.name}
        </span>
        <a href="#mi-qr" className="site-footer__link">
          Mi QR: configura tu llavero o entra a tu cuenta
        </a>
        <a href="#privacidad" className="site-footer__link">
          Aviso de privacidad
        </a>
        <a href="#terminos" className="site-footer__link">
          Términos y condiciones
        </a>
        <span>{SITE.domain}</span>
      </div>
    </footer>
  );
}
