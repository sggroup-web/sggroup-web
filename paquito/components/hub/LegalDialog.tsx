'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LEGAL } from '@/lib/legal';
import { FIRST_MONTH_OFF, FREE_QR_LIMIT, PLANS } from '@/lib/plans';
import { SITE, waLink } from '@/lib/site';
import './hub.css';

type Doc = 'privacidad' | 'terminos';
const DOCS: Record<Doc, string> = { privacidad: 'Aviso de privacidad', terminos: 'Términos y condiciones' };

const readDoc = (): Doc | null => {
  const h = window.location.hash.slice(1);
  return h === 'privacidad' || h === 'terminos' ? h : null;
};

/** Aviso de privacidad y Términos: se abren encima de la página principal con #privacidad y #terminos. */
export function LegalDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [doc, setDoc] = useState<Doc | null>(null);
  // Dirección de donde se abrió (p. ej. #mi-qr), para regresar ahí al cerrar.
  const back = useRef('');

  useEffect(() => {
    const check = (e?: HashChangeEvent) => {
      const next = readDoc();
      if (next && e) {
        const old = new URL(e.oldURL).hash;
        if (!/^#(privacidad|terminos)$/.test(old)) back.current = old;
      }
      setDoc(next);
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (doc && !d.open) d.showModal();
    if (!doc && d.open) d.close();
    if (doc) {
      d.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
    } else if (!d.ownerDocument.querySelector('dialog[open]')) {
      document.documentElement.style.overflow = '';
    }
  }, [doc]);

  const close = useCallback(() => {
    setDoc(null);
    if (readDoc()) window.history.replaceState(null, '', `${window.location.pathname}${back.current}`);
    back.current = '';
  }, []);

  return (
    <dialog ref={ref} className="hub legal" aria-labelledby="legal-title" onClose={() => doc && close()}>
      {doc && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span className="hub__title">{DOCS[doc]}</span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>
          <article className="legal__body">
            <h1 id="legal-title">{DOCS[doc]}</h1>
            <p className="legal__date">Última actualización: {LEGAL.actualizado}</p>
            {doc === 'privacidad' ? <Privacy /> : <Terms />}
            <p className="legal__switch">
              {doc === 'privacidad' ? <a href="#terminos">Ver Términos y condiciones</a> : <a href="#privacidad">Ver Aviso de privacidad</a>}
            </p>
          </article>
        </>
      )}
    </dialog>
  );
}

function Contact() {
  return LEGAL.correo ? (
    <>
      escribiendo a <a href={`mailto:${LEGAL.correo}`}>{LEGAL.correo}</a> o por{' '}
      <a href={waLink(`Hola ${SITE.name}, tengo una solicitud sobre mis datos personales.`)} target="_blank" rel="noopener noreferrer">
        WhatsApp ({SITE.whatsappDisplay})
      </a>
    </>
  ) : (
    <>
      escribiéndonos por{' '}
      <a href={waLink(`Hola ${SITE.name}, tengo una solicitud sobre mis datos personales.`)} target="_blank" rel="noopener noreferrer">
        WhatsApp ({SITE.whatsappDisplay})
      </a>
    </>
  );
}

