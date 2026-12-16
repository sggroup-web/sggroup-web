// Respuestas automáticas en redes: reglas y cómo se reconoce la palabra clave en un comentario.
// Se usa en el servidor (webhook) y en el panel (probador), por eso no importa nada del servidor.

export type SocialPlatform = 'instagram' | 'facebook';

export type SocialRule = {
  id: string;
  name: string;
  keywords: string[];
  platforms: SocialPlatform[];
  dm_text: string;
  public_replies: string[];
  /** Con botones (como ManyChat): botón del 1er mensaje, 2º mensaje y su botón con el enlace. Todo null = solo texto. */
  open_button: string | null;
  reply_text: string | null;
  link_title: string | null;
  link_url: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type SocialEvent = {
  id: number;
  platform: SocialPlatform;
  comment_id: string;
  post_id: string | null;
  from_id: string | null;
  from_name: string | null;
  comment: string | null;
  rule_id: string | null;
  status: 'pending' | 'sent' | 'partial' | 'repeat' | 'error';
  detail: string | null;
  created_at: string;
};

/** Límites de Meta para mensajes con botones. */
export const BUTTON_LIMITS = { title: 20, text: 640 } as const;

export const hasButtons = (r: Pick<SocialRule, 'open_button' | 'reply_text' | 'link_title' | 'link_url'>) =>
  Boolean(r.open_button && r.reply_text && r.link_title && r.link_url);

/** Lo que va en el botón de apertura: al tocarlo, Meta nos regresa este texto para saber de qué regla era. */
export const POSTBACK_PREFIX = 'paquito-regla:';

export const PLATFORM_LABEL: Record<SocialPlatform, string> = { instagram: 'Instagram', facebook: 'Facebook' };

/** Minúsculas, sin acentos y sin signos: «¡BENCHY!!» y «benchy» cuentan igual. */
export function normalize(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

/** Separa lo que escribe el administrador («benchy, barquito») en palabras clave limpias. */
export function parseKeywords(input: string) {
  return [
    ...new Set(
      input
        .split(/[,\n]/)
        .map((k) => normalize(k))
        .filter(Boolean),
    ),
  ].slice(0, 10);
}

/** La palabra (o frase) tiene que aparecer completa: «benchy» sí entra en «quiero el benchy 🙌», pero no en «benchys». */
export function hasKeyword(comment: string, keyword: string) {
  const k = normalize(keyword);
  return k.length > 0 && ` ${normalize(comment)} `.includes(` ${k} `);
}

/** La primera regla activa de esa red cuya palabra aparezca en el comentario. */
export function matchRule<T extends Pick<SocialRule, 'keywords' | 'platforms' | 'active'>>(
  comment: string,
  platform: SocialPlatform,
  rules: T[],
): T | null {
  return rules.find((r) => r.active && r.platforms.includes(platform) && r.keywords.some((k) => hasKeyword(comment, k))) ?? null;
}
