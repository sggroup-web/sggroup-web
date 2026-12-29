'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { WA_DEFAULT } from '@/lib/site';

/**
 * Activa las animaciones de entrada (.reveal) con un solo IntersectionObserver
 * y muestra el botón flotante de WhatsApp después de la portada.
 * Sin JavaScript, todo el contenido es visible (ver .js en globals.css).
 */
export function Motion() {
  const [showFab, setShowFab] = useState(false);

  useEffect(() => {
    document.documentElement.classList.add('js');
    const els = document.querySelectorAll<HTMLElement>('.reveal');
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );
    els.forEach((el) => io.observe(el));

    const hero = document.getElementById('inicio');
    // En las subpáginas no hay portada: el botón de WhatsApp se ve desde el inicio.
    if (!hero) setShowFab(true);
    const heroIo = hero ? new IntersectionObserver(([e]) => setShowFab(!e.isIntersecting), { threshold: 0.1 }) : null;
    if (hero) heroIo?.observe(hero);

    return () => {
      io.disconnect();
      heroIo?.disconnect();
    };
  }, []);

  return (
    <a
      className={`fab${showFab ? ' is-visible' : ''}`}
      href={WA_DEFAULT}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Cotizar por WhatsApp"
      tabIndex={showFab ? 0 : -1}
    >
      <Icon name="whatsapp" size={28} />
    </a>
  );
}
