// Material de apoyo: guías en imagen que se abren en la página principal con su propio enlace (#id).
// Para agregar otra guía: sube la imagen a public/guias/ y agrega un elemento aquí.

export type Guide = {
  /** Va en el enlace: paquitolife3d.com.mx/#<id> */
  id: string;
  title: string;
  summary: string;
  /** Imágenes que se ven en la página (una o varias hojas). */
  pages: { src: string; width: number; height: number }[];
  /** Miniatura para la tarjeta de «Material de apoyo». */
  thumb: { src: string; width: number; height: number };
  /** Archivo para descargar (imagen o PDF). */
  download: { href: string; filename: string; label: string };
  /** Botón extra opcional (ej. ir a descargar el modelo). */
  related?: { href: string; label: string };
  /** El contenido en texto (lectores de pantalla y buscadores): tabla de filamentos o secciones con puntos. */
  rows?: { name: string; use: string; data: string; note: string }[];
  sections?: { title: string; items: string[] }[];
  note?: string;
  /** Recomendaciones destacadas al lado de la guía (ej. la impresora que recomiendo con su link de compra). */
  picks?: {
    label: string;
    name: string;
    text: string;
    points: string[];
    image: { src: string; width: number; height: number };
    href: string;
    cta: string;
  }[];
  /** En celular, mostrar las recomendaciones hasta abajo (después de redes y texto) en vez de arriba. */
  picksLast?: boolean;
};

