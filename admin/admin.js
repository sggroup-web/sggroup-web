const db = supabase.createClient(SG_CONFIG.url, SG_CONFIG.key, { auth: { storageKey: 'sg-admin', detectSessionInUrl: false } });
const $ = id => document.getElementById(id);

function h(tag, props = {}, ...hijos) {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...hijos.filter(x => x !== null && x !== undefined && x !== false));
    return e;
}

let relojAviso;
function avisar(texto, error = false) {
    const a = $('aviso');
    a.textContent = texto;
    a.className = error ? 'error' : '';
    // Un <dialog> abierto tapa la página: el aviso se muestra dentro de él.
    ($('editor').open ? $('editor') : document.body).append(a);
    a.hidden = false;
    clearTimeout(relojAviso);
    relojAviso = setTimeout(() => { a.hidden = true; }, 5000);
}

// Ejecuta una acción con el botón bloqueado y muestra el error si falla.
async function hacer(boton, accion) {
    if (boton) boton.disabled = true;
    try { await accion(); return true; }
    catch (e) { console.error(e); avisar(e.message || 'Algo falló, intenta de nuevo', true); return false; }
    finally { if (boton) boton.disabled = false; }
}
async function ok(consulta) {
    const { data, error } = await consulta;
    if (error) throw error;
    return data;
}
// Un cambio que no toca ninguna fila es un fallo de permisos, no un éxito.
async function cambiar(consulta) {
    const filas = await ok(consulta.select());
    if (!filas.length) throw new Error('No se guardó: vuelve a entrar al panel');
    return filas[0];
}

/* ---------- Acceso ---------- */
const token = (location.hash.match(/^#activar=([0-9a-f]{64})$/) || [])[1];

function mostrar(dentro) {
    $('panel').hidden = $('acciones').hidden = !dentro;
    $('acceso').hidden = dentro;
    if (dentro) abrir('solicitudes');
}

$('f-entrar').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    hacer(e.submitter, async () => {
        const { error } = await db.auth.signInWithPassword({ email: f.get('correo').trim(), password: f.get('clave') });
        if (error) throw new Error(error.code === 'invalid_credentials' ? 'Correo o contraseña incorrectos' : error.message);
        e.target.reset();
        mostrar(true);
    });
});

$('f-activar').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const clave = f.get('clave');
    if (clave !== f.get('clave2')) return avisar('Las contraseñas no coinciden', true);
    hacer(e.submitter, async () => {
        const r = await fetch(SG_CONFIG.url + '/functions/v1/activar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: SG_CONFIG.key },
            body: JSON.stringify({ token, password: clave })
        });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        history.replaceState(null, '', location.pathname);
        e.target.hidden = true;
        $('f-entrar').hidden = false;
        await ok(db.auth.signInWithPassword({ email: d.email, password: clave }));
        mostrar(true);
        avisar('Listo. Tu usuario es ' + d.email);
    });
});

$('salir').addEventListener('click', async () => {
    await db.auth.signOut({ scope: 'local' });
    $('contenido').replaceChildren();
    mostrar(false);
});

/* ---------- Secciones ---------- */
const secciones = { solicitudes, proyectos, cursos, ajustes, avisos };
let actual;
async function abrir(tab) {
    actual = tab;
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('activa', b.dataset.tab === tab));
    $('contenido').replaceChildren(h('p', { textContent: 'Cargando…' }));
    await hacer(null, async () => {
        const nodos = await secciones[tab]();
        if (actual === tab) $('contenido').replaceChildren(...nodos);
    }) || $('contenido').replaceChildren(h('p', { textContent: 'No se pudo cargar. Vuelve a intentarlo.' }));
}
$('tabs').addEventListener('click', e => e.target.dataset.tab && abrir(e.target.dataset.tab));

const boton = (textContent, onclick, clase = '') => h('button', { type: 'button', className: 'btn ' + clase, textContent, onclick });
const cabeza = (t, ...b) => h('div', { className: 'cabeza' }, h('h1', { textContent: t }), ...b);
const estadoPub = p => h('span', { className: 'etiqueta ' + (p ? 'verde' : 'ambar'), textContent: p ? 'Publicado' : 'Borrador' });

