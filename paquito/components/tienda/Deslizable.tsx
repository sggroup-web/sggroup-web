'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../Icon';

/**
 * Carrusel de la tienda en la página principal (igual que el de Trabajos):
 * se desliza con el dedo o las flechas y avanza solo; se pausa al tocarlo, al pasar el mouse o fuera de pantalla.
 */
export function Deslizable({ n, children }: { n: number; children: ReactNode }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(0);

  const paso = () => {
    const t = trackRef.current;
    return t?.firstElementChild ? (t.firstElementChild as HTMLElement).offsetWidth + 20 : 0;
  };
  const slide = useCallback((dir: 1 | -1) => {
    const t = trackRef.current;
    if (!t) return;
    const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 8;
    if (dir === 1 && atEnd) t.scrollTo({ left: 0, behavior: 'smooth' });
    else if (dir === -1 && t.scrollLeft <= 8) t.scrollTo({ left: t.scrollWidth, behavior: 'smooth' });
    else t.scrollBy({ left: dir * paso(), behavior: 'smooth' });
  }, []);
  const onScroll = () => {
    const t = trackRef.current;
    if (!t || !paso()) return;
    const atEnd = t.scrollLeft + t.clientWidth >= t.scrollWidth - 8;
    setActive(atEnd ? n - 1 : Math.round(t.scrollLeft / paso()));
  };

  useEffect(() => {
    const t = trackRef.current;
    if (!t) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(t);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (paused || !visible) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => slide(1), 4000);
    return () => window.clearInterval(timer);
  }, [paused, visible, slide]);

  return (
    <>
      <div
        className="carousel deslizable"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onTouchEnd={() => setPaused(false)}
      >
        <ul className="catalogo catalogo--deslizar" ref={trackRef} onScroll={onScroll} aria-label="Productos de la tienda">
          {children}
        </ul>
        <button type="button" className="carousel__btn carousel__btn--prev" onClick={() => slide(-1)} aria-label="Ver productos anteriores">
          <Icon name="chevron-left" />
        </button>
        <button type="button" className="carousel__btn carousel__btn--next" onClick={() => slide(1)} aria-label="Ver más productos">
          <Icon name="chevron-right" />
        </button>
      </div>
      <div className="carousel__dots deslizable__dots" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={i === active ? 'is-on' : ''} />
        ))}
      </div>
    </>
  );
}