export const GUIDES: Guide[] = [
  {
    id: 'costura',
    title: 'Adiós, costura: 4 trucos',
    summary: 'Esconde la línea de la costura en tus piezas: alineado, trasera, pintada o tipo bufanda, y dónde está cada ajuste en Bambu Studio.',
    pages: [{ src: '/guias/costura/guia-costura.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/costura/mini.webp', width: 360, height: 640 },
    download: { href: '/guias/costura/guia-costura.png', filename: 'paquito-adios-costura.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para practicar' },
    sections: [
      {
        title: '1. Alineado: piezas con esquinas',
        items: ['La línea se va a una esquina y casi no se nota.', 'Calidad → Costura → Posición: Alineado.'],
      },
      {
        title: '2. Trasera: si un lado no se ve',
        items: ['Gira tu pieza: la línea queda en el lado de atrás de la cama.', 'Posición: Trasera.'],
      },
      {
        title: '3. Píntala: tú decides por dónde pasa',
        items: ['Selecciona tu pieza y usa «Pintar costura» en la barra de arriba.', 'Pinta una ranura o esquina.'],
      },
      {
        title: '4. Bufanda: piezas redondas',
        items: ['Activa «Anular el ajuste de costura de filamento para bufanda».', 'Pon «Tipo de costura de cicatriz» en Contorno.'],
      },
    ],
    note: 'Nombres de Bambu Studio con ajustes avanzados activos (cambian según la versión). Revisa la vista previa al rebanar.',
  },
  {
    id: 'piezas-lisas',
    title: '3 pruebas para piezas bien lisas',
    summary:
      'Primera capa, capa de arriba y planchado: qué mirar en cada prueba y qué ajuste cambiar en tu laminador para que tus piezas salgan parejitas.',
    pages: [{ src: '/guias/piezas-lisas/guia-piezas-lisas.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/piezas-lisas/mini.webp', width: 360, height: 640 },
    download: { href: '/guias/piezas-lisas/guia-piezas-lisas.png', filename: 'paquito-piezas-lisas.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para practicar' },
    sections: [
      {
        title: '1. Primera capa',
        items: ['Elige el círculo con el centro más parejito.', 'Ajuste: Flujo de la primera capa.'],
      },
      {
        title: '2. Capa de arriba',
        items: ['Huequitos = falta plástico. Rayas = sobra.', 'Ajuste: Flujo de la superficie superior.'],
      },
      {
        title: '3. Planchado (solo partes planas)',
        items: ['Punto de partida en PLA: 30 mm/s y 20 %.', 'Ajustes: Velocidad y flujo de planchado.'],
      },
      {
        title: 'Importante',
        items: ['Activa el Modo desarrollador en Preferencias.', 'Repite las pruebas con cada filamento.'],
      },
    ],
    note: 'Valores de referencia para empezar; cada impresora y filamento se comporta distinto.',
  },
  {
    id: 'soportes',
    title: 'Soportes que salen de un jalón',
    summary:
      'Usa PETG solo en la capa de interfaz y tus soportes de PLA se despegan con la mano, sin marcas. Los 4 ajustes exactos para tu laminador.',
    pages: [{ src: '/guias/soportes/guia-soportes.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/soportes/mini.webp', width: 360, height: 640 },
    download: { href: '/guias/soportes/guia-soportes.png', filename: 'paquito-soportes.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para practicar' },
    sections: [
      {
        title: 'Pieza de PLA: solo la capa de contacto en PETG',
        items: [
          'Interfaz de soporte: PETG (el resto del soporte y la pieza van en PLA).',
          'Distancia Z superior: 0 mm.',
          'Espaciado de interfaz: 0 mm.',
          'Capas de interfaz: 2.',
        ],
      },
      {
        title: 'Tips',
        items: [
          'Seca tu PETG y sube un poco la purga para que no se mezcle con el PLA.',
          '¿Tu pieza es de PETG? Al revés: usa PLA en la interfaz.',
          '¿Imprimes con un solo material? Deja una distancia Z de 0.20 a 0.25 mm.',
        ],
      },
    ],
    note: 'Necesitas una impresora multicolor o con cambio de filamento (por ejemplo, con AMS). Valores de referencia; prueba primero con una pieza chica.',
  },
  {
    id: 'hilitos',
    title: 'Adiós hilitos: temperatura y retracción',
    summary:
      'Temperatura de boquilla y retracción (extrusor directo y bowden) para PLA, PETG, TPU, ABS y ASA, y cómo ajustarlo paso a paso para quitar los hilos.',
    pages: [{ src: '/guias/hilitos/guia-hilitos.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/hilitos/mini.webp', width: 360, height: 640 },
    download: { href: '/guias/hilitos/guia-hilitos.png', filename: 'paquito-adios-hilitos.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para practicar' },
    picksLast: true,
    picks: [
      {
        label: 'Mi mejor recomendación calidad-precio',
        name: 'Bambu Lab A1 Combo',
        text: 'La que yo compraría para empezar: fácil, rápida y ya trae el AMS lite para imprimir hasta en 4 colores.',
        points: ['Se calibra sola', 'Cama de 25.6 × 25.6 cm', 'Multicolor (AMS lite, 4 colores)'],
        image: { src: '/guias/impresoras/bambu-a1-combo.webp', width: 720, height: 602 },
        href: 'https://meli.la/1Tqw2nG',
        cta: 'Verla en Mercado Libre',
      },
    ],
    rows: [
      {
        name: 'PLA',
        use: 'Boquilla 190–220 °C',
        data: 'Retracción directo 0.5–1 mm a 30–40 mm/s · bowden 4–6 mm a 35–45 mm/s',
        note: 'El más fácil. Si hay hilos, baja 5 °C.',
      },
      {
        name: 'PETG',
        use: 'Boquilla 230–250 °C',
        data: 'Retracción directo 0.8–1.5 mm a 25–40 mm/s · bowden 4–6 mm a 25–40 mm/s',
        note: 'El que más hilos hace. Sécalo y baja temperatura.',
      },
      {
        name: 'TPU',
        use: 'Boquilla 210–235 °C',
        data: 'Retracción directo mínima o apagada, lenta (~20 mm/s) · bowden no recomendado',
        note: 'Mucha retracción lo atasca. Imprime lento y sécalo.',
      },
      {
        name: 'ABS',
        use: 'Boquilla 240–260 °C',
        data: 'Retracción directo 0.5–1 mm a 30–40 mm/s · bowden 4–6 mm a 35–45 mm/s',
        note: 'Mejor en impresora cerrada.',
      },
      {
        name: 'ASA',
        use: 'Boquilla 240–260 °C',
        data: 'Retracción directo 0.5–1 mm a 30–40 mm/s · bowden 4–6 mm a 35–45 mm/s',
        note: 'Igual que ABS; ventila tu espacio.',
      },
    ],
    sections: [
      {
        title: 'Cómo ajustarlo',
        items: [
          'Temperatura: imprime una torre de temperatura y quédate con el piso más limpio que no pierda resistencia.',
          'Retracción: cambia de 0.2 mm (directo) o 0.5 mm (bowden) a la vez. Si te pasas, puede atascarse.',
          'Humedad: ¿chasquidos o burbujitas? Seca el filamento y guárdalo con desecante.',
          'Laminador: activa «evitar cruzar perímetros» y «limpiar al retraer» (wipe), si tu laminador lo tiene.',
          'Ya salieron: pistola de calor 1–2 segundos por zona. Más tiempo deforma la pieza.',
        ],
      },
    ],
    note: 'Valores de referencia para empezar. Revisa siempre la etiqueta de tu rollo y el perfil de tu laminador: cada marca, impresora y boquilla se comporta distinto. Cambia un ajuste a la vez.',
  },
  {
    id: 'impresoras',
    title: 'Las mejores impresoras para empezar',
    summary: '5 impresoras 3D para principiantes por presupuesto, con precios aproximados en México y qué revisar antes de comprar.',
    pages: [{ src: '/guias/impresoras/guia-impresoras-v2.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/impresoras/mini-v2.webp', width: 360, height: 640 },
    download: { href: '/guias/impresoras/guia-impresoras-v2.png', filename: 'paquito-impresoras-para-empezar.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para tu primera impresión' },
    picks: [
      {
        label: 'Mi mejor recomendación calidad-precio',
        name: 'Bambu Lab A1 Combo',
        text: 'La que yo compraría para empezar: fácil, rápida y ya trae el AMS lite para imprimir hasta en 4 colores.',
        points: ['Se calibra sola', 'Cama de 25.6 × 25.6 cm', 'Multicolor (AMS lite, 4 colores)'],
        image: { src: '/guias/impresoras/bambu-a1-combo.webp', width: 720, height: 602 },
        href: 'https://meli.la/1Tqw2nG',
        cta: 'Verla en Mercado Libre',
      },
    ],
    sections: [
      {
        title: 'Presupuesto ajustado',
        items: [
          'Creality Ender-3 V3 SE (≈ $4,000): nivelación automática, cama de 22×22 cm, PLA, PETG y TPU. Ojo: pide más ajustes a mano y no tiene versión multicolor.',
          'Bambu Lab A1 mini (≈ $4,800), ideal para empezar: se calibra sola, rápida, silenciosa y compacta. Cama de 18 cm: solo piezas chicas o medianas. Combo AMS lite (4 colores) ≈ $8,000.',
        ],
      },
      {
        title: 'Un poco más de presupuesto',
        items: [
          'Bambu Lab A1 (≈ $6,500–7,300), mi recomendación: igual de fácil que la mini, cama de 25.6×25.6 cm. Para macetas, organizadores o piezas de cosplay. Mejor calidad-precio: A1 Combo (AMS lite) ≈ $9,400.',
          'Elegoo Centauri Carbon (≈ $7,600, precio visto en oferta): cerrada, muy rápida, boquilla de acero endurecido. Permite probar ABS, ASA y filamentos con fibra de carbono. Multicolor: Centauri Carbon 2 Combo ≈ $13,600.',
          'Creality K2 Combo (≈ $15,000), la más completa: cerrada, rápida, se calibra sola. Incluye su sistema multicolor de 4 colores.',
        ],
      },
      {
        title: 'Antes de comprar',
        items: [
          '¿Combo multicolor? Ojo con las purgas: cada cambio de color hace una purga y gastas más material. Si no quieres eso, cómprala sin combo; en varios modelos se agrega después.',
          '¿Vas a usar ABS o ASA? Mejor una impresora cerrada. Para PLA y PETG, una abierta es suficiente.',
        ],
      },
    ],
    note: 'Precios aproximados en pesos mexicanos (dic. 2026), con base en tiendas mexicanas; cambian seguido y varían por tienda. Los precios de combos también son aproximados. Revisa el precio actual antes de comprar.',
  },
  {
    id: 'primera-capa',
    title: 'Tu primera capa perfecta',
    summary: '8 pasos para que tus impresiones sí se peguen: limpieza, altura de boquilla, velocidad, temperatura, brim y PETG.',
    pages: [{ src: '/guias/primera-capa/guia-primera-capa.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/primera-capa/mini.webp', width: 360, height: 640 },
    download: { href: '/guias/primera-capa/guia-primera-capa.png', filename: 'paquito-primera-capa.png', label: 'Descargar imagen' },
    related: { href: '#biblioteca', label: 'Descargar archivos gratis para probar' },
    sections: [
      {
        title: 'Los 8 pasos',
        items: [
          'Limpia la cama antes de imprimir: alcohol isopropílico 90 % o más, con papel o trapo limpio. ¿Sigue sin pegar? Agua tibia (no caliente) con jabón de trastes, y sécala muy bien.',
          'No la toques (grasa de dedos): agarra la placa solo por las orillas. Evita pañuelos con suavizante o cremas: dejan residuo.',
          'Altura de la boquilla (prueba del papel): una hoja debe rozar apenitas entre boquilla y cama, en las esquinas y el centro. Con nivelación automática, ajusta el Z-offset / Live Z poco a poco.',
          'Lee tu primera capa: muy lejos se ven líneas redondas y separadas; muy cerca casi no sale plástico o raya la cama. Bien: líneas un poco aplastadas y unidas entre sí.',
          'Despacito: imprime la primera capa más lenta que el resto, por ejemplo al 50–75 % de la velocidad normal.',
          'Temperatura de cama: usa la que recomienda tu filamento (guía: PLA ≈ 55–65 °C). ¿Se despega? Súbele de 5 a 10 °C.',
          'Piezas chiquitas: activa el brim en tu laminador para tener más superficie de agarre. También ayuda si las esquinas se levantan.',
          'Ojo con el PETG: en PEI liso puede pegarse tanto que dañe la placa. Usa barra de pegamento (PVA) como separador. Nunca Kola Loca.',
          'Cambia un ajuste a la vez y prueba con una pieza plana chiquita.',
        ],
      },
    ],
    note: 'Valores de referencia; cada impresora, cama y filamento se comporta distinto. Revisa las recomendaciones de tu fabricante.',
  },
  {
    id: 'filamentos',
    title: 'Guía de filamentos',
    summary: 'PLA, PETG, TPU, ABS y ASA: para qué sirve cada uno, temperaturas y qué cuidar al imprimir.',
    pages: [{ src: '/guias/guia-filamentos.webp', width: 1080, height: 1920 }],
    thumb: { src: '/guias/guia-filamentos-mini.webp', width: 360, height: 640 },
    download: { href: '/guias/guia-filamentos.png', filename: 'paquito-filamentos.png', label: 'Descargar imagen' },
    picks: [
      {
        label: 'Filamento que uso y recomiendo',
        name: 'Bambu Lab PLA Lite · Negro (recarga)',
        text: 'Viene sin carrete: es más barato y lo montas en un carrete reutilizable que ya tengas.',
        points: ['PLA fácil de imprimir', 'Recarga sin carrete'],
        image: { src: '/guias/filamentos/pla-lite-negro-recarga.webp', width: 600, height: 521 },
        href: 'https://meli.la/1FKEBQy',
        cta: 'Verlo en Mercado Libre',
      },
      {
        label: 'Filamento que uso y recomiendo',
        name: 'Bambu Lab PLA Lite · Amarillo',
        text: 'Con su carrete, listo para poner en tu impresora.',
        points: ['PLA fácil de imprimir', 'Con carrete'],
        image: { src: '/guias/filamentos/pla-lite-amarillo.webp', width: 600, height: 484 },
        href: 'https://meli.la/2mPg5cE',
        cta: 'Verlo en Mercado Libre',
      },
    ],
    note: 'Valores de referencia. Revisa siempre lo que indica tu carrete: cada marca cambia un poco.',
    rows: [
      {
        name: 'PLA',
        use: 'Figuras, decoración, prototipos',
        data: 'Boquilla ≈210 °C · cama 60 °C · sin impresora cerrada · se ablanda arriba de 60 °C',
        note: 'El más fácil: mucho detalle, casi no se deforma, barato. No lo dejes al sol ni en el coche.',
      },
      {
        name: 'PETG',
        use: 'Piezas mecánicas, soportes, exterior',
        data: 'Boquilla 230–240 °C · cama 85–90 °C · sin impresora cerrada · aguanta menos de 80 °C',
        note: 'Resistente, algo flexible, aguanta agua y humedad. En placa lisa se pega de más: usa texturizada o pegamento. Hace hilitos.',
      },
      {
        name: 'TPU',
        use: 'Fundas, llantas, sellos, suelas',
        data: 'Boquilla 230–245 °C · cama 60–75 °C · velocidad 20–40 mm/s · filamento seco',
        note: 'El flexible. Imprímelo lento y bien seco: absorbe humedad.',
      },
      {
        name: 'ABS',
        use: 'Piezas técnicas, calor, acabado con acetona',
        data: 'Boquilla ≈255 °C · cama ≈100 °C · impresora cerrada · con ventilación',
        note: 'Duro, aguanta el calor, se alisa con acetona. Se deforma sin impresora cerrada; el sol lo pone amarillo y quebradizo.',
      },
      {
        name: 'ASA',
        use: 'Exterior, sol, calor',
        data: 'Boquilla ≈260 °C · cama 105–110 °C · impresora cerrada · aguanta ≈93 °C',
        note: 'Como el ABS pero resistente a los rayos UV: ideal para piezas al aire libre. Necesita ventilación.',
      },
    ],
  },
  {
    id: 'guia-benchy',
    title: 'Guía «Tu primer Benchy»',
    summary: 'Qué revisar antes y durante tu primera impresión, las 7 zonas del barquito y cómo leer los defectos.',
    pages: [1, 2, 3, 4].map((n) => ({ src: `/guias/benchy/pagina-${n}.webp`, width: 1224, height: 1584 })),
    thumb: { src: '/guias/benchy/mini.webp', width: 360, height: 466 },
    download: { href: '/biblioteca/benchy/guia-tu-primer-benchy.pdf', filename: 'guia-tu-primer-benchy.pdf', label: 'Descargar PDF' },
    related: { href: '#benchy', label: 'Descargar el Benchy gratis (STL / 3MF)' },
    sections: [
      {
        title: '¿Qué es el Benchy?',
        items: [
          'Es un pequeño barco 3D diseñado como modelo de prueba. Su forma reúne detalles que ayudan a observar cómo responde tu impresora: paredes, puentes, voladizos, curvas, esquinas y superficies.',
          'Importante: es una prueba orientativa, no una certificación de que tu impresora esté perfectamente calibrada. Un solo defecto puede tener varias causas; cambia una variable a la vez y vuelve a probar.',
          'Objetivo: imprimirlo con un perfil PLA estándar y usarlo como punto de referencia para futuras mejoras.',
        ],
      },
      {
        title: '1. Antes de imprimir',
        items: [
          'Filamento: usa PLA en buen estado y seco. Si sospechas humedad, sécalo siguiendo las indicaciones del fabricante.',
          'Superficie: limpia la cama con el método recomendado para tu tipo de superficie. Evita tocar la zona de impresión con los dedos.',
          'Perfil: selecciona el perfil correcto de impresora, boquilla y material en tu laminador.',
          'Primera capa: confirma que la cama esté correctamente instalada y que la primera capa se adhiera de forma uniforme.',
          'Archivo: descarga un Benchy confiable y revisa la orientación. Normalmente se imprime apoyado sobre su base, sin soportes.',
          'Entorno: evita corrientes de aire y asegúrate de que la impresora tenga ventilación adecuada según el material y el fabricante.',
          'Ajustes sugeridos: PLA; altura de capa del perfil (por ejemplo 0.20 mm); soportes desactivados; velocidad y temperatura del perfil validado. No existe un tiempo o temperatura universal: anota qué configuración usaste.',
        ],
      },
      {
        title: '2. Mientras imprimes',
        items: [
          'Mira la primera capa completa: debe pegarse parejo, sin levantarse ni arrastrarse.',
          'Si no se pega, detén y corrige: es mejor reiniciar a los 2 minutos que perder toda la impresión.',
          'No muevas ni golpees la impresora y evita corrientes de aire.',
          'No la dejes totalmente sola y sigue las recomendaciones de seguridad del fabricante.',
        ],
      },
      {
        title: '3. Las 7 zonas que debes revisar',
        items: [
          'Primera capa y base: debe verse continua y bien adherida. Si hay zonas despegadas, líneas separadas o una base muy aplastada, revisa limpieza, nivelación y Z-offset.',
          'Paredes del casco: busca líneas uniformes. Ondulaciones o ecos cerca de las esquinas pueden indicar vibración, holguras o ajustes de movimiento.',
          'Proa y voladizos: bordes caídos o deformados pueden relacionarse con refrigeración, velocidad, temperatura o geometría.',
          'Puentes: hilos flojos o caídos pueden señalar que conviene revisar ventilación, velocidad de puente y flujo.',
          'Ventanas: los marcos deben conservar su forma. Si se cierran o deforman, revisa flujo, temperatura, precisión y enfriamiento.',
          'Techo y superficies superiores: huecos, líneas muy marcadas o acabado irregular; revisa capas superiores, flujo y altura de capa.',
          'Chimenea y detalles pequeños: bordes definidos y sin exceso de material. Hilos finos pueden ser stringing; pequeños bultos pueden venir de la costura o la presión.',
          'Tip: toma una foto del Benchy desde el mismo ángulo cada vez para comparar cambios reales.',
        ],
      },
      {
        title: '4. Diagnóstico inicial',
        items: [
          'Hilos finos entre partes (stringing): humedad del filamento, temperatura y ajustes de retracción.',
          'Base levantada o esquinas despegadas: limpieza de cama, adhesión, temperatura de cama y corrientes de aire.',
          'Ondas o ecos después de esquinas: vibraciones, fijación de la impresora, correas y aceleración.',
          'Puentes caídos: ventilación, velocidad de puente, temperatura y longitud del puente.',
          'Huecos o líneas insuficientes: flujo, alimentación del filamento, boquilla parcialmente obstruida y perfil.',
          'Bultos o costura visible: ubicación de la costura, presión/flujo y configuración del laminador.',
        ],
      },
      {
        title: '5. Registra tu primera prueba',
        items: [
          'Anota fecha, impresora, filamento y marca, color, boquilla, altura de capa, temperaturas de boquilla y cama, tiempo de impresión, si usaste soportes y tu observación.',
          'Guarda este Benchy como referencia: cuando cambies de filamento, boquilla o perfil, imprime otro y compara. La mejora se consigue con pruebas controladas, no cambiando todo al mismo tiempo.',
        ],
      },
    ],
    note: 'Material educativo general. Consulta siempre las recomendaciones del fabricante de tu impresora, filamento y superficie de impresión. 3DBenchy de Daniel Norée y Paulo Kiefe, dominio público (CC0 1.0).',
  },
];
