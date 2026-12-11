// Recorta y comprime la foto en el celular antes de subirla (más rápida y ligera).
// Logo: cuadrado 400×400. Portada: 1200×400 (3 a 1). Se recorta del centro.
export type ImageKind = 'avatar' | 'cover';
const SIZE: Record<ImageKind, [number, number]> = {
  avatar: [400, 400],
  cover: [1200, 400],
};

export async function resizeImage(file: File, kind: ImageKind): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const [w, h] = SIZE[kind];
  const scale = Math.max(w / bmp.width, h / bmp.height);
  const sw = w / scale;
  const sh = h / scale;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; // logos con fondo transparente quedan sobre blanco
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, w, h);
  bmp.close();
  const toBlob = (type: string, q: number) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  // WebP pesa menos; algunos iPhone viejos no lo generan y regresan PNG, entonces usamos JPG.
  const webp = await toBlob('image/webp', 0.85);
  if (webp && webp.type === 'image/webp') return webp;
  const jpg = await toBlob('image/jpeg', 0.85);
  if (!jpg) throw new Error('No se pudo leer la foto.');
  return jpg;
}
