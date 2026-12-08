// Datos de contacto y redes en un solo lugar. Cambiar aquí actualiza todo el sitio.
export const SITE = {
  name: 'Paquito life 3D',
  domain: 'paquitolife3d.com.mx',
  url: 'https://paquitolife3d.com.mx',
  whatsapp: '525549719619',
  whatsappDisplay: '+52 55 4971 9619',
} as const;

export const SOCIALS = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@paquito.lifee',
    href: 'https://www.instagram.com/paquito.lifee',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@paquito.life',
    href: 'https://www.tiktok.com/@paquito.life',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    handle: 'Paquito life 3D',
    href: 'https://www.facebook.com/share/1E3hQF8vEd/',
  },
] as const;

export type SocialId = (typeof SOCIALS)[number]['id'] | 'whatsapp';

/** Enlace de WhatsApp con mensaje prellenado. */
export function waLink(message: string): string {
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(message)}`;
}

export const WA_DEFAULT = waLink('Hola Paquito life 3D, quiero cotizar una pieza.');
