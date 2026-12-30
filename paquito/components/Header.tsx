'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';
import { WA_DEFAULT } from '@/lib/site';
import { CanastaLink } from './tienda/CanastaLink';

const LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/tienda', label: 'Tienda', destacado: true },
  { href: '/#trabajos', label: 'Trabajos' },
  { href: '/a-tu-medida', label: 'A tu medida' },
  { href: '/nfc-qr', label: 'NFC y QR' },
  { href: '/material', label: 'Material de apoyo' },
  { href: '/#contacto', label: 'Contacto' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className={`site-header${scrolled || path !== '/' ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <a className="site-header__brand" href="/" aria-label="Paquito life 3D, ir al inicio" onClick={() => setOpen(false)}>
        <img src="/brand/logo.webp" alt="" width={921} height={402} />
      </a>

      <nav id="menu-principal" className="site-nav" aria-label="Principal">
        <ul>
          {LINKS.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={l.destacado ? 'site-nav__tienda' : undefined}
                aria-current={l.href === path ? 'page' : undefined}
                onClick={() => setOpen(false)}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <a className="btn btn--primary site-nav__cta" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
          <Icon name="whatsapp" size={20} />
          Cotizar
        </a>
      </nav>

      <CanastaLink className="site-header__canasta" />

      <button
        type="button"
        className="site-header__toggle"
        aria-expanded={open}
        aria-controls="menu-principal"
        aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name={open ? 'close' : 'menu'} size={26} />
      </button>
    </header>
  );
}
