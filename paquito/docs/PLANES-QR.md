# Planes de QR para clientes

Los clientes crean su cuenta en **paquitolife3d.com.mx** (botón **«Mi QR» → Mi cuenta y planes**; no hay páginas aparte, solo `/admin`), pagan su plan mes con mes
**con tarjeta (Stripe)** o **con Mercado Pago**, y crean sus propios QR editables.
Solo aparecen los botones de pago que ya tengan sus claves en Vercel; si no hay ninguno, se muestra "escríbenos por WhatsApp". La sección **Planes QR** de la página principal los lleva ahí.

| Plan | Mensual | Anual (3 meses gratis) | QR editables | Página con botones | Dominio propio |
| --- | --- | --- | --- | --- | --- |
| Gratis | $0 | — | 2 | No | No |
| Básico | $99 | $890 | 10 | Sí | No |
| Negocio | $299 | $2,690 | 50 | Sí | No |
| Negocio + tu dominio (id `marca`) | $499 | $4,490 | 50 | Sí | Sí (ej. qr.sunegocio.com) |

En la página, «Negocio + tu dominio» se muestra como **extra** del plan Negocio (+$200 al mes / +$1,800 al año).

Para cambiar un precio o límite se cambia en **dos lugares**: la tabla `plans` de Supabase (`price_mxn`, `price_year_mxn`; lo que se cobra) y `lib/plans.ts` (lo que se muestra).

**Promoción de bienvenida:** 30% de descuento en el primer mes de un plan **mensual** pagado con **tarjeta**, solo para cuentas que nunca han tenido un plan. Se cobra con un cupón de Stripe que se crea solo la primera vez. Para cambiarla o quitarla: `FIRST_MONTH_OFF` en `lib/plans.ts` (0 = sin promoción).

**Cancelar:** con tarjeta, el plan sigue activo hasta el final del mes o año pagado y ya no se vuelve a cobrar. Con Mercado Pago se cancela al momento.

## Qué pasa en cada caso

- **Sin plan activo** el cliente no puede crear QR, y los QR que ya tenía dejan de funcionar hasta que vuelva a pagar.
  No se borran.
- **Cambio de plan o de forma de pago:** paga el nuevo y el anterior se cancela solo (en Stripe o en Mercado Pago), para que no se le cobre doble.
- **Cancelar:** botón "Cancelar plan" en su cuenta. Se cancela donde lo esté pagando.
- **Cambiar de tarjeta (Stripe):** botón "Cambiar mi tarjeta" en su cuenta; abre la página segura de Stripe.
- **Cobro rechazado:** el plan queda "en pausa" y los QR se detienen hasta que se cobre. Stripe reintenta el cobro solo unos días.
- **Panel /admin → "Clientes con plan":** ves a todos los clientes. También puedes activar un plan a mano, por ejemplo
  si te pagaron en efectivo. Ojo: cambiarlo ahí no cancela un cobro que el cliente tenga en Stripe o Mercado Pago.

## Para activarlo (una sola vez)

### 1. Cuentas de clientes (Supabase)
1. Supabase → **Authentication → Sign In / Providers → Email**: activa **"Allow new users to sign up"** y deja activado **"Confirm email"**.
2. **Authentication → URL Configuration**: Site URL `https://paquitolife3d.com.mx` y en Redirect URLs agrega `https://paquitolife3d.com.mx/**`.
3. Recomendado: **Authentication → Emails → SMTP Settings**. El correo gratis de Supabase solo manda unos pocos correos por hora.
   Por ejemplo, Resend o Brevo tienen planes gratis.

### 2. Clave del servidor (Supabase)
Supabase → **Project Settings → API Keys → Secret keys**. Copia la secret key y en Vercel → Settings → Environment Variables crea
`SUPABASE_SECRET_KEY`. **Nunca** la pongas en el código ni la mandes por chat.

### 3. Stripe (pago con tarjeta, recomendado) — 2 minutos
1. En Stripe, **Desarrolladores → Claves de API → Clave secreta**. Usa primero la de prueba (`sk_test_…`).
   En Vercel crea la variable `STRIPE_SECRET_KEY` con esa clave y haz **Redeploy**.
2. Entra a **/admin → Clientes con plan**. En el cuadro **Cobros**, presiona **"Conectar Stripe automáticamente"**.
   La página crea sola en Stripe:
   - el aviso de pagos (webhook);
   - la página "Cambiar mi tarjeta".

   El secreto del aviso se guarda en la tabla privada `app_settings`, que nadie puede leer desde la página.
3. Prueba en **Mi QR → Mi cuenta y planes** pagando con la tarjeta 4242 4242 4242 4242 (fecha futura y cualquier CVC).
4. Para cobrar de verdad, cambia `STRIPE_SECRET_KEY` por la clave real (`sk_live_…`), haz Redeploy y vuelve a presionar
   el botón **"Conectar Stripe"**.

