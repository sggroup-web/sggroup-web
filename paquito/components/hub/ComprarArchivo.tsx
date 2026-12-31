'use client';

import { useState } from 'react';
import type { LibraryModel } from '@/lib/library';

/** Caja para comprar un archivo de paga de la biblioteca: correo → Stripe → enlace de descarga. */
export function ComprarArchivo({ model }: { model: LibraryModel }) {
  const v = model.venta!;
  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [web, setWeb] = useState('');
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const pagar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!acepto) {
      setError('Marca la casilla: este pago es solo por el archivo digital, no por la figura impresa.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Escribe tu correo: ahí te llega el enlace de descarga.');
      return;
    }
    setEnviando(true);
    try {
      const r = await fetch('/api/biblioteca/compra', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelo: model.id, email, nombre, web, acepto }),
      });
      const d = await r.json();
      if (d.url) {
        window.location.href = d.url;
        return;
      }
      setError(d.error ?? 'No pudimos abrir el pago. Intenta de nuevo.');
    } catch {
      setError('Sin conexión. Intenta de nuevo.');
    }
    setEnviando(false);
  };

  return (
    <form className="lib-buy" onSubmit={pagar} noValidate>
      <div className="lib-buy__aviso" role="note">
        <strong>⚠️ Solo es el ARCHIVO DIGITAL, no una figura física.</strong>
        <span>
          Compras el archivo para imprimirlo tú en tu impresora 3D. <b>No te llega ningún muñeco a tu casa.</b> Por ser descarga digital, no hay
          devoluciones.
        </span>
        <a href={`/tienda/${model.id}`}>¿Lo quieres ya impreso? Pídelo en la tienda →</a>
      </div>
      <p className="lib-buy__price">
        <strong>US${v.usd}</strong> <span>pago único · descarga inmediata</span>
      </p>
      <p className="lib-buy__lleva">Incluye:</p>
      <ul>
        {v.archivos.map((a) => (
          <li key={a.id}>
            {a.label} <small>· {a.size}</small>
          </li>
        ))}
      </ul>
      <label>
        Tu correo (ahí te llega el enlace)
        <input type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label>
        Tu nombre (opcional)
        <input type="text" autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} />
      </label>
      <input className="lib-buy__trap" tabIndex={-1} aria-hidden="true" autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} />
      <label className="lib-buy__check">
        <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
        <span>
          Entiendo que compro <b>solo el archivo digital</b> (3MF y guía en PDF), que <b>no incluye ninguna figura física</b> y que no hay
          devoluciones.
        </span>
      </label>
      {error && (
        <p className="lib-buy__err" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={enviando}>
        {enviando ? 'Abriendo el pago…' : `Comprar archivo digital · US$${v.usd}`}
      </button>
      <p className="lib-buy__safe">
        Pago seguro con Stripe (tarjeta de crédito o débito). Al pagar descargas en ese momento y te llega el enlace a tu correo. Solo para uso
        personal. Sin devoluciones.
      </p>
    </form>
  );
}
