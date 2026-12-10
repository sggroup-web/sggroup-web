# Cómo activar los QR y NFC dinámicos

Con esto cada pieza lleva un enlace tuyo, por ejemplo `paquitolife3d.com.mx/t/barber1930`.
Tú decides a dónde lleva desde tu panel (`paquitolife3d.com.mx/admin`) y lo puedes cambiar cuando quieras,
**sin reimprimir la pieza ni reprogramar la etiqueta NFC**. También ves cuántas veces la escanean.

Se hace **una sola vez** y tarda unos 15 minutos.

---

## Paso 1. Crear tu base de datos gratis en Supabase

1. Entra a **https://supabase.com** y haz clic en **Start your project**.
2. Entra con **GitHub** (la misma cuenta que ya conectaste).
3. Clic en **New project**:
   - **Name:** `paquito-life3d`
   - **Database Password:** inventa una contraseña y **guárdala** en un lugar seguro.
   - **Region:** elige la más cercana a México (por ejemplo **East US**).
4. Clic en **Create new project** y espera 1 o 2 minutos a que termine.

## Paso 2. Crear las tablas (copiar y pegar)

1. En el menú de la izquierda abre **SQL Editor**.
2. Abre el archivo `supabase/schema.sql` de tu proyecto en Visual Studio Code,
   selecciona todo (**Ctrl + A**) y cópialo (**Ctrl + C**).
3. Pégalo en el SQL Editor de Supabase y presiona **Run**.
4. Debe decir **Success. No rows returned**. ¡Listo!

## Paso 3. Crear tu usuario del panel

1. En el menú de la izquierda: **Authentication → Users**.
2. Clic en **Add user → Create new user**.
3. Escribe tu correo y una contraseña, y **activa "Auto Confirm User"**.
4. Clic en **Create user**.

## Paso 4. Hacerte administrador

1. Vuelve a **SQL Editor** y abre una consulta nueva (**New query**).
2. Pega esto **cambiando `TU_CORREO` por el correo del paso 3** (deja las comillas):

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'TU_CORREO';
   ```

3. Presiona **Run**. Debe decir **Success**.

## Paso 5. Cerrar los registros públicos (seguridad)

En **Authentication → Sign In / Providers** (o **Settings**), apaga la opción
**"Allow new users to sign up"**. Así nadie más puede crearse una cuenta.
Aunque alguien lo intentara, no podría ver ni cambiar tus enlaces, pero es mejor cerrarlo.

## Paso 6. Copiar tus 2 datos de conexión

1. Ve a **Project Settings** (engrane abajo a la izquierda) → **API Keys**.
2. Copia la **Publishable key** (empieza con `sb_publishable_…`).
3. Copia la **Project URL** (está en **Project Settings → Data API**, o en el botón **Connect**).
   Se ve como `https://abcdefgh.supabase.co`.

> ⚠️ **Nunca** copies la **Secret key** ni la **service_role** en tu proyecto. Solo la *Publishable*.

## Paso 7. Probarlo en tu computadora

1. En Visual Studio Code, dentro de la carpeta `paquito`, crea un archivo nuevo llamado **`.env.local`**
   (con el punto al inicio).
