'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Video real del taller. Se reproduce solo si el usuario no pidió reducir movimiento
 * y se pausa cuando sale de la pantalla para ahorrar batería y CPU.
 */
export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !mq.matches) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <div className="hero-video">
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="metadata"
        poster="/video/estafeta-poster.webp"
        width={720}
        height={1280}
        aria-label="Exhibidor impreso en 3D para Tienda Estafeta, recién salido de la impresora"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src="/video/estafeta.webm" type="video/webm" />
        <source src="/video/estafeta.mp4" type="video/mp4" />
      </video>
      <button type="button" className="hero-video__toggle" onClick={toggle} aria-label={playing ? 'Pausar video' : 'Reproducir video'}>
        <span aria-hidden="true" className={playing ? 'ico-pause' : 'ico-play'} />
      </button>
      {reduced && !playing && <span className="hero-video__hint">Toca ▶ para ver el video</span>}
    </div>
  );
}
