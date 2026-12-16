# Respuestas automáticas en Instagram y Facebook

Cuando alguien comenta una palabra clave (ej. «benchy») en tus publicaciones o reels, le llega tu mensaje privado
con el enlace, y opcionalmente se responde su comentario en público. Todo se maneja en **/admin → Respuestas en redes**.

- Usa la API oficial de Meta (sin servicios de paga).
- Cada persona recibe el mensaje **una vez al día por regla** (no se le manda spam).
- Meta solo deja mandar **un mensaje privado por comentario** y **dentro de los 7 días** del comentario.
- **TikTok no se puede**: su API no permite mandar mensajes cuando alguien comenta (en México). Usa en la app de TikTok
  *Herramientas para empresas → Mensajes automáticos → Respuesta por palabra clave* y pide en el video «mándame BENCHY por mensaje».

## Configuración (una sola vez)

1. **Instagram profesional conectado a tu página de Facebook** (Instagram → Configuración → Centro de cuentas).
   En Instagram activa *Configuración → Mensajes → Herramientas conectadas → Permitir acceso a los mensajes*.
2. **Crea la app** en developers.facebook.com → *Mis apps → Crear app* (tipo Negocio) y vincúlala a tu portafolio comercial.
3. *Configuración → Básica*: copia **Identificador de la app** y **Clave secreta** → Vercel `META_APP_ID` y `META_APP_SECRET`.
   Ahí mismo pon la política de privacidad y la URL de eliminación de datos: `https://paquitolife3d.com.mx/#privacidad`.
4. En Vercel crea `META_VERIFY_TOKEN` (una clave inventada, larga) y haz **Redeploy**.
5. Agrega los productos **Webhooks**, **Messenger** e **Instagram** a la app.
   - Webhooks → objeto **Page**: URL `https://paquitolife3d.com.mx/api/redes/webhook`, el mismo token de verificación → suscribe **feed** y **messaging_postbacks**.
   - Webhooks → objeto **Instagram**: misma URL y token → suscribe **comments** y **messaging_postbacks**.
6. **Graph API Explorer** (developers.facebook.com/tools/explorer): elige tu app → *Generar token* con los permisos
   `pages_show_list, pages_read_engagement, pages_manage_metadata, pages_manage_engagement, pages_messaging,
   instagram_basic, instagram_manage_comments, instagram_manage_messages, business_management` y elige tu página e Instagram.
   Copia el token → /admin → *Respuestas en redes → Sacar el token permanente* → **Convertir** → **Copiar token**
   → Vercel `META_PAGE_TOKEN` → **Redeploy**.
7. En el panel pulsa **Activar avisos de comentarios** (todo debe quedar en ✓) y publica la app (*modo Activo*).
8. Crea la regla y pruébala comentando desde otra cuenta.

Si Meta pide **revisión de la app** para algún permiso, se solicita desde *Revisión de la app* (es gratis; tarda unos días).

## Cómo funciona

- `app/api/redes/webhook` recibe el aviso de Meta (verifica la firma con `META_APP_SECRET`), responde al momento y después contesta.
- `lib/social.ts`: Graph API. `lib/social-match.ts`: cómo se reconoce la palabra (sin mayúsculas, acentos ni signos; palabra completa).
- Tablas `social_rules` (reglas) y `social_events` (historial, se borra a los 90 días). `social_claim` evita contestar dos veces el mismo comentario.
- **Botones (como ManyChat)**: si la regla tiene botones, el 1er mensaje lleva un botón (payload `paquito-regla:<id>`). Al tocarlo, Meta avisa por `messaging_postbacks` y se manda el 2º mensaje con un botón que abre el enlace. Los toques se guardan en `social_clicks`. Si Meta rechaza el botón, se manda texto con el enlace.
