'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import { formatMxn, planById, type PlanId } from '@/lib/plans';
import { waLink } from '@/lib/site';

type Slide = 'page' | 'domain' | 'print';
const EVERY_MS = 6000;

/**
 * Anuncio animado en «Mi cuenta» para quien está en el plan gratis (o en uno que no lo incluye todo):
 * enseña con un ejemplo en movimiento la página con varios botones, el dominio propio y el QR impreso en 3D.
 * Cambia sola cada 6 s (se detiene al pasar el dedo/ratón o con «reducir movimiento» del celular).
 */
export function UpgradePromo({ plan, onShowPlans }: { plan: PlanId | null; onShowPlans: () => void }) {
  const slides = useMemo<Slide[]>(() => {
    const p = planById(plan);
    return [...(p?.linkPage ? [] : (['page'] as const)), ...(p?.customDomain ? [] : (['domain'] as const)), 'print'];
  }, [plan]);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    if (paused || reduced || slides.length < 2) return;
    const t = setTimeout(() => setI((n) => (n + 1) % slides.length), EVERY_MS);
    return () => clearTimeout(t);
  }, [i, paused, reduced, slides.length]);

  const slide = slides[i % slides.length];
  const negocio = planById('negocio')!;
  const marca = planById('marca')!;

  return (
    <section
      className="myqr-card promo"
      aria-roledescription="carrusel"
      aria-label="Lo que puedes hacer con un plan"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="promo__stage" key={slide}>
        <div className="promo__phone" aria-hidden="true">
          {slide === 'page' && <PageDemo />}
          {slide === 'domain' && <DomainDemo />}
          {slide === 'print' && <img className="promo__photo" src="/work/barber-1930-480.webp" alt="" width={480} height={480} />}
        </div>
        <div className="promo__text" aria-live={paused ? 'polite' : 'off'}>
          {slide === 'page' && (
            <>
              <p className="eyebrow">Planes Negocio y Marca propia</p>
              <h3 className="account__h3">Todos tus enlaces en un solo QR</h3>
              <p>Al escanearlo se abre una página con tu logo, tu portada y botones para WhatsApp, Instagram, tu menú y más.</p>
              <button type="button" className="btn btn--primary btn--sm" onClick={onShowPlans}>
                Lo quiero · desde {formatMxn(negocio.price)}/mes
              </button>
            </>
          )}
          {slide === 'domain' && (
            <>
              <p className="eyebrow">Plan Marca propia</p>
              <h3 className="account__h3">Tus QR con el nombre de tu negocio</h3>
              <p>
                Tus clientes ven <strong>qr.tunegocio.com</strong> al escanear. Da más confianza. Si no tienes dominio, te damos uno con tu nombre.
              </p>
              <button type="button" className="btn btn--primary btn--sm" onClick={onShowPlans}>
                Lo quiero · {formatMxn(marca.price)}/mes
              </button>
            </>
          )}
          {slide === 'print' && (
            <>
              <p className="eyebrow">Impresión 3D</p>
              <h3 className="account__h3">Tu QR en un exhibidor o llavero 3D</h3>
              <p>Lo imprimimos con tu logo y colores, listo para tu mostrador, con NFC si quieres.</p>
              <a
                className="btn btn--primary btn--sm"
                href={waLink('Hola Paquito life 3D, quiero mi QR impreso en 3D (exhibidor o llaveros).')}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="whatsapp" size={18} /> Cotizar por WhatsApp
              </a>
            </>
          )}
        </div>
      </div>

      {slides.length > 1 && (
        <div className="promo__dots" role="group" aria-label="Elegir ejemplo">
          {slides.map((s, n) => (
            <button
              key={s}
              type="button"
              className={`promo__dot${n === i % slides.length ? ' is-on' : ''}`}
              aria-label={`Ejemplo ${n + 1} de ${slides.length}`}
              aria-current={n === i % slides.length}
              onClick={() => setI(n)}
            >
              {!paused && !reduced && n === i % slides.length && <span className="promo__bar" />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Mini página de enlaces animada: aparece la portada, el logo y los botones uno por uno; luego "tocan" WhatsApp. */
function PageDemo() {
  return (
    <div className="demo-page">
      <div className="demo-page__cover" />
      <div className="demo-page__logo">T</div>
      <p className="demo-page__title">Tacos Don Paco</p>
      <span className="demo-page__btn demo-page__btn--1">
        <Icon name="whatsapp" size={14} /> Pedir por WhatsApp
      </span>
      <span className="demo-page__btn demo-page__btn--2">
        <Icon name="instagram" size={14} /> Instagram
      </span>
      <span className="demo-page__btn demo-page__btn--3">
        <Icon name="arrow" size={14} /> Ver el menú
      </span>
      <span className="demo-page__tap" />
    </div>
  );
}

/** Barra del navegador que escribe qr.tunegocio.com y luego muestra la página del negocio. */
function DomainDemo() {
  return (
    <div className="demo-domain">
      <div className="demo-domain__bar">
        <span className="demo-domain__lock">🔒</span>
        <span className="demo-domain__url">qr.tunegocio.com</span>
      </div>
      <div className="demo-domain__body">
        <div className="demo-domain__logo">TU</div>
        <p>Tu Negocio</p>
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
