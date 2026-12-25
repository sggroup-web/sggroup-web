const SERVICE_NEEDS = {
  "Ingeniería y diseño": [
    "Diseño mecánico desde cero",
    "Modelado 3D de pieza o ensamble",
    "Elaboración o actualización de planos",
    "Levantamiento de una pieza existente",
    "Rediseño o mejora de un componente",
    "Desarrollo de mecanismo o ensamble",
    "Desarrollo integral de un proyecto",
    "Revisión técnica o viabilidad",
    "Otro"
  ],
  "Manufactura": [
    "Fabricación de pieza sobre plano",
    "Fabricación de una pieza completa",
    "Torneado convencional",
    "Torneado CNC",
    "Fresado convencional",
    "Fresado CNC / centro de maquinado",
    "Electroerosión",
    "Recubrimiento o acabado: pavonado",
    "Recubrimiento o acabado: galvanizado",
    "Otro recubrimiento o acabado",
    "Revisión del proceso de fabricación",
    "Otro"
  ],
  "Impresión 3D": [
    "Prototipo funcional",
    "Pieza final o funcional",
    "Refacción",
    "Plantilla, guía o fixture",
    "Modelo visual",
    "Reproducción de una pieza",
    "Impresión de un archivo 3D existente",
    "Diseño + impresión 3D",
    "Otro"
  ],
  "Capacitación y asesoría normativa STPS": [
    "Cotización de un curso",
    "Capacitación para grupo empresarial",
    "Capacitación en las instalaciones del cliente",
    "Curso con constancia DC-3, cuando aplique",
    "Asesoría normativa STPS",
    "Asesoría PASST / VELAVO",
    "Información sobre una NOM específica",
    "Otro"
  ],
  "No estoy seguro / Otro": [
    "Quiero explicar mi necesidad",
    "Necesito orientación para elegir el servicio",
    "Otro"
  ]
};

const header = document.querySelector('.site-header');
const toggle = document.getElementById('menu-toggle');
const nav = document.getElementById('main-nav');
const dropdown = document.querySelector('.nav-dropdown');
const dropBtn = document.querySelector('.dropdown-toggle');

function closeMenu() {
    if (!nav || !toggle) return;
    nav.classList.remove('open');
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded','false');
    toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
}

if (toggle && nav) {
    toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        document.body.classList.toggle('menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.innerHTML = open
            ? '<i class="fa-solid fa-xmark"></i>'
            : '<i class="fa-solid fa-bars"></i>';
    });
}

if (dropBtn && dropdown) {
    dropBtn.addEventListener('click', (e) => {
        if (innerWidth <= 900) {
            e.preventDefault();
            const open = dropdown.classList.toggle('open');
            dropBtn.setAttribute('aria-expanded', String(open));
        }
    });
}

document.querySelectorAll('.main-nav a').forEach(a => a.addEventListener('click', closeMenu));
document.querySelectorAll('[data-year]').forEach(e => e.textContent = new Date().getFullYear());

const observer = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries, o) => entries.forEach(x => {
        if (x.isIntersecting) {
            x.target.classList.add('visible');
            o.unobserve(x.target);
        }
    }), {threshold:.12})
    : null;

document.querySelectorAll('.reveal').forEach(el => observer ? observer.observe(el) : el.classList.add('visible'));

function isSTPS(value) {
    return (value || '').toLowerCase().includes('stps');
}

function populateNeeds(serviceSelect, needWrap, needSelect) {
    if (!serviceSelect || !needSelect) return;

    const service = serviceSelect.value;
    const options = SERVICE_NEEDS[service] || [];

    needSelect.innerHTML = '<option value="">Selecciona una opción</option>';

    options.forEach(item => {
        const option = document.createElement('option');
        option.value = item;
        option.textContent = item;
        needSelect.appendChild(option);
    });

    if (needWrap) needWrap.hidden = !service;
    needSelect.required = Boolean(service);
}

function setupGeneralForm(form) {
    const serviceSelect = form.querySelector('[data-service-select]');
    const needWrap = form.querySelector('.dynamic-need');
    const needSelect = form.querySelector('[data-need-select]');
    const stps = form.querySelector('.conditional-stps');
    const course = form.querySelector('[name="curso"]');
    const participants = form.querySelector('[name="participantes"]');

    function sync() {
        populateNeeds(serviceSelect, needWrap, needSelect);

        const showSTPS = isSTPS(serviceSelect?.value);
        if (stps) stps.hidden = !showSTPS;
        if (course) course.required = showSTPS;
        if (participants) participants.required = showSTPS;
    }

    serviceSelect?.addEventListener('change', sync);
    sync();
}

