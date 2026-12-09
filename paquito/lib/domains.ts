import { SITE } from './site';

const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Hosts que son de la página principal (todo lo demás se trata como dominio propio de un cliente). */
export function isMainHost(host: string) {
  const h = host.toLowerCase().split(':')[0];
  return (
    !h ||
    h === SITE.domain ||
    h === `www.${SITE.domain}` ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.endsWith('.vercel.app')
  );
}

/** "https://QR.MiNegocio.com/abc" → "qr.minegocio.com". null si no es un dominio válido para un cliente. */
export function normalizeDomain(input: string): string | null {
  let v = input.trim().toLowerCase();
  v = v.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/\.$/, '');
  if (v.length > 253 || !DOMAIN_RE.test(v)) return null;
  if (isMainHost(v) || v.endsWith(`.${SITE.domain}`) || v.endsWith('.vercel.app')) return null;
  return v;
}
