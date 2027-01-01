'use client';

import { useState } from 'react';
import type { LibraryModel } from '@/lib/library';

/** Caja para comprar un archivo de paga de la biblioteca: correo → Stripe → enlace de descarga. */
export function ComprarArchivo({ model }: { model: LibraryModel }) {
  const v = model.venta!;
  const lic = v.licenciaUsd ?? 0;
  const total = v.usd + lic;
  const paquete = !!model.paquete;
  // Cómo se llama lo físico que NO se lleva (para que quede claro que solo es el archivo).
  const cosa = model.id.startsWith('libro-')
    ? { fisico: 'el libro físico', ninguno: 'ningún libro', impreso: 'el libro impreso' }
    : model.id.startsWith('album-')
      ? { fisico: 'el álbum físico', ninguno: 'ningún álbum', impreso: 'el álbum impreso' }
      : model.id.startsWith('pack-')
        ? { fisico: 'nada físico', ninguno: 'nada', impreso: 'nada impreso' }
        : model.id.startsWith('bombones-')
          ? { fisico: 'la caja física', ninguno: 'ninguna caja', impreso: 'la caja impresa' }
          : { fisico: 'una figura física', ninguno: 'ningún muñeco', impreso: 'la figura impresa' };
  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [web, setWeb] = useState('');
  const [acepto, setAcepto] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const verFisico = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById('comprar-fisico')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pagar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!acepto) {
      setError(`Marca la casilla: este pago es solo por el archivo digital, no por ${paquete ? 'productos impresos' : cosa.impreso}.`);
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
        <strong>⚠️ {paquete ? 'Son ARCHIVOS DIGITALES, no productos físicos.' : `Solo es el ARCHIVO DIGITAL, no ${cosa.fisico}.`}</strong>
        <span>
          {paquete ? 'Compras los archivos' : 'Compras el archivo'} para imprimir en tu impresora 3D. <b>No te llega {cosa.ninguno} a tu casa.</b> Por
          ser descarga digital, no hay devoluciones.
        </span>
        <a href={`#${model.id}`} onClick={verFisico}>
          ¿{paquete ? 'Los' : 'Lo'} quieres ya impres{paquete ? 'os' : 'o'}? Cómpral{paquete ? 'os' : 'o'} aquí abajo ↓
        </a>
      </div>
      <p className="lib-buy__price">
        <strong>US${total}</strong> <span>pago único · descarga inmediata</span>
      </p>
      {lic > 0 && (
        <p className="lib-buy__desglose">
          Archivos US${v.usd} + <a href="/biblioteca/licencia">licencia comercial</a> US${lic} (incluida siempre): puedes vender las figuras impresas.
        </p>
      )}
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
          Entiendo que compro <b>solo {paquete ? 'archivos digitales' : 'el archivo digital'}</b> (3MF y guía en PDF), que{' '}
          <b>
            no incluye{paquete ? 'n' : ''}{' '}
            {paquete ? 'ningún producto físico' : model.id.startsWith('paquitoy') ? 'ninguna figura física' : cosa.impreso}
          </b>{' '}
          y que no hay devoluciones.
          {lic > 0 && (
            <>
              {' '}
              Acepto las <a href="/biblioteca/licencia">reglas de la licencia comercial</a>.
            </>
          )}
        </span>
      </label>
      {error && (
        <p className="lib-buy__err" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={enviando}>
        {enviando ? 'Abriendo el pago…' : `Comprar ${paquete ? 'paquete digital' : 'archivo digital'} · US$${total}`}
      </button>
      <p className="lib-buy__safe">
        Pago seguro con Stripe (tarjeta de crédito o débito). Al pagar descargas en ese momento y te llega el enlace a tu correo.{' '}
        {lic > 0 ? 'Con licencia comercial.' : 'Solo para uso personal.'} Sin devoluciones. <a href="/biblioteca/licencia">Ver licencia</a>
      </p>
    </form>
  );
}
