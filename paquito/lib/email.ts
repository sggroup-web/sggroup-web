import { SITE } from './site';

// Correos con Resend (https://resend.com). SOLO SERVIDOR.
// La clave va en la variable de entorno RESEND_API_KEY de Vercel, nunca en el código.

const API = process.env.RESEND_API_URL || 'https://api.resend.com';
export const EMAIL_FROM = `${SITE.name} <no-reply@${SITE.domain}>`;

export const isEmailConfigured = () => Boolean(process.env.RESEND_API_KEY);

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl?: string;
  /** Archivos adjuntos (por ejemplo, la cita en .ics). */
  attachments?: { filename: string; content: string; contentType?: string }[];
}) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error('Falta RESEND_API_KEY');
  const headers: Record<string, string> = {};
  if (input.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${input.unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }
  const res = await fetch(`${API}/emails`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
      headers,
      attachments: input.attachments?.map((a) => ({
        filename: a.filename,
        content: Buffer.from(a.content).toString('base64'),
        content_type: a.contentType,
      })),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

export const escHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Correo sencillo con el estilo de la marca: título, párrafos (HTML ya escapado), botón y pie para darse de baja. */
export function emailLayout(opts: { title: string; body: string[]; cta?: { label: string; url: string }; unsubscribeUrl?: string; why: string }) {
  const cta = opts.cta
    ? `<p style="margin:26px 0"><a href="${escHtml(opts.cta.url)}" style="background:#1567d8;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;display:inline-block">${escHtml(opts.cta.label)}</a></p>`
    : '';
  return `<!DOCTYPE html><html lang="es"><body style="margin:0;background:#f7f7f4;font-family:Arial,Helvetica,sans-serif;color:#1c1c1c">
<div style="max-width:520px;margin:0 auto;padding:28px 20px">
<p style="font-weight:700;color:#1e7bf0;font-size:18px;margin:0 0 18px">${escHtml(SITE.name)}</p>
<div style="background:#fff;border-radius:18px;padding:24px 22px">
<h1 style="font-size:22px;line-height:1.25;margin:0 0 14px">${escHtml(opts.title)}</h1>
${opts.body.map((p) => `<p style="font-size:15px;line-height:1.55;margin:0 0 12px">${p}</p>`).join('\n')}
${cta}
</div>
<p style="font-size:12px;color:#55575d;line-height:1.5;margin:18px 4px 0">${escHtml(opts.why)}${
    opts.unsubscribeUrl ? ` <a href="${escHtml(opts.unsubscribeUrl)}" style="color:#55575d">Ya no quiero estos correos</a>.` : ''
  }</p>
</div></body></html>`;
}