function buildMessage(form) {
    const fd = new FormData(form);
    const service = fd.get('servicio') || form.dataset.fixedService || 'No indicado';

    const lines = [
        'Hola SG GROUP, quiero solicitar información.',
        '',
        `Nombre: ${fd.get('nombre') || 'No indicado'}`,
        `Empresa: ${fd.get('empresa') || 'No indicado'}`,
        `Teléfono: ${fd.get('telefono') || 'No indicado'}`,
        `Correo: ${fd.get('correo') || 'No indicado'}`,
        `Servicio: ${service}`,
        `Qué necesito: ${fd.get('necesidad') || 'No indicado'}`
    ];

    if (isSTPS(service)) {
        lines.push(`Curso o tema: ${fd.get('curso') || 'No indicado'}`);
        lines.push(`Número de participantes: ${fd.get('participantes') || 'No indicado'}`);
    }

    if (fd.has('material')) {
        lines.push(`Material, proceso o aplicación: ${fd.get('material') || 'No indicado'}`);
    }

    lines.push(`Descripción: ${fd.get('descripcion') || 'No indicado'}`);

    return lines.join('\n');
}

document.querySelectorAll('[data-quote-form]').forEach(form => {
    if (form.hasAttribute('data-general-form')) {
        setupGeneralForm(form);
    }

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const files = [...(form.querySelector('[data-archivos]')?.files || [])];
        const link = message => `https://wa.me/${window.SG_WHATSAPP || '525549719619'}?text=${encodeURIComponent(message)}`;

        if (!files.length || !window.enviarConArchivos) {
            window.open(link(buildMessage(form)), '_blank', 'noopener');
            window.guardarSolicitud?.(new FormData(form));
            return;
        }

        // Con archivos: primero se suben y al terminar se ofrece WhatsApp.
        // Abrirlo antes puede interrumpir la carga en el celular.
        const button = form.querySelector('[type="submit"]');
        const status = form.querySelector('.envio-estado') || form.appendChild(document.createElement('p'));
        const label = button.textContent;
        status.className = 'envio-estado';
        status.setAttribute('role', 'status');
        button.disabled = true;

        try {
            await window.enviarConArchivos(new FormData(form), files, pct => {
                button.textContent = `Subiendo archivos… ${pct}%`;
            });
            const a = document.createElement('a');
            a.className = 'btn btn-solid';
            a.target = '_blank';
            a.rel = 'noopener';
            a.href = link(`${buildMessage(form)}\nArchivos enviados en el sitio: ${files.map(f => f.name).join(', ')}`);
            a.textContent = 'Continuar en WhatsApp';
            status.replaceChildren('Recibimos tu solicitud y tus archivos. Si quieres, continúa la conversación:', a);
            form.reset();
            form.querySelector('[data-service-select]')?.dispatchEvent(new Event('change'));
        } catch (error) {
            console.warn(error);
            const a = document.createElement('a');
            a.target = '_blank';
            a.rel = 'noopener';
            a.href = link(buildMessage(form));
            a.textContent = 'Enviar por WhatsApp';
            status.replaceChildren(`${error.aviso || 'No se pudieron subir todos los archivos.'} También puedes mandarlos por WhatsApp: `, a);
        } finally {
            button.disabled = false;
            button.textContent = label;
        }
    });
});

document.querySelectorAll('.course-chip').forEach(btn => {
    btn.addEventListener('click', () => {
        const form = document.querySelector('[data-fixed-service*="STPS"]');
        if (!form) return;

        const course = form.querySelector('[name="curso"]');
        const need = form.querySelector('[name="necesidad"]');
        const desc = form.querySelector('[name="descripcion"]');
        const selectedCourse = btn.dataset.course || btn.textContent.trim();

        if (course) course.value = selectedCourse;
        if (need) need.value = 'Cotización de un curso';
        if (desc) desc.value = `Me interesa recibir información y cotización sobre la capacitación: "${selectedCourse}".`;

        document.getElementById('cotizar')?.scrollIntoView({behavior:'smooth'});
    });
});