'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { SITE, SOCIALS } from '@/lib/site';
import { workSrc } from '@/lib/work';
import './bazar.css';

/** Frases que van cambiando debajo del logo. */
const WORDS = [
  'Llaveros con NFC y QR',
  'Esferas con tu nombre',
  'Regalos personalizados',
  'Logos y exhibidores para negocio',
  'Trofeos y reconocimientos',
];

/** Fotos reales de trabajos (las mismas de la página) para la tira de abajo. */
const PHOTOS = [
  'llaveros-spotify',
  'barber-1930',
  'trofeo-corona',
  'ninas-bien-llavero',
  'estafeta-exhibidor',
  'llaveros-redes',
  'arol-logo',
  'ninas-bien-exhibidor',
];

type WakeLock = { release: () => Promise<void> };

/**
 * Pantalla para poner el iPad en el puesto del bazar: logo a la izquierda, QR de todas las redes a la derecha
 * y movimiento constante. Al tocarla se pone en pantalla completa y evita que el iPad se apague.
 */
export function BazarScreen({ qrSvg }: { qrSvg: string }) {
  const [word, setWord] = useState(0);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const t = setInterval(() => setWord((w) => (w + 1) % WORDS.length), 2600);
    return () => clearInterval(t);
  }, []);

  // Mantener la pantalla encendida (iPadOS 16.4+). Se vuelve a pedir al regresar a la pestaña.
  useEffect(() => {
    let lock: WakeLock | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLock> } };
    const ask = async () => {
      try {
        if (nav.wakeLock && document.visibilityState === 'visible') lock = await nav.wakeLock.request('screen');
      } catch {
        /* sin permiso: el usuario puede desactivar el bloqueo automático en Ajustes */
      }
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      document.removeEventListener('visibilitychange', ask);
      lock?.release().catch(() => {});
    };
  }, []);

  const goFull = () => {
    setHint(false);
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (document.fullscreenElement) return;
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    else el.webkitRequestFullscreen?.();
  };

  const strip = [...PHOTOS, ...PHOTOS];

  return (
    <main className="bazar" onClick={goFull}>
      <div className="bazar__bg" aria-hidden="true">
        <span className="bazar__blob bazar__blob--1" />
        <span className="bazar__blob bazar__blob--2" />
        <span className="bazar__blob bazar__blob--3" />
        <span className="bazar__ring bazar__ring--1" />
        <span className="bazar__ring bazar__ring--2" />
        <span className="bazar__cube bazar__cube--1" />
        <span className="bazar__cube bazar__cube--2" />
        <span className="bazar__cube bazar__cube--3" />
      </div>

      <section className="bazar__brand">
        <img className="bazar__logo" src="/brand/logo.webp" alt={SITE.name} width={921} height={402} />
        <p className="bazar__tag">Impresión 3D personalizada</p>
        <div className="bazar__words" aria-live="polite">
          {WORDS.map((w, i) => (
            <span key={w} className={i === word ? 'is-on' : ''}>
              {w}
            </span>
          ))}
        </div>
        <ul className="bazar__nets">
          {SOCIALS.map((s, i) => (
            <li key={s.id} className={`bazar__net bazar__net--${s.id}`} style={{ animationDelay: `${i * 0.4}s` }}>
              <Icon name={s.id} size={26} />
              {s.handle}
            </li>
          ))}
        </ul>
        <img className="bazar__mascot" src="/brand/paquito.webp" alt="" width={311} height={420} />
      </section>

      <section className="bazar__qrwrap">
        <span className="bazar__badge">¡Escanéame! 📱</span>
        <div className="bazar__qr">
          <div className="bazar__code" dangerouslySetInnerHTML={{ __html: qrSvg }} />
          <span className="bazar__scan" aria-hidden="true" />
          <span className="bazar__corner bazar__corner--tl" aria-hidden="true" />
          <span className="bazar__corner bazar__corner--tr" aria-hidden="true" />
          <span className="bazar__corner bazar__corner--bl" aria-hidden="true" />
          <span className="bazar__corner bazar__corner--br" aria-hidden="true" />
        </div>
        <p className="bazar__cta">
          Todas mis redes
          <br />
          <b>en un solo lugar</b>
        </p>
        <p className="bazar__how">Abre la cámara de tu celular y apunta aquí</p>
      </section>

      <div className="bazar__strip" aria-hidden="true">
        <div className="bazar__track">
          {strip.map((slug, i) => (
            <img key={`${slug}-${i}`} src={workSrc(slug, 480)} alt="" width={160} height={213} />
          ))}
        </div>
      </div>

      {hint && <p className="bazar__hint">Toca la pantalla para verla completa</p>}
    </main>
  );
}