function Privacy() {
  return (
    <>
      <h2>1. Quién es responsable de tus datos</h2>
      <p>
        {LEGAL.responsable ? (
          <>
            <strong>{LEGAL.responsable}</strong>, con el nombre comercial <strong>{SITE.name}</strong>
          </>
        ) : (
          <strong>{SITE.name}</strong>
        )}
        {LEGAL.domicilio && <>, con domicilio en {LEGAL.domicilio}</>}, es responsable del uso y protección de tus datos personales, conforme a la Ley
        Federal de Protección de Datos Personales en Posesión de los Particulares.
        {LEGAL.correo && (
          <>
            {' '}
            Correo de contacto: <a href={`mailto:${LEGAL.correo}`}>{LEGAL.correo}</a>.
          </>
        )}
      </p>

      <h2>2. Qué datos usamos</h2>
      <ul>
        <li>
          <strong>Si creas una cuenta:</strong> tu correo electrónico y tu contraseña (la contraseña se guarda cifrada; nadie, ni nosotros, puede
          leerla).
        </li>
        <li>
          <strong>Si contratas un plan:</strong> el plan elegido, su estado y fechas de cobro. Los datos de tu tarjeta los captura y guarda
          directamente Stripe o Mercado Pago; nosotros no los vemos ni los guardamos.
        </li>
        <li>
          <strong>Tus códigos QR y llaveros:</strong> el nombre que les pongas, a dónde llevan (tu WhatsApp, redes, enlaces o página de enlaces) y, si
          usas un dominio propio, ese dominio.
        </li>
        <li>
          <strong>Escaneos:</strong> cuando alguien escanea un QR guardamos solo la fecha y hora, si fue con QR o NFC, el tipo de celular (iPhone,
          Android u otro) y la ciudad y estado aproximados que indica su red de internet. No guardamos la dirección IP, la ubicación exacta (GPS) ni
          quién lo escaneó. Si el QR lleva a una página de enlaces, también contamos qué botón tocan (con los mismos datos).
        </li>
        <li>
          <strong>Si nos escribes</strong> por el formulario o por WhatsApp: lo que tú nos compartas (nombre, pedido, fechas). El formulario no se
          guarda en la página: solo abre WhatsApp con tu mensaje.
        </li>
        <li>
          <strong>Si comentas una palabra clave en nuestro Instagram o Facebook</strong> (por ejemplo, para pedir un archivo gratis): tu nombre de
          usuario, el texto del comentario y los identificadores que nos da Meta, para mandarte por mensaje privado lo que pediste. Se borran solos a
          los 90 días.
        </li>
      </ul>
      <p>No pedimos datos sensibles (salud, religión, origen, etc.). Por favor no los pongas en tus QR ni en tus mensajes.</p>

      <h2>3. Para qué los usamos</h2>
      <ul>
        <li>Darte acceso a tu cuenta y hacer que tus QR y llaveros funcionen.</li>
        <li>Cobrar tu plan y avisarte de pagos, renovaciones o problemas con tu cuenta.</li>
        <li>Mostrarte las estadísticas de tus QR (en los planes de pago).</li>
        <li>
          Mandarte avisos por correo sobre tus QR: cuando llegan a 10, 50, 100… escaneos y, si tienes plan, un resumen cada lunes. Los apagas cuando
          quieras en tu cuenta o con el enlace que viene en cada correo.
        </li>
        <li>Atender tus pedidos, cotizaciones y dudas.</li>
        <li>Contestar automáticamente los comentarios en nuestras redes en los que pides algo (y no volver a mandarte lo mismo).</li>
      </ul>
      <p>
        No vendemos ni rentamos tus datos, y no los usamos para publicidad. Si algún día quisiéramos usarlos para algo distinto, te lo pediremos
        antes.
      </p>

      <h2>4. Con quién se comparten</h2>
      <p>Solo con los servicios que necesitamos para que la página funcione, que tratan los datos por nuestra cuenta:</p>
      <ul>
        <li>
          <strong>Supabase</strong> (base de datos y cuentas) y <strong>Vercel</strong> (servidores de la página). Sus servidores pueden estar fuera
          de México.
        </li>
        <li>
          <strong>Stripe</strong> y <strong>Mercado Pago</strong>, para cobrar los planes.
        </li>
        <li>
          <strong>Resend</strong>, para enviar los correos (tu correo y el texto del aviso).
        </li>
        <li>
          <strong>Meta</strong> (Instagram y Facebook), cuando te contestamos un comentario o te mandamos un mensaje en esas redes.
        </li>
      </ul>
      <p>Fuera de eso, solo los compartiríamos si una autoridad competente lo pide conforme a la ley.</p>

      <h2>5. Cookies y almacenamiento en tu celular</h2>
      <p>
        No usamos cookies de publicidad ni de rastreo. Contamos las visitas a la página de forma anónima con Vercel Web Analytics, que no usa cookies
        ni guarda datos que te identifiquen. El navegador guarda tu sesión para que no tengas que entrar cada vez, y, solo si marcas «Recordar en este
        celular», el código y PIN de tu llavero. Puedes borrarlos cerrando sesión o con el botón «Salir» del llavero. Stripe y Mercado Pago pueden
        usar sus propias cookies en sus páginas de pago.
      </p>

      <h2>6. Cuánto tiempo los guardamos</h2>
      <p>
        Mientras tengas tu cuenta o tus QR. Si borras un QR, se borran también sus escaneos. Si pides borrar tu cuenta, eliminamos tus datos, salvo lo
        que la ley nos obligue a conservar (por ejemplo, datos de cobros para temas fiscales).
      </p>

      <h2>7. Tus derechos (ARCO)</h2>
      <p>
        Puedes pedir <strong>acceder</strong> a tus datos, <strong>corregirlos</strong>, <strong>cancelarlos</strong> (borrarlos) u{' '}
        <strong>oponerte</strong> a su uso, así como retirar tu consentimiento, <Contact />. Dinos tu nombre, el correo de tu cuenta o el código de tu
        llavero, y qué necesitas. Te respondemos en un máximo de 20 días hábiles.
      </p>

      <h2>8. Cambios a este aviso</h2>
      <p>Si cambia, lo publicaremos aquí mismo con su nueva fecha.</p>
    </>
  );
}