async function solicitudes() {
    const lista = await ok(db.from('solicitudes').select('*').order('creado', { ascending: false }).limit(300));
    const vacio = h('p', { className: 'tarjeta', textContent: 'Aún no hay solicitudes. Aquí aparecerán las que envíen desde el sitio.' });
    const medidor = h('div');
    pintarEspacio(medidor);
    return [cabeza(`Solicitudes (${lista.filter(s => s.estado === 'nueva').length} nuevas)`), medidor, ...(lista.length ? lista.map(tarjeta) : [vacio])];

    function tarjeta(s) {
        const campos = [['Servicio', s.servicio], ['Necesita', s.necesidad], ['Curso', s.curso], ['Participantes', s.participantes], ['Material', s.material], ['Correo', s.correo]].filter(c => c[1]);
        const estado = h('select', { ariaLabel: 'Estado' }, ...['nueva', 'cotizada', 'ganada', 'perdida'].map(x => new Option(x[0].toUpperCase() + x.slice(1), x, false, x === s.estado)));
        const notas = h('textarea', { rows: 2, value: s.notas });
        // 10 dígitos = número mexicano sin lada de país
        const tel = s.telefono.replace(/\D/g, '');
        const t = h('article', { className: 'tarjeta' },
            h('strong', { textContent: s.nombre + (s.empresa ? ` · ${s.empresa}` : '') }),
            h('p', { className: 'gris', textContent: new Date(s.creado).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + s.telefono }),
            h('p', { className: 'detalle', textContent: [...campos.map(c => c.join(': ')), s.descripcion].filter(Boolean).join('\n') }),
            s.archivos > 0 && adjuntos(s, medidor),
            h('label', { textContent: 'Estado' }, estado),
            h('label', { textContent: 'Notas privadas' }, notas),
            h('div', { className: 'botones' },
                boton('Guardar', e => hacer(e.target, async () => {
                    await cambiar(db.from('solicitudes').update({ estado: estado.value, notas: notas.value }).eq('id', s.id));
                    avisar('Guardado');
                })),
                tel.length >= 10 && h('a', { className: 'btn claro', textContent: 'Abrir WhatsApp', target: '_blank', rel: 'noopener', href: 'https://wa.me/' + (tel.length === 10 ? '52' + tel : tel) }),
                boton('Borrar', e => confirm(`¿Borrar la solicitud de ${s.nombre}? No se puede deshacer.`) && hacer(e.target, async () => {
                    if (s.archivos) await borrarPlanos(s.id);
                    await cambiar(db.from('solicitudes').delete().eq('id', s.id));
                    t.remove();
                    pintarEspacio(medidor);
                }), 'peligro')));
        return t;
    }
}

async function listarPlanos(id) {
    return (await ok(db.storage.from('planos').list(id))).map(f => `${id}/${f.name}`);
}
async function borrarPlanos(id) {
    const rutas = await listarPlanos(id);
    if (rutas.length) await ok(db.storage.from('planos').remove(rutas));
    if ((await listarPlanos(id)).length) throw new Error('No se pudieron borrar todos los archivos, intenta de nuevo');
}

// La base deja de aceptar archivos al llegar a este límite (el plan incluye 1 GB).
const LIMITE = 900e6;
async function pintarEspacio(caja) {
    const { data, error } = await db.rpc('espacio_usado');
    if (error) return console.warn(error);
    const lleno = data / LIMITE;
    const mb = data / 1e6;
    const nivel = lleno >= .9 ? 'rojo' : lleno >= .7 ? 'ambar' : '';
    caja.className = 'tarjeta espacio ' + nivel;
    caja.replaceChildren(
        h('p', {}, h('strong', { textContent: 'Espacio para archivos: ' }), `${mb > 0 && mb < 1 ? 'menos de 1' : Math.round(mb)} MB de ${LIMITE / 1e6} MB`),
        h('progress', { max: 1, value: Math.min(1, lleno), ariaLabel: 'Espacio usado' }),
        nivel && h('p', { textContent: lleno >= 1
            ? 'Espacio lleno: los clientes ya no pueden adjuntar archivos. Descarga los importantes y borra los que no necesites.'
            : 'Se está llenando. Descarga los archivos importantes y borra los que ya no necesites.' }));
}