(También funciona si configuras el webhook a mano en Stripe y pones `STRIPE_WEBHOOK_SECRET` en Vercel; esa variable tiene prioridad.)

### 4. Mercado Pago (opcional, además de la tarjeta)
1. En mercadopago.com.mx/developers → **Tus integraciones → Crear aplicación** (tipo: Suscripciones).
2. **Credenciales de producción → Access Token**: en Vercel, variable `MP_ACCESS_TOKEN`.
3. **Webhooks → Configurar notificaciones**:
   - URL: `https://paquitolife3d.com.mx/api/mercadopago/webhook`
   - Evento: "Planes y suscripciones".
   - Copia la **clave secreta** y en Vercel crea la variable `MP_WEBHOOK_SECRET`.
4. Redeploy en Vercel.

Nota: Mercado Pago pide que el cliente pague con una cuenta de Mercado Pago que use **el mismo correo** con el que creó su cuenta aquí.

### 5. Dominios propios (plan Marca propia)
1. En Vercel → **Account Settings → Tokens**, crea un token. Guárdalo en la variable `VERCEL_API_TOKEN`.
2. En proyecto paquitolife3d → **Settings → General**, copia el Project ID y guárdalo en la variable `VERCEL_PROJECT_ID`.
3. En **Team Settings**, copia el Team ID y guárdalo en la variable `VERCEL_TEAM_ID`.
4. Redeploy.

El cliente escribe su dominio en su cuenta y el sitio lo da de alta solo. Después le muestra el registro DNS que debe crear
(un CNAME a `cname.vercel-dns.com`) y le indica cuándo ya funciona. Sus QR quedan como `https://qr.sunegocio.com/<código>`.

**Importante:** el plan Hobby (gratis) de Vercel es para uso no comercial. Al cobrar a clientes conviene pasar a Vercel Pro (US$20 al mes).

## Seguridad
- Los límites de cada plan se revisan en la base de datos, así que no se pueden saltar desde la página.
- Cada cliente solo ve y edita sus propios QR.
- Solo el servidor marca un plan como pagado, y solo después de revisar la firma del aviso y preguntarle a Stripe o Mercado Pago el estado real.
- Los datos de la tarjeta nunca pasan por tu página: se escriben en la página segura de Stripe o de Mercado Pago.
- En el dominio de un cliente solo funcionan los QR de ese cliente.

## Dominio propio para un lote de llaveros (desde /admin)

Si hiciste un lote (ej. 20 llaveros para un negocio) y después el cliente quiere su dominio:

1. En **/admin** abre el lote → **Activar dominio propio del cliente** → escribe su dominio (ej. `qr.negocio.com`).
2. El panel muestra el registro DNS que hay que agregar donde se compró el dominio. Cuando esté, toca **Ya lo agregué, revisar**.
3. Cuando diga **Funcionando**, vuelve a descargar el .zip: los QR y enlaces NFC nuevos ya traen su dominio.

Importante: los llaveros que **ya imprimiste** traen `paquitolife3d.com.mx` dentro del QR (no se puede cambiar algo impreso),
pero **siguen funcionando igual**. Solo los que imprimas de nuevo, o el NFC que vuelvas a grabar, usarán el dominio del cliente.
No requiere que el cliente tenga plan; usa las mismas claves de Vercel que los dominios de clientes.

**¿El cliente no compró dominio?** Usa uno gratis dentro del tuyo, ej. `krollo.paquitolife3d.com.mx`. El registro DNS lo agregas
tú en Hostinger (Dominios → paquitolife3d.com.mx → DNS): CNAME, nombre `krollo`, valor `cname.vercel-dns.com`.

**Un lote puede tener varios dominios.** Si después el cliente compra su dominio, agrégalo al lote: el anterior sigue
funcionando (los llaveros ya impresos no se pierden) y los .zip nuevos usan el más reciente que ya funcione.
No quites un dominio con el que ya imprimiste llaveros: esos dejarían de funcionar.

## Clientes con plan Marca propia sin dominio

En /admin → **Clientes con plan**, en la columna Dominio aparece **Asignar**: escribe por ejemplo
`tunegocio.paquitolife3d.com.mx`, agrega el CNAME en Hostinger (te lo indica ahí mismo) y dale **Revisar**.
El cliente lo ve en su panel como «Lo estamos activando» y luego «Funcionando».

## Direcciones viejas

`/mi-qr`, `/mi-cuenta` y `/enlace-no-disponible` ya no son páginas: llevan solas a la página principal con el panel abierto,
así las tarjetitas y QR que ya están impresos siguen funcionando.

## Página de enlaces («Varios enlaces»)

