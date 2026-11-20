'use client';

import { Icon } from './Icon';
import { SITE, waLink } from '@/lib/site';

const PRODUCTS = [
  'Regalo personalizado',
  'Esferas navideñas con nombre',
  'Llaveros',
  'Exhibidor con NFC y QR para negocio',
  'Logo 3D en relieve',
  'Trofeo o reconocimiento',
  'Archivo STL',
  'Otro',
];

// Misma idea que los formularios de SG Group: arma el mensaje y abre WhatsApp.
function buildMessage(fd: FormData) {
  const get = (k: string) => String(fd.get(k) ?? '').trim();
  const lines = [
    'Hola Paquito life 3D, quiero cotizar una pieza.',
    '',
    `Nombre: ${get('nombre') || 'No indicado'}`,
    `Qué quiero: ${get('producto') || 'No indicado'}`,
  ];
  if (get('cantidad')) lines.push(`Cantidad: ${get('cantidad')}`);
  if (get('fecha')) lines.push(`Para cuándo: ${get('fecha')}`);
  lines.push(`Detalles: ${get('detalles') || 'No indicado'}`);
  return lines.join('\n');
}

export function ContactForm() {
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    window.open(waLink(buildMessage(new FormData(form))), '_blank', 'noopener');
  };

  return (
    <section id="contacto" className="section contact" aria-labelledby="contacto-title">
      <div className="contact__intro reveal">
        <p className="eyebrow eyebrow--light">Cotiza sin compromiso</p>
        <h2 id="contacto-title" className="section__title">
          ¿Qué quieres <span className="hl">imprimir?</span>
        </h2>
        <p>
          Llena lo que sepas y te llevamos a WhatsApp con el mensaje listo. Ahí mismo puedes mandarnos fotos, tu logo o tu
          archivo.
        </p>
        <p className="contact__direct">
          <Icon name="whatsapp" />
          <a href={waLink('Hola Paquito life 3D')} target="_blank" rel="noopener noreferrer">
            {SITE.whatsappDisplay}
          </a>
        </p>
        <img className="contact__mascot" src="/brand/paquito.webp" alt="" width={311} height={420} loading="lazy" />
      </div>

      <form className="form extrude reveal" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="f-nombre">Tu nombre</label>
          <input id="f-nombre" name="nombre" autoComplete="name" required />
        </div>
        <div className="field">
          <label htmlFor="f-producto">¿Qué te interesa?</label>
          <select id="f-producto" name="producto" required defaultValue="">
            <option value="" disabled>
              Elige una opción
            </option>
            {PRODUCTS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="f-cantidad">
              Cantidad <span className="opt">(opcional)</span>
            </label>
            <input id="f-cantidad" name="cantidad" type="number" min={1} inputMode="numeric" />
          </div>
          <div className="field">
            <label htmlFor="f-fecha">
              ¿Para cuándo? <span className="opt">(opcional)</span>
            </label>
            <input id="f-fecha" name="fecha" placeholder="Ej. 15 de diciembre" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="f-detalles">Cuéntanos tu idea</label>
          <textarea
            id="f-detalles"
            name="detalles"
            rows={4}
            required
            placeholder="Nombres, colores, tamaño, tu logo o la red social a la que debe llevar el NFC…"
          />
        </div>
        <button type="submit" className="btn btn--primary btn--lg btn--block">
          <Icon name="whatsapp" />
          Enviar por WhatsApp
        </button>
        <p className="form__note">Se abrirá WhatsApp con tu mensaje. No guardamos tus datos en este sitio.</p>
      </form>
    </section>
  );
}