function adjuntos(s, medidor) {
    const caja = h('div', { className: 'botones' });
    const cargar = b => hacer(b, async () => {
        const rutas = await listarPlanos(s.id);
        caja.replaceChildren(...rutas.map(r => {
            const nombre = r.split('/')[1].replace(/^\d-/, '');
            return boton('⬇ ' + nombre, e => hacer(e.target, async () => {
                const { signedUrl } = await ok(db.storage.from('planos').createSignedUrl(r, 300, { download: nombre }));
                location.href = signedUrl;
            }), 'claro');
        }));
        if (rutas.length < s.archivos) caja.append(h('p', { className: 'gris', textContent: `Llegaron ${rutas.length} de ${s.archivos} archivos. Pídele al cliente los que faltan.` }));
    });
    caja.append(boton(`Ver archivos (${s.archivos})`, e => cargar(e.target), 'claro'));
    const borrar = boton('Borrar solo archivos', e => confirm(`¿Borrar los archivos de ${s.nombre}? Descárgalos antes si los necesitas: no se pueden recuperar. Los datos y las notas se conservan.`) && hacer(e.target, async () => {
        await borrarPlanos(s.id);
        await cambiar(db.from('solicitudes').update({ archivos: 0 }).eq('id', s.id));
        s.archivos = 0;
        todo.remove();
        pintarEspacio(medidor);
        avisar('Archivos borrados');
    }), 'peligro');
    const todo = h('div', {}, caja, h('div', { className: 'botones' }, borrar));
    return todo;
}

