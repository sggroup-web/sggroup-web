# Planes de QR para clientes

Los clientes crean su cuenta en **paquitolife3d.com.mx/mi-cuenta**, pagan su plan mes con mes con Mercado Pago
y crean sus propios QR editables. La sección **Planes QR** de la página principal los lleva ahí.

| Plan | Precio | QR editables | Dominio propio |
| --- | --- | --- | --- |
| Básico | $150 / mes | 10 | No |
| Negocio | $350 / mes | 50 | No |
| Marca propia | $600 / mes | 50 | Sí (ej. qr.sunegocio.com) |

Para cambiar un precio o límite se cambia en **dos lugares**: la tabla `plans` de Supabase (lo que se cobra) y `lib/plans.ts` (lo que se muestra).

## Qué pasa en cada caso

- **Sin plan activo** el cliente no puede crear QR, y los QR que ya tenía dejan de funcionar hasta que vuelva a pagar.
  No se borran.
- **Cambio de plan:** paga el nuevo y el anterior se cancela solo en Mercado Pago, para que no se le cobre doble.
- **Cancelar:** botón "Cancelar plan" en su cuenta. Se cancela en Mercado Pago.
- **Cobro rechazado:** Mercado Pago lo pone "en pausa" y los QR se detienen hasta que se cobre.
- **Panel /admin → "Clientes con plan":** ves a todos los clientes. También puedes activar un plan a mano, por ejemplo
  si te pagaron en efectivo. Ojo: cambiarlo ahí no cancela un cobro que el cliente tenga en Mercado Pago.

## Para activarlo (una sola vez)

### 1. Cuentas de clientes (Supabase)
1. Supabase → **Authentication → Sign In / Providers → Email**: activa **"Allow new users to sign up"** y deja activado **"Confirm email"**.
2. **Authentication → URL Configuration**: Site URL `https://paquitolife3d.com.mx` y en Redirect URLs agrega `https://paquitolife3d.com.mx/mi-cuenta`.
3. Recomendado: **Authentication → Emails → SMTP Settings**. El correo gratis de Supabase solo manda unos pocos correos por hora.
   Por ejemplo, Resend o Brevo tienen planes gratis.

### 2. Clave del servidor (Supabase)
Supabase → **Project Settings → API Keys → Secret keys**. Copia la secret key y en Vercel → Settings → Environment Variables crea
`SUPABASE_SECRET_KEY`. **Nunca** la pongas en el código ni la mandes por chat.

### 3. Mercado Pago
1. En mercadopago.com.mx/developers → **Tus integraciones → Crear aplicación** (tipo: Suscripciones).
2. **Credenciales de producción → Access Token**: en Vercel, variable `MP_ACCESS_TOKEN`.
3. **Webhooks → Configurar notificaciones**:
   - URL: `https://paquitolife3d.com.mx/api/mercadopago/webhook`
   - Evento: "Planes y suscripciones".
   - Copia la **clave secreta** y en Vercel crea la variable `MP_WEBHOOK_SECRET`.
4. Redeploy en Vercel.

Nota: Mercado Pago pide que el cliente pague con una cuenta de Mercado Pago que use **el mismo correo** con el que creó su cuenta aquí.

### 4. Dominios propios (plan Marca propia)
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
- Solo el servidor marca un plan como pagado, y solo después de preguntarle a Mercado Pago el estado real del pago.
- En el dominio de un cliente solo funcionan los QR de ese cliente.