function Terms() {
  const prices = PLANS.map((p) => `${p.name} $${p.price} al mes o $${p.priceYear.toLocaleString('es-MX')} al año`).join('; ');
  return (
    <>
      <p>
        Al usar {SITE.domain}, configurar un llavero o crear una cuenta, aceptas estos términos. Si no estás de acuerdo, por favor no uses el
        servicio.
      </p>

      <h2>1. Qué ofrecemos</h2>
      <p>
        Impresión 3D personalizada, llaveros y exhibidores con QR y NFC, y QR dinámicos: códigos cuyo destino (WhatsApp, redes, enlaces o una página
        de enlaces) puedes cambiar cuando quieras sin reimprimir.
      </p>

      <h2>2. Llaveros con código y PIN</h2>
      <ul>
        <li>El QR de tu llavero funciona sin pago mensual. Lo configuras con el código y PIN de tu tarjetita.</li>
        <li>Guarda tu PIN: quien lo tenga puede cambiar a dónde lleva tu llavero. Si lo pierdes, escríbenos y lo revisamos.</li>
        <li>
          Puedes agregar tu llavero a tu cuenta con su código y PIN. Si alguien más lo agrega con el mismo PIN, pasa a su cuenta. Con un plan de pago
          ves sus estadísticas.
        </li>
        <li>
          Si tu llavero dice que incluye ventajas, al agregarlo a tu cuenta tienes estadísticas completas, descarga en Excel, resumen semanal por
          correo y página con varios botones para ese llavero, sin pagar plan, por el tiempo indicado (contado desde el día en que lo agregas). Al
          terminar, el llavero sigue funcionando y su página con botones se queda; las estadísticas requieren un plan. Las ventajas no aplican a otros
          QR de tu cuenta.
        </li>
      </ul>

      <h2>3. Plan gratis y planes de pago</h2>
      <ul>
        <li>
          Toda cuenta incluye {FREE_QR_LIMIT} QR gratis con un destino cada uno, sin tarjeta y sin fecha de vencimiento. Podemos cambiar o retirar el
          plan gratis avisando con anticipación. En el plan gratis los QR no se pueden borrar ni cambiar por otros nuevos; sí puedes cambiar a dónde
          llevan cuando quieras. En los planes de pago, para borrar un QR hay que escribir su PIN.
        </li>
        <li>
          Precios en pesos mexicanos ({prices}). Eliges pagar cada mes o una vez al año; el cobro se repite automáticamente en la tarjeta o cuenta que
          registres, hasta que lo canceles.
        </li>
        <li>
          Puedes cancelar cuando quieras desde «Mi cuenta». No hay reembolsos por meses o años ya pagados o parciales; tu plan sigue activo hasta el
          final del periodo pagado.
        </li>
        <li>
          Si un pago no pasa, tu plan sigue completo 7 días para que actualices tu forma de pago. Si después de esos días no se pudo cobrar, o si
          cancelas y termina lo que pagaste, solo siguen funcionando tus primeros {FREE_QR_LIMIT} QR (los del plan gratis), con su página de botones
          si ya la tenían; los demás se detienen hasta que reactives un plan. Tus QR no se borran: al reactivar vuelven a funcionar igual.
        </li>
        <li>
          Promoción de bienvenida: el primer cobro de un plan mensual pagado con tarjeta lleva {FIRST_MONTH_OFF}% de descuento, solo para cuentas que
          nunca han tenido un plan. Desde el segundo mes se cobra el precio normal.
        </li>
        <li>Si cambiamos los precios te avisaremos antes de tu siguiente cobro.</li>
      </ul>

      <h2>4. Dominio propio (plan Marca propia)</h2>
      <ul>
        <li>
          Si ya tienes un dominio, tú lo pagas y renuevas con tu proveedor, y agregas el registro que te indicamos. Si tu dominio vence o cambias ese
          registro, tus QR con ese dominio dejan de funcionar.
        </li>
        <li>
          Si no tienes dominio, podemos asignarte una dirección como <em>tunegocio.{SITE.domain}</em> sin costo extra mientras tu plan esté activo.
          Esa dirección es nuestra y la podemos retirar si el plan se cancela.
        </li>
      </ul>

      <h2>5. Uso permitido</h2>
      <p>
        Eres responsable de a dónde llevan tus QR y de lo que pones en tu página de enlaces. No se permite usarlos para engaños, robo de datos, virus,
        contenido ilegal, que viole derechos de otros o que suplante a alguien. Si lo detectamos, podemos pausar ese QR o la cuenta.
      </p>

      <h2>6. Funcionamiento del servicio</h2>
      <p>
        Hacemos lo posible para que tus QR funcionen siempre, pero pueden existir fallas o mantenimientos de nuestros proveedores que no dependen de
        nosotros. No respondemos por lo que pase en las páginas a las que llevan tus QR.
      </p>

      <h2>7. Piezas impresas</h2>
      <p>
        Los detalles, tiempos y precio de cada pieza se acuerdan contigo por WhatsApp antes de fabricarla. Al ser piezas personalizadas, solo
        aceptamos cambios por defectos de fabricación.
      </p>

      <h2>8. Ley aplicable</h2>
      <p>
        Estos términos se rigen por las leyes de México. Si tienes una queja, escríbenos primero y la resolvemos juntos; también puedes acudir a la
        Profeco.
      </p>

      <h2>9. Contacto</h2>
      <p>
        Cualquier duda, <Contact />.
      </p>
    </>
  );
}