/* ---------- Avisos al teléfono ---------- */
const enIphone = /iPhone|iPad/.test(navigator.userAgent);
const soportaAvisos = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function avisos() {
    const partes = [cabeza('Avisos al teléfono')];
    if (!soportaAvisos) {
        return [...partes, h('p', { className: 'tarjeta detalle', textContent: enIphone
            ? 'En iPhone falta un paso:\n1. Abre esta página en Safari.\n2. Toca Compartir y luego “Agregar a inicio”.\n3. Abre el panel desde el ícono nuevo, entra con tu contraseña y vuelve a esta sección.'
            : 'Este navegador no permite avisos. Usa Chrome en Android o en tu computadora.' })];
    }
    const reg = await navigator.serviceWorker.register('sw.js');
    const sub = await reg.pushManager.getSubscription();
    const guardada = sub && (await ok(db.from('suscripciones').select('id').eq('endpoint', sub.endpoint))).length > 0;
    return [...partes, h('div', { className: 'tarjeta' },
        h('p', { textContent: guardada ? 'Los avisos están activados en este dispositivo.' : 'Recibe una notificación en este dispositivo cada vez que alguien solicite un servicio.' }),
        h('div', { className: 'botones' },
            !guardada && boton('Activar avisos', e => hacer(e.target, activarAvisos)),
            guardada && boton('Enviar aviso de prueba', e => hacer(e.target, probarAviso)),
            guardada && boton('Desactivar aquí', e => hacer(e.target, async () => {
                await ok(db.from('suscripciones').delete().eq('endpoint', sub.endpoint));
                await sub.unsubscribe();
                await abrir('avisos');
            }), 'claro')))];
}
async function activarAvisos() {
    if (await Notification.requestPermission() !== 'granted') throw new Error('Los avisos están bloqueados. Permítelos en los ajustes del navegador para este sitio.');
    const { publicKey } = await (await fetch(SG_CONFIG.url + '/functions/v1/avisar', { headers: { apikey: SG_CONFIG.key } })).json();
    if (!publicKey) throw new Error('No se pudo conectar con el servicio de avisos');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
    const { keys } = sub.toJSON();
    await ok(db.from('suscripciones').upsert({ endpoint: sub.endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' }));
    await probarAviso();
    await abrir('avisos');
}
async function probarAviso() {
    const { data, error } = await db.functions.invoke('avisar', { body: {} });
    if (error || !data.enviados) throw new Error('No se pudo enviar el aviso de prueba');
    avisar('Aviso enviado: debe llegarte en unos segundos');
}

async function proyectos() {
    const lista = await ok(db.from('proyectos').select('*').order('orden').order('creado', { ascending: false }));
    return [cabeza('Proyectos', boton('Agregar proyecto', () => editar(null))), ...lista.map(p => h('article', { className: 'tarjeta fila' },
        p.imagen && h('img', { alt: '', src: /^https:/.test(p.imagen) ? p.imagen : '../' + p.imagen }),
        h('div', {}, h('strong', { textContent: p.titulo }), h('p', { className: 'gris', textContent: p.categoria }), estadoPub(p.publicado)),
        boton('Editar', () => editar(p), 'claro')))];

    function editar(p) {
        formulario(p ? 'Editar proyecto' : 'Nuevo proyecto', [
            ['titulo', 'Título', { required: true, maxLength: 120 }],
            ['categoria', 'Categoría', { placeholder: 'Ej. Maquinado', maxLength: 80 }],
            ['material', 'Material', { maxLength: 120 }],
            ['proceso', 'Proceso', { maxLength: 120 }],
            ['descripcion', 'Descripción: ¿qué problema resolvió?', { largo: true, maxLength: 1000 }],
            ['foto', p?.imagen ? 'Cambiar foto' : 'Foto', { type: 'file', accept: 'image/*' }],
            ['orden', 'Orden (menor aparece primero)', { type: 'number', step: 1 }]
        ], p || { orden: 0 }, async d => {
            const foto = d.foto;
            delete d.foto;
            if (foto?.size) d.imagen = await subir(foto);
            try {
                await cambiar(p ? db.from('proyectos').update(d).eq('id', p.id) : db.from('proyectos').insert(d));
            } catch (e) {
                if (d.imagen) await quitarFoto(d.imagen);
                throw e;
            }
            if (p && d.imagen) await quitarFoto(p.imagen);
        }, p && (async () => {
            await cambiar(db.from('proyectos').delete().eq('id', p.id));
            await quitarFoto(p.imagen);
        }));
    }
}

// Reduce la foto y elimina sus datos ocultos (como la ubicación) antes de subirla.
async function subir(archivo) {
    let mapa;
    try { mapa = await createImageBitmap(archivo); }
    catch { throw new Error('No pude leer esa foto. Usa JPG o PNG.'); }
    const k = Math.min(1, 1600 / Math.max(mapa.width, mapa.height));
    const c = h('canvas', { width: Math.round(mapa.width * k), height: Math.round(mapa.height * k) });
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(mapa, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    const nombre = crypto.randomUUID() + '.jpg';
    await ok(db.storage.from('proyectos').upload(nombre, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
    return db.storage.from('proyectos').getPublicUrl(nombre).data.publicUrl;
}
async function quitarFoto(direccion) {
    const m = (direccion || '').match(/\/object\/public\/proyectos\/([\w-]+\.jpg)$/);
    if (m) await db.storage.from('proyectos').remove([m[1]]);
}

async function cursos() {
    const lista = await ok(db.from('cursos').select('*').order('orden').order('titulo'));
    const areas = [...new Set(lista.map(c => c.area))];
    const filas = lista.map(c => h('article', { className: 'tarjeta fila' },
        h('div', {}, h('strong', { textContent: c.titulo }), h('p', { className: 'gris', textContent: c.area }), estadoPub(c.publicado)),
        boton('Editar', () => editar(c), 'claro')));
    const buscar = h('input', { type: 'search', placeholder: 'Buscar curso…', ariaLabel: 'Buscar curso' });
    buscar.oninput = () => filas.forEach((f, i) => { f.hidden = !(lista[i].titulo + lista[i].area).toLowerCase().includes(buscar.value.toLowerCase()); });
    return [cabeza('Cursos STPS', boton('Agregar curso', () => editar(null))), h('div', { className: 'tarjeta' }, buscar), ...filas];

    function editar(c) {
        formulario(c ? 'Editar curso' : 'Nuevo curso', [
            ['titulo', 'Nombre del curso', { required: true, maxLength: 300 }],
            ['area', 'Área', { required: true, maxLength: 100, lista: areas }],
            ['orden', 'Orden (menor aparece primero)', { type: 'number', step: 1 }]
        ], c || { orden: 9000 }, d => cambiar(c ? db.from('cursos').update(d).eq('id', c.id) : db.from('cursos').insert(d)),
        c && (() => cambiar(db.from('cursos').delete().eq('id', c.id))));
    }
}

async function ajustes() {
    const lista = await ok(db.from('ajustes').select('*').order('orden'));
    return [cabeza('Textos y contacto'),
        h('p', { className: 'gris detalle', textContent: '“Guardar borrador” solo se ve en “Ver prueba”. “Publicar” lo muestra a tus clientes.' }),
        ...lista.map(a => {
            const campo = h(a.valor.length > 70 ? 'textarea' : 'input', { value: a.borrador ?? a.valor, maxLength: 2000 });
            if (campo.tagName === 'TEXTAREA') campo.rows = 4;
            const marca = h('span', { className: 'etiqueta ambar', textContent: 'Hay un borrador sin publicar', hidden: a.borrador === null });
            const guardar = (b, datos, texto) => hacer(b, async () => {
                const v = datos.valor ?? datos.borrador;
                if (v === '') throw new Error('El texto no puede quedar vacío');
                if (a.clave === 'telefono' && v && v.replace(/\D/g, '').length < 12) throw new Error('Escribe el número con lada del país, por ejemplo +52 55 1234 5678');
                if (a.clave === 'correo' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error('Ese correo no es válido');
                Object.assign(a, await cambiar(db.from('ajustes').update(datos).eq('clave', a.clave)));
                campo.value = a.borrador ?? a.valor;
                marca.hidden = a.borrador === null;
                avisar(texto);
            });
            return h('article', { className: 'tarjeta' }, h('label', { textContent: a.etiqueta }, campo), marca,
                h('div', { className: 'botones' },
                    boton('Publicar', e => guardar(e.target, { valor: campo.value.trim(), borrador: null }, 'Publicado')),
                    boton('Guardar borrador', e => guardar(e.target, { borrador: campo.value.trim() }, 'Borrador guardado'), 'claro'),
                    boton('Descartar borrador', e => guardar(e.target, { borrador: null }, 'Borrador descartado'), 'claro')));
        })];
}

/* ---------- Ventana de edición ---------- */
function formulario(titulo, campos, datos, guardar, borrar) {
    const entradas = {};
    const nodos = campos.map(([clave, texto, { largo, lista, ...props }]) => {
        const i = entradas[clave] = h(largo ? 'textarea' : 'input', props);
        if (props.type !== 'file') i.value = datos[clave] ?? '';
        if (largo) i.rows = 4;
        const l = h('label', { textContent: texto }, i);
        if (lista) {
            i.setAttribute('list', 'opciones');
            l.append(h('datalist', { id: 'opciones' }, ...lista.map(x => new Option(x, x))));
        }
        return l;
    });
    const pub = h('input', { type: 'checkbox', checked: Boolean(datos.publicado) });
    const cerrar = () => { $('editor').close(); return abrir(actual); };
    const f = $('f-editor');
    f.replaceChildren(h('h1', { textContent: titulo }), ...nodos,
        h('label', { className: 'check' }, pub, 'Publicado (visible para clientes)'),
        h('div', { className: 'botones' },
            h('button', { className: 'btn', textContent: 'Guardar' }),
            boton('Cancelar', () => $('editor').close(), 'claro'),
            borrar && boton('Borrar', e => confirm('¿Borrar? No se puede deshacer.') && hacer(e.target, async () => { await borrar(); await cerrar(); avisar('Borrado'); }), 'peligro')));
    f.onsubmit = e => {
        e.preventDefault();
        hacer(e.submitter, async () => {
            const d = { publicado: pub.checked };
            for (const [k, i] of Object.entries(entradas)) {
                d[k] = i.type === 'file' ? i.files[0] : i.type === 'number' ? parseInt(i.value, 10) || 0 : i.value.trim();
            }
            await guardar(d);
            await cerrar();
            avisar('Guardado');
        });
    };
    $('editor').showModal();
}

/* ---------- Inicio ---------- */
navigator.serviceWorker?.addEventListener('message', () => { if (!$('panel').hidden) abrir('solicitudes'); });
if (token) {
    $('f-entrar').hidden = true;
    $('f-activar').hidden = false;
    $('acceso').hidden = false;
} else {
    db.auth.getSession().then(({ data }) => mostrar(Boolean(data.session)));
}
