# Paquito life 3D — paquitolife3d.com.mx

Sitio de Paquito life 3D: impresión 3D personalizada, exhibidores con NFC y QR, trofeos, llaveros y (próximamente) archivos STL.

> Esta carpeta vive temporalmente dentro del repositorio de SG Group, en la rama
> `claude/paquito-life3d-page-izdqij`. No afecta a sggroupsolutions.com. Cuando exista
> el repositorio propio de Paquito, se mueve tal cual.

## Tecnología

- **Next.js 16 + React 19 + TypeScript**. Sin librerías de UI ni dependencias de pago.
- CSS propio (`app/globals.css`) con el sistema visual "Capa por capa".
- Tipografías autoalojadas con Fontsource: Fredoka (títulos) y Manrope (texto).
- Fotos en WebP (480 px y 960 px) y video H.264/VP9 de 720p generados con `npm run optimize:media`.

## Comandos

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # compilación de producción
npm run start
npm run lint       # revisión de tipos con TypeScript
npm run optimize:media   # regenera fotos y video desde media-src/
```

`media-src/` guarda las fotos y el video originales (pesan ~40 MB) y **no se sube a git**.
Para añadir un trabajo: pon la foto original en `media-src/`, corre `npm run optimize:media`
y agrégala en `lib/work.ts`.

## Dónde cambiar cosas

| Qué | Archivo |
|---|---|
| WhatsApp, dominio y redes sociales | `lib/site.ts` |
| Fotos y textos de la galería | `lib/work.ts` |
| Colores, tipografías y animaciones | `app/globals.css` (sección 1, Tokens) |
| Secciones de la página | `components/*.tsx` |

## Estado de las funciones

| Función | Estado |
|---|---|
| Página de inicio responsive, galería con filtros y visor | ✅ Funciona |
| Formulario de cotización → WhatsApp con mensaje armado | ✅ Funciona |
| Video del taller (se pausa fuera de pantalla y respeta "reducir movimiento") | ✅ Funciona |
| Demostración visual NFC | ✅ Funciona (es una animación explicativa, no lee etiquetas) |
| Biblioteca STL | 🟡 Solo anuncio "Próximamente" |
| Visor 3D de archivos STL | 🟡 Pendiente (three.js, gratis); necesita archivos STL reales |
| Perfiles de clientes y panel de productos | 🔴 Pendiente (usará el mismo Supabase) |
| Enlaces NFC/QR dinámicos (`/t/<código>`) y panel `/admin` | ✅ Programado y probado · tablas ya creadas en Supabase · falta tu usuario admin y `.env.local` (ver `docs/CONFIGURAR-QR.md`) |
| Pagos y pedidos | 🔴 Requiere cuenta de Mercado Pago |

## Publicación (recomendado: Vercel)

1. Importar el repositorio en Vercel.
2. En **Root Directory** poner `paquito`.
3. Agregar el dominio `paquitolife3d.com.mx` en Vercel y apuntar el DNS como indique Vercel.

Variables de entorno (en `.env.local` y en Vercel → Settings → Environment Variables):
`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ver `.env.example`).
Son claves públicas; la seguridad la dan las reglas de `supabase/schema.sql`.
Nunca pongas la *secret key* / *service_role* en el código.

## QR y NFC dinámicos

- `supabase/schema.sql`: tablas, reglas de seguridad (RLS) y la función `resolve_link`. Se puede ejecutar varias veces.
- `app/t/[code]/route.ts`: redirección 302 sin caché y registro del escaneo (QR, o NFC con `?n`).
- `app/admin`: panel privado para crear, editar, pausar y descargar QR (SVG para impresión 3D, PNG).
- Guía paso a paso: `docs/CONFIGURAR-QR.md`.
