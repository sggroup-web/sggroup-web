import { SITE } from './site';
import { emailLayout, escHtml } from './email';
import { placeName } from './geo';
import { FIRST_MONTH_OFF, PLANS, firstMonthPrice, formatMxnCents } from './plans';

// Textos de los avisos por correo: logros (10, 50, 100… escaneos) y resumen semanal.

const WEEKDAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const nf = new Intl.NumberFormat('es-MX');
const ACCOUNT_URL = `${SITE.url}/#mi-qr`;

export const unsubscribeUrl = (token: string, kind: 'weekly' | 'milestones' | 'all') =>
  `${SITE.url}/api/avisos/baja?t=${encodeURIComponent(token)}&tipo=${kind}`;

export function milestoneEmail(m: { title: string; milestone: number; paid: boolean; token: string }) {
  const n = nf.format(m.milestone);
  const subject = `🎉 Tu QR «${m.title}» llegó a ${n} escaneos`;
  const unsub = unsubscribeUrl(m.token, 'milestones');
  const basic = PLANS.find((p) => p.id === 'basico')!;
  const body = [
    `¡Felicidades! Tu código QR <strong>${escHtml(m.title)}</strong> ya se escaneó <strong>${n} veces</strong>.`,
    m.paid
      ? 'Entra a tu cuenta para ver qué días y a qué hora lo escanean más, desde qué ciudades y qué botones tocan.'
      : `¿Quieres saber qué días y a qué hora lo escanean más, desde qué ciudades y con qué celular? Las estadísticas vienen desde el plan Básico${
          FIRST_MONTH_OFF > 0 ? `: tu primer mes cuesta ${formatMxnCents(firstMonthPrice(basic))}` : ''
        }.`,
  ];
  const text = `¡Felicidades! Tu código QR «${m.title}» ya se escaneó ${n} veces.\n\n${
    m.paid ? 'Mira tus estadísticas' : 'Conoce las estadísticas del plan Básico'
  }: ${ACCOUNT_URL}\n\nYa no quiero estos correos: ${unsub}`;
  return {
    subject,
    text,
    unsubscribeUrl: unsub,
    html: emailLayout({
      title: `Tu QR llegó a ${n} escaneos 🎉`,
      body,
      cta: { label: m.paid ? 'Ver mis estadísticas' : 'Ver planes', url: ACCOUNT_URL },
      unsubscribeUrl: unsub,
      why: `Te avisamos cuando uno de tus QR llega a 10, 50, 100, 500… escaneos.`,
    }),
  };
}

export type WeeklyData = {
  total: number;
  prev: number;
  clicks: number;
  top_link: { title: string; n: number } | null;
  top_place: { city: string; region: string | null; n: number } | null;
  top_button: { label: string; n: number } | null;
  best_day: number | null;
};

export function weeklyEmail(d: WeeklyData, token: string) {
  const change = d.prev ? Math.round(((d.total - d.prev) / d.prev) * 100) : null;
  const changeText =
    change === null ? '' : change === 0 ? 'igual que la semana anterior' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}% contra la semana anterior`;
  const lines: string[] = [];
  lines.push(
    `Tus QR se escanearon <strong>${nf.format(d.total)} ${d.total === 1 ? 'vez' : 'veces'}</strong> en los últimos 7 días${changeText ? ` (${changeText})` : ''}.`,
  );
  if (d.top_link) lines.push(`Tu QR más escaneado: <strong>${escHtml(d.top_link.title)}</strong> (${nf.format(d.top_link.n)}).`);
  if (d.top_place) lines.push(`Desde donde más lo escanean: <strong>${escHtml(placeName(d.top_place.city, d.top_place.region))}</strong>.`);
  if (d.best_day != null && WEEKDAYS[d.best_day]) lines.push(`Tu mejor día fue el <strong>${WEEKDAYS[d.best_day]}</strong>.`);
  if (d.top_button)
    lines.push(
      `Tocaron <strong>${nf.format(d.clicks)}</strong> ${d.clicks === 1 ? 'vez' : 'veces'} los botones de tu página; el favorito: <strong>${escHtml(d.top_button.label)}</strong>.`,
    );
  const unsub = unsubscribeUrl(token, 'weekly');
  const text = `${lines
    .map((l) =>
      l
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'"),
    )
    .join('\n')}\n\nMira todo: ${ACCOUNT_URL}\n\nYa no quiero el resumen semanal: ${unsub}`;
  return {
    subject: `📊 Tu semana: ${nf.format(d.total)} escaneos${change !== null && change !== 0 ? ` (${change > 0 ? '+' : '−'}${Math.abs(change)}%)` : ''}`,
    text,
    unsubscribeUrl: unsub,
    html: emailLayout({
      title: 'Tu resumen de la semana',
      body: lines,
      cta: { label: 'Ver mis estadísticas', url: ACCOUNT_URL },
      unsubscribeUrl: unsub,
      why: 'Te mandamos este resumen cada lunes porque tienes un plan con estadísticas.',
    }),
  };
}

/** Correo de «no pudimos cobrar»: es un aviso de su cuenta, así que no lleva enlace para darse de baja. */
export function graceEmail(g: { planName: string; until: string; provider: string | null }) {
  const date = new Date(g.until).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', timeZone: 'America/Mexico_City' });
  const how =
    g.provider === 'stripe'
      ? 'Entra a tu cuenta y toca «Cambiar mi tarjeta» para actualizarla.'
      : 'Revisa tu forma de pago en Mercado Pago o entra a tu cuenta para elegir otra.';
  const body = [
    `No pudimos cobrar tu plan <strong>${escHtml(g.planName)}</strong>.`,
    `No te preocupes: <strong>todos tus QR siguen funcionando hasta el ${date}</strong>. ${escHtml(how)}`,
    `Si para esa fecha no se pudo cobrar, solo seguirán funcionando tus 2 primeros QR. Tus QR no se borran: en cuanto pase el cobro, todos vuelven a funcionar.`,
  ];
  const text = `No pudimos cobrar tu plan ${g.planName}.\n\nTodos tus QR siguen funcionando hasta el ${date}. ${how}\n\nSi para esa fecha no se pudo cobrar, solo seguirán funcionando tus 2 primeros QR. Tus QR no se borran: en cuanto pase el cobro, todos vuelven a funcionar.\n\nTu cuenta: ${ACCOUNT_URL}`;
  return {
    subject: `⚠️ No pudimos cobrar tu plan ${g.planName}`,
    text,
    html: emailLayout({
      title: 'No pudimos cobrar tu plan',
      body,
      cta: { label: g.provider === 'stripe' ? 'Actualizar mi tarjeta' : 'Ir a mi cuenta', url: ACCOUNT_URL },
      why: `Te escribimos porque tienes un plan en ${SITE.name}. ¿Dudas? Escríbenos por WhatsApp al ${SITE.whatsappDisplay}.`,
    }),
  };
}
