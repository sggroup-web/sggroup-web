// Optimiza las fotos originales de media-src/ (no se sube a git) hacia public/.
// Uso: npm run optimize:media
// Requiere ffmpeg instalado en el sistema para el video.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'media-src');
const outWork = path.join(root, 'public', 'work');
const outBrand = path.join(root, 'public', 'brand');
const outVideo = path.join(root, 'public', 'video');
[outWork, outBrand, outVideo].forEach((d) => mkdirSync(d, { recursive: true }));

const WIDTHS = [480, 960];
const SKIP = new Set(['logo-original.png', 'logo-pinguino-original.png']);

for (const file of readdirSync(src)) {
  if (!/\.(jpe?g|png)$/i.test(file) || SKIP.has(file)) continue;
  const name = file.replace(/\.[^.]+$/, '');
  for (const w of WIDTHS) {
    await sharp(path.join(src, file))
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 74, effort: 6 })
      .toFile(path.join(outWork, `${name}-${w}.webp`));
  }
  console.log('foto', name);
}

// Marca: versiones WebP ligeras de los PNG transparentes.
for (const file of ['logo.png', 'logo-dark.png', 'paquito.png']) {
  const p = path.join(outBrand, file);
  if (!existsSync(p)) continue;
  await sharp(p).webp({ quality: 88, alphaQuality: 90 }).toFile(p.replace('.png', '.webp'));
}
await sharp(path.join(outBrand, 'paquito.png'))
  .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile(path.join(root, 'app', 'apple-icon.png'));
await sharp(path.join(outBrand, 'paquito.png'))
  .resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toFile(path.join(root, 'app', 'icon.png'));

// Video: 4K HEVC (28 MB) -> H.264 720p sin audio + póster.
const video = path.join(src, 'estafeta-video.mov');
if (existsSync(video)) {
  const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
  ff(['-i', video, '-an', '-vf', 'scale=720:-2,fps=30', '-c:v', 'libx264', '-preset', 'slow',
    '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(outVideo, 'estafeta.mp4')]);
  ff(['-i', video, '-an', '-vf', 'scale=720:-2,fps=30', '-c:v', 'libvpx-vp9', '-b:v', '0',
    '-crf', '38', '-row-mt', '1', path.join(outVideo, 'estafeta.webm')]);
  ff(['-ss', '0.5', '-i', video, '-frames:v', '1', '-vf', 'scale=720:-2', '-q:v', '4',
    path.join(outVideo, 'estafeta-poster.jpg')]);
  await sharp(path.join(outVideo, 'estafeta-poster.jpg')).webp({ quality: 72 })
    .toFile(path.join(outVideo, 'estafeta-poster.webp'));
  console.log('video listo');
}