- El QR abre una mini página con hasta 8 botones, título, descripción, color, **logo** y **portada**.
- Quién puede usarla:
  - QR normales del admin: siempre.
  - Llaveros con PIN: solo si el admin lo permite (casilla al editar el llavero, o «Permitir en todo el lote» en el lote).
  - Clientes con plan: todos los planes de pago (columna `plans.link_page`). El plan gratis no.
- Lo revisa la base de datos (trigger `links_enforce_page`), no solo la página. Si se quita el permiso o el cliente baja a Básico,
  la página deja de mostrarse (los llaveros vuelven a «configurar»).
- Fotos: se recortan en el celular (logo 400×400, portada 1200×400) y se suben por `/api/imagen` a Supabase Storage
  (carpeta pública `link-images`, máx. 700 KB, WebP/JPG). Se guardan solo las últimas fotos de cada llavero/cuenta; las que
  están en uso nunca se borran.

## Plan gratis (2 QR)

- Toda cuenta tiene **2 QR gratis**, con un solo destino cada uno (sin «Varios enlaces», fotos ni dominio propio). Sin tarjeta.
- El número está en `free_qr_limit()` (Supabase) y `FREE_QR_LIMIT` (lib/plans.ts): si lo cambias, cámbialo en los dos.
- Funcionan los QR más antiguos hasta el límite del plan: si alguien cancela un plan de 50, siguen funcionando sus 2 primeros
  y los demás se marcan «Detenido» en su cuenta (no se borran).
- En «Mi cuenta» aparece un anuncio animado (UpgradePromo) con ejemplos: página con varios botones, dominio propio y QR impreso en 3D.
- En la página principal, sección Planes, está el recuadro «Empieza con 2 QR gratis» (#mi-qr&plan=gratis abre el registro).

## Seguridad (QR bloqueados y sitios prohibidos)

- En el admin, pestaña **Seguridad**: buscar un QR por código o enlace, bloquearlo/desbloquearlo, ver los últimos QR de clientes y llaveros, y la lista de sitios prohibidos.
- Un QR bloqueado (`links.blocked_at`) deja de funcionar al escanearlo; el cliente ve «Bloqueado» con el motivo y no puede quitarlo (trigger `enforce_link_safety`).
- Los QR de clientes y llaveros no pueden llevar a sitios de `blocked_domains` (ni subdominios) ni a direcciones IP. Si se agrega un sitio después, esos QR dejan de funcionar (`resolve_link`). Los QR propios del admin no se revisan.
- Viene con acortadores (bit.ly, tinyurl…) y sitios para espiar IPs ya prohibidos.
- Quien escanea puede reportar: enlace «Reportar» en las páginas de enlaces y «Reportar un QR sospechoso» en el pie de la página principal (abren WhatsApp).

## QR de prueba en la página principal

- Código `demo` (QR propio del admin) con una página de varios botones. Aparece en la sección de planes («Pruébalo ahora»). Se edita en el admin como cualquier QR: diseño, logo, portada y botones.

## Estadísticas y avisos por correo

- **Estadísticas** (desde Básico): escaneos por día, día y hora, QR/NFC, celular, ciudad aproximada (sin IP), QR más escaneados y qué botón de la página tocan (`/t/<código>/b/<número>` cuenta el toque y redirige al destino guardado).
- **Descargar en Excel** (CSV): Negocio y Negocio + tu dominio (`plans.stats_export`).
- **Correos** (`/api/cron/avisos`, todos los días a las 9:07 de la mañana, hora de CDMX, desde `vercel.json`): logros (10, 50, 100… escaneos) a todos; resumen semanal los lunes a los planes de pago. Cada cliente los apaga en su cuenta o con el enlace del correo (`/api/avisos/baja`).
- Variables de Vercel necesarias: `RESEND_API_KEY` (clave de Resend) y `CRON_SECRET` (cualquier contraseña larga inventada). Sin ellas no se manda ningún correo; lo demás funciona igual.


## Llaveros en la cuenta del cliente y «ventajas incluidas»

- Cualquier cliente puede agregar su llavero a su cuenta («Mi QR → Mi cuenta y planes → Mis llaveros», con el código y PIN). También desde «Tengo un llavero» → «Agregarlo a mi cuenta».
- Si tiene un plan de pago, ve las estadísticas de sus llaveros. Los llaveros no cuentan en el límite de QR de su plan.
- En /admin, en cada lote, la tarjeta «Ventajas incluidas» activa a todo el lote: estadísticas completas, Excel, resumen semanal y página con varios botones, **solo para esos llaveros**. Duración: para siempre, 12 o 6 meses, contados desde que el cliente agrega el llavero a su cuenta (no se reinicia si lo quita y lo vuelve a agregar).
- Al vencer: el llavero sigue funcionando y su página con botones se queda; las estadísticas se bloquean hasta que compre un plan.
- Las tarjetitas impresas de un lote con ventajas dicen «Incluye estadísticas…».
- El botón «Poner escaneos en 0» del lote borra tus escaneos de prueba antes de entregar.