2. Pega esto con tus datos del paso 6:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxx
   ```

3. Guarda (**Ctrl + S**). En la terminal detén la página con **Ctrl + C** y vuelve a escribir `npm run dev`.
4. Abre **http://localhost:3000/admin** y entra con tu correo y contraseña del paso 3.

El archivo `.env.local` **no se sube a GitHub** (está protegido), así que tus datos no quedan públicos.

## Paso 8. Activarlo en internet (Vercel)

1. En Vercel abre tu proyecto → **Settings → Environment Variables**.
2. Agrega las dos variables del paso 7 (mismo nombre, mismo valor).
3. Ve a **Deployments**, en el último clic en **⋯ → Redeploy**.
4. Tu panel queda en **paquitolife3d.com.mx/admin**.

> Los QR apuntan a `paquitolife3d.com.mx`, así que **funcionan cuando tu dominio ya esté conectado en Vercel**.
> Puedes crear y descargar QR desde antes; empezarán a funcionar en cuanto el sitio esté publicado.

---

## Cómo se usa (día a día)

1. Entra a **/admin** → **+ Nuevo enlace**.
2. Escribe el nombre, el cliente y **a dónde debe llevar** (Instagram, WhatsApp, menú, reseñas de Google…).
3. Opcional: un código fácil, como `barber1930`. Si lo dejas vacío se crea uno solo.
4. Descarga el QR:
   - **SVG para impresión 3D:** solo los cuadritos, sin fondo. En Bambu Studio usa
     **Archivo → Importar** y colócalo en relieve sobre tu pieza.
     Recomendado: **mínimo 3.5 × 3.5 cm**, relieve de 0.6 a 1 mm, y color de alto contraste (negro sobre blanco).
   - **PNG / SVG con fondo:** para imprimir en papel o usar en diseños.
5. Para NFC: copia el **Enlace para NFC** y grábalo con la app gratuita **NFC Tools**
   (Escribir → Añadir registro → URL → pegar → Escribir → acercar la etiqueta).
6. ¿El cliente cambió de Instagram? **Editar** → nuevo destino → Guardar. La pieza sigue funcionando.
7. **Pausar** detiene el enlace sin borrarlo (muestra un aviso amable). **Eliminar** lo borra para siempre.

Siempre **prueba el QR con tu celular** antes de entregar la pieza.

---

## Llaveros para vender (el cliente configura su propio QR)

Ideal para hacer, por ejemplo, 100 llaveros iguales y que cada comprador elija a dónde lleva el suyo.

**Tú (una sola vez por lote):**

1. En **/admin** → **+ Lote de llaveros** → ponle un nombre (ej. "Llaveros diciembre" o el nombre del negocio),
   **cuántos llaveros en total** y **cuántos comparten el mismo código y PIN** → **Crear lote**.
   - **1** = cada llavero con su propio código (para vender sueltos).
   - **5** = grupos de 5 llaveros con el mismo QR: si el dueño cambia uno, **cambian los 5**.
     Ej. un negocio pide 20 y quieres 4 grupos: total 20, de 5 en 5 → 4 códigos.
   - Si no da exacto (20 de 6 en 6), el último código lleva los que sobran (6, 6, 6 y 2).
   - Después puedes cambiar cuántos llaveros tiene cada código: **Ver → Editar → Llaveros con este QR**.
2. En la pestaña del lote:
   - **Descargar QR del lote (.zip)**: trae un SVG por código para Bambu Studio (si dice **x5**, imprímelo en 5 llaveros) y una hoja
     `codigos-y-pin.csv` con el código, el PIN y el enlace NFC de cada uno.
   - **Imprimir tarjetitas**: una tarjeta por código con su código, su PIN y las instrucciones.
     Imprime al 100 %, recorta y entrega cada tarjetita con los llaveros de su **mismo número**.
3. Si llevan NFC, graba en cada etiqueta su enlace NFC (está en la hoja y en el botón **Ver** de cada llavero).

**El comprador:**

1. Escanea su llavero (o entra a **paquitolife3d.com.mx** y toca **«Mi QR»**: se abre un panel encima de la página, sin cambiar de página).
2. Como todavía no está configurado, se abre la página con su código ya escrito. Pone su **PIN** de la tarjetita.
3. Elige **WhatsApp, Instagram, TikTok, Facebook u otro enlace** y guarda. Lo puede cambiar cuando quiera.

**Seguridad:** sin el PIN nadie puede cambiar el llavero. Después de 8 intentos fallidos se bloquea 15 minutos.
Si un cliente pierde su tarjetita, búscalo en tu panel por su código: ahí ves su PIN.
También puedes **Pausar** cualquier llavero si alguien lo usa para algo indebido.
