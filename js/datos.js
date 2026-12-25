// Llena el sitio con lo que se publica desde /admin.
// Si la base de datos no responde, se queda el contenido escrito en el HTML.
(() => {
    const { url, key } = window.SG_CONFIG;
    const prueba = new URLSearchParams(location.search).has('prueba');
    const base = location.pathname.replace(/[^/]*$/, '');
    let token = null;

    if (prueba) {
        try { token = JSON.parse(localStorage.getItem('sg-admin')).access_token; } catch { /* sin sesión */ }
        const barra = document.createElement('div');
        barra.className = 'barra-prueba';
        barra.textContent = token
            ? 'Vista de prueba: incluye borradores que tus clientes no ven. '
            : 'Para ver los borradores, entra primero al panel. ';
        const a = document.createElement('a');
        a.href = base + 'admin/';
        a.textContent = 'Ir al panel';
        barra.append(a);
        document.body.append(barra);
        document.querySelectorAll('a[href]').forEach(l => {
            const h = l.getAttribute('href');
            if (/^[\w-]+\.html/.test(h)) {
                const [p, ancla] = h.split('#');
                l.setAttribute('href', p + '?prueba=1' + (ancla ? '#' + ancla : ''));
            }
        });
    }

    async function leer(ruta) {
        const headers = { apikey: key };
        if (token) headers.Authorization = 'Bearer ' + token;
        const r = await fetch(`${url}/rest/v1/${ruta}`, { headers, signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
        return r.json();
    }

    const el = (tag, clase, texto) => {
        const e = document.createElement(tag);
        if (clase) e.className = clase;
        if (texto) e.textContent = texto;
        return e;
    };

    async function proyectos() {
        const cont = document.querySelector('[data-proyectos]');
        if (!cont) return;
        const max = Number(cont.dataset.proyectos) || 200;
        const lista = await leer(`proyectos?select=*&order=orden,creado.desc&limit=${max}`);
        cont.replaceChildren(...lista.map(p => {
            const art = el('article', 'project-card');
            if (p.imagen) {
                const img = el('img');
                img.src = p.imagen;
                img.alt = p.titulo;
                img.loading = 'lazy';
                art.append(img);
            }
            const d = el('div');
            d.append(el('small', '', (p.publicado ? '' : 'BORRADOR · ') + p.categoria), el('h3', '', p.titulo), el('p', '', p.descripcion));
            const datos = [p.material && `Material: ${p.material}`, p.proceso && `Proceso: ${p.proceso}`].filter(Boolean);
            if (datos.length) d.append(el('p', 'project-datos', datos.join(' · ')));
            art.append(d);
            return art;
        }));
    }

    async function cursos() {
        const cont = document.querySelector('[data-cursos]');
        if (!cont) return;
        const lista = await leer('cursos?select=titulo,area,publicado&order=orden,titulo');
        const areas = [...new Set(lista.map(c => c.area))];

        cont.replaceChildren(...areas.map((area, i) => {
            const sec = el('section', 'stps-category');
            sec.dataset.category = area.toLowerCase();
            const cab = el('div', 'stps-category-heading');
            const t = el('div');
            t.append(el('p', '', 'Área temática'), el('h2', '', area));
            cab.append(el('span', '', String(i + 1).padStart(2, '0')), t);
            const grid = el('div', 'stps-grid');
            lista.filter(c => c.area === area).forEach(c => {
                const card = el('article', 'stps-card');
                card.dataset.course = c.titulo;
                const nom = c.titulo.match(/^NOM-[\d-]+-STPS(-\d+)?/);
                const btn = el('button', 'stps-card-btn', 'Solicitar →');
                btn.type = 'button';
                card.append(el('div', 'stps-card-tag', (c.publicado ? '' : 'BORRADOR · ') + (nom ? nom[0] : 'Curso')), el('h3', '', c.titulo), btn);
                grid.append(card);
            });
            sec.append(cab, grid);
            return sec;
        }));

        const opciones = (sel, valores) => {
            const previo = sel.value;
            sel.replaceChildren(sel.options[0], ...valores.map(([v, t]) => new Option(t, v)));
            if ([...sel.options].some(o => o.value === previo)) sel.value = previo;
        };
        opciones(document.getElementById('stps-course'), lista.map(c => [c.titulo, c.titulo]));
        opciones(document.getElementById('stps-category'), areas.map(a => [a.toLowerCase(), a]));
        window.filtrarCursos?.();
    }

    async function ajustes() {
        const filas = await leer('ajustes?select=' + (token ? 'clave,valor,borrador' : 'clave,valor'));
        const a = Object.fromEntries(filas.map(f => [f.clave, (token && f.borrador) || f.valor]));
        document.querySelectorAll('[data-ajuste]').forEach(e => { if (a[e.dataset.ajuste]) e.textContent = a[e.dataset.ajuste]; });
        const tel = (a.telefono || '').replace(/\D/g, '');
        if (tel.length >= 10) {
            window.SG_WHATSAPP = tel;
            document.querySelectorAll('a[href*="wa.me/"]').forEach(l => {
                l.href = l.href.replace(/wa\.me\/\d+/, 'wa.me/' + tel);
                if (/^\s*\+[\d\s]+$/.test(l.textContent)) l.textContent = a.telefono;
            });
        }
        if (a.correo) document.querySelectorAll('a[href^="mailto:"]').forEach(l => {
            l.href = 'mailto:' + a.correo;
            l.textContent = a.correo;
        });
    }

    // Guarda la solicitud sin detener WhatsApp si algo falla.
    const insertar = (fd, extra = {}) => {
        const campos = { nombre: 120, empresa: 160, telefono: 40, correo: 200, servicio: 120, necesidad: 200, curso: 300, participantes: 20, material: 300, descripcion: 4000 };
        const fila = { ...extra };
        for (const [c, max] of Object.entries(campos)) {
            const v = String(fd.get(c) || '').trim().slice(0, max);
            if (v) fila[c] = v;
        }
        return fetch(`${url}/rest/v1/solicitudes`, {
            method: 'POST',
            keepalive: true,
            headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
            body: JSON.stringify(fila)
        }).then(r => { if (!r.ok) throw new Error('Solicitud: ' + r.status); });
    };
    window.guardarSolicitud = fd => insertar(fd).catch(e => console.warn('No se guardó la solicitud', e));

    const TIPOS = /\.(step|stp|sldprt|sldasm|slddrw|dwg|dxf|iges|igs|x_t|x_b|stl|3mf|obj|ipt|iam|pdf|jpg|jpeg|png|webp|heic|zip|rar|7z)$/i;
    const conAviso = texto => Object.assign(new Error(texto), { aviso: texto });

    function subir(ruta, archivo, avance) {
        return new Promise((ok, falla) => {
            const x = new XMLHttpRequest();
            x.open('POST', `${url}/storage/v1/object/planos/${ruta}`);
            x.setRequestHeader('apikey', key);
            x.setRequestHeader('Content-Type', 'application/octet-stream');
            x.upload.onprogress = e => avance(e.loaded);
            x.onload = () => x.status < 300 ? ok() : falla(new Error(`Archivo: ${x.status} ${x.responseText}`));
            x.onerror = () => falla(new Error('Se perdió la conexión'));
            x.send(archivo);
        });
    }

    window.enviarConArchivos = async (fd, archivos, progreso) => {
        if (archivos.length > 5) throw conAviso('Puedes adjuntar hasta 5 archivos; si son más, júntalos en un ZIP.');
        for (const f of archivos) {
            if (!TIPOS.test(f.name)) throw conAviso(`No se acepta el tipo de archivo de "${f.name}".`);
            if (f.size > 50 * 1024 * 1024) throw conAviso(`"${f.name}" pesa más de 50 MB.`);
            if (!f.size) throw conAviso(`"${f.name}" está vacío.`);
        }
        const id = crypto.randomUUID();
        const total = archivos.reduce((n, f) => n + f.size, 0);
        let listo = 0;
        progreso(0);
        await insertar(fd, { id, archivos: archivos.length });
        for (const [i, f] of archivos.entries()) {
            const punto = f.name.lastIndexOf('.');
            const nombre = f.name.slice(0, punto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').slice(0, 100) || 'archivo';
            await subir(`${id}/${i + 1}-${nombre}${f.name.slice(punto).toLowerCase()}`, f, n => progreso(Math.min(99, Math.round((listo + n) / total * 100))));
            listo += f.size;
        }
        progreso(100);
    };

    [proyectos, cursos, ajustes].forEach(f => f().catch(e => console.warn('Se usa el contenido guardado', e)));
})();
