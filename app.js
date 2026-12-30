/* ============================================================
   ⚙️ CONFIGURACIÓN — EDITA SOLO ESTO PARA PERSONALIZAR
   ============================================================ */
const CONFIG = {
  // Número de WhatsApp en formato internacional, SIN "+" ni espacios
  whatsapp: "573209060582",
  // Guía local: la persona del pueblo que atiende al visitante para
  // orientación y recorridos. Sale en tres sitios (botón del hero, barra de
  // /lugares y canal de contacto) y los tres leen de aquí. En el HTML queda
  // además un href de respaldo, escrito a mano, por si el JS no carga.
  guiaLocal: {
    tel:     "573212737469",   // internacional, sin "+" ni espacios
    visible: "321 273 7469"    // como se lee en pantalla
  },
  // Correo de contacto
  email: "labatecacolombia@gmail.com",
  // Clave gratuita de Web3Forms (https://web3forms.com) para recibir el formulario por correo.
  // Mientras no la pongas, el formulario enviará por WhatsApp automáticamente.
  web3formsKey: "TU_ACCESS_KEY",
  // Cloud name de Cloudinary (https://cloudinary.com — cuenta gratuita).
  // Las fotos se suben a la carpeta "labateca" en la Media Library.
  cloudName: "dwotodtoa",
  // URL del Worker de IA (Cloudflare Workers AI)
  chatWorkerUrl: "https://labateca-chat.labatecacolombia.workers.dev",
  // URL del Worker de reseñas de visitantes (Cloudflare D1). Vacío = sección oculta.
  reviewsWorkerUrl: "https://labateca-reviews.labatecacolombia.workers.dev",
  // Upload preset SIN FIRMA de Cloudinary para fotos de visitantes (carpeta visitantes/)
  uploadPreset: "labateca_visitantes",
  // Centro del pueblo (Parque Principal) — coordenadas del casco urbano
  townCoords: { lat: 7.2996816, lng: -72.49452 },
  // Redes sociales (pon tus enlaces; deja "#" si aún no tienes)
  social: {
    instagram: "#",
    facebook: "#",
    tiktok: "#"
  }
};

/* La dirección que se imprime en el PDF de la guía, sacada de donde el sitio
   se está viendo de verdad.

   Antes estaba escrita a mano como 'labateca-turismo.co', un dominio que NO
   EXISTE (NXDOMAIN): la portada y el pie de CADA página del PDF descargable
   llevaban a la nada. El mismo error se arregló en qr.html —donde los
   carteles impresos del pueblo llevaban ahí— y el PDF se quedó sin el
   arreglo. Así se ajusta solo el día que haya dominio propio, sin que nadie
   tenga que acordarse. Va el host pelado, sin https://, que es como se lee
   en un pie impreso. */
const DIRECCION_SITIO = (typeof location !== "undefined" && location.host)
  ? location.host
  : "labateca-turismo.labatecacolombia.workers.dev";

/* ============================================================
   🖼️ CLOUDINARY HELPER
   cldUrl(publicId, transform) → URL optimizada lista para <img>
   Ejemplo: cldUrl("labateca/lirgua-01", "w_640,h_400,c_fill,f_auto,q_auto")
   Si cloudName está vacío o publicId es vacío, devuelve "".
   ============================================================ */
function cldUrl(publicId, transform) {
  if (!publicId || !CONFIG.cloudName) return '';
  const tr = transform || 'w_640,h_400,c_fill,f_auto,q_auto';
  return `https://res.cloudinary.com/${CONFIG.cloudName}/image/upload/${tr}/${publicId}`;
}

/* Video de Cloudinary (q_auto/f_auto entrega el formato y peso óptimo por dispositivo) */
function cldVideo(publicId, transform) {
  if (!publicId || !CONFIG.cloudName) return '';
  const tr = transform || 'q_auto,f_auto';
  return `https://res.cloudinary.com/${CONFIG.cloudName}/video/upload/${tr}/${publicId}.mp4`;
}
/* Portada del video (primer fotograma como imagen ligera) */
function cldVideoPoster(publicId) {
  if (!publicId || !CONFIG.cloudName) return '';
  return `https://res.cloudinary.com/${CONFIG.cloudName}/video/upload/so_0,w_700,c_fill,f_auto,q_auto/${publicId}.jpg`;
}
/* Convierte cada tarjeta de video en un reproductor con portada que SOLO
   se descarga al dar play: la carga inicial de la portada no se toca.

   Hay dos formas de decirle de dónde sale el video, y entiende las dos:

     data-video="labateca/algo"        → public_id de Cloudinary
     data-video-src="/media/algo.mp4"  → archivo del propio sitio

   La segunda es la que usan los dos videos de «Cómo usar la app»: son
   grabaciones de pantalla de José y viven en /media/, igual que el MP3
   del himno, sin servicios de por medio. Con Cloudinary la portada la
   saca el propio servicio del primer fotograma; con un archivo nuestro
   hay que dársela hecha en data-video-poster.

   Si la tarjeta no trae ninguna de las dos, se queda el "Video
   próximamente" y no pasa nada. */
function initVideos() {
  document.querySelectorAll('.video-card[data-video], .video-card[data-video-src]').forEach(card => {
    const cld   = card.getAttribute('data-video');
    const local = card.getAttribute('data-video-src');
    const ph    = card.querySelector('.video-ph');
    if ((!cld && !local) || !ph || card.dataset.ready) return;   // sin video aún → placeholder
    card.dataset.ready = '1';
    const src    = local || cldVideo(cld);
    const poster = card.getAttribute('data-video-poster') || (cld ? cldVideoPoster(cld) : '');
    if (poster) { ph.style.backgroundImage = `url("${poster}")`; ph.classList.add('has-poster'); }
    /* La duración, encima de la portada. Es lo primero que uno quiere
       saber antes de tocar play, sobre todo con datos del celular. */
    const dur = card.getAttribute('data-video-dur');
    if (dur) {
      const pill = document.createElement('span');
      pill.className = 'video-dur';
      pill.textContent = dur;
      ph.appendChild(pill);
    }
    ph.addEventListener('click', () => {
      const v = document.createElement('video');
      v.src = src;
      v.controls = true; v.autoplay = true; v.playsInline = true; v.preload = 'none';
      if (poster) v.setAttribute('poster', poster);
      ph.replaceWith(v);
      try { v.play(); } catch (e) {}
    }, { once: true });
  });
}

/* ============================================================
   ▶️ YOUTUBE DIFERIDO — el visitante decide cuando contactar a Google.
   Hasta que no toca play, la pagina solo pide la miniatura a i.ytimg.com;
   ni cookies ni el reproductor entero. Al tocar, se inserta el iframe de
   youtube-nocookie.com. Mismo criterio que initVideos() con Cloudinary:
   nada pesado en la carga inicial.
   El video NO se copia: sigue viviendo en el canal de quien lo publico y
   las reproducciones se le cuentan a el.
   ============================================================ */
function initYouTube() {
  document.querySelectorAll('.yt-lite[data-yt]').forEach(caja => {
    const id = caja.getAttribute('data-yt');
    if (!id || caja.dataset.ready) return;
    caja.dataset.ready = '1';

    /* maxresdefault no existe en videos viejos y YouTube responde con un
       gris de 120x90 en vez de un 404: por eso se mide el ancho. */
    const prueba = new Image();
    const pon = url => { caja.style.backgroundImage = 'url("' + url + '")'; };
    prueba.onload  = () => pon(prueba.naturalWidth > 200
      ? 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg'
      : 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg');
    prueba.onerror = () => pon('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg');
    prueba.src = 'https://i.ytimg.com/vi/' + id + '/maxresdefault.jpg';

    caja.addEventListener('click', () => {
      if (caja.classList.contains('cargado')) return;
      caja.classList.add('cargado');
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id +
              '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.title = caja.getAttribute('data-yt-title') || 'Video';
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.setAttribute('allowfullscreen', '');
      caja.innerHTML = '';
      caja.appendChild(f);
    });
  });
}

/* ============================================================
   📍 DATOS DE LUGARES — cargados desde data/places.json
   El array se llena en init() vía fetch.
   Schema: id, categoria, verified, coordsApprox, lat, lng,
           mapaX, mapaY, telefono, nombre{es,en}, desc{es,en},
           comoLlegar{es,en}, dist{es,en}, tiempo{es,en},
           dificultad{es,en}, recomendacion{es,en}, fotos[]
   ============================================================ */
let PLACES = [];
/* Guía maestra del municipio (data/guia.json): el contexto que NINGUNA ficha
   contiene —cómo llegar, páramo, gastronomía típica, patrona— y que la IA
   necesita para responder lo que no es un lugar. Viaja completa en cada consulta. */
let GUIA = { es:'', en:'' };

/* ── BLOQUE ELIMINADO: los datos viven ahora en data/places.json ──
   Si necesitas un respaldo local de emergencia, copia aquí el JSON.
const _PLACES_FALLBACK = [
  {
    id:"templo", cat:"cultura", verified:true, coordsApprox:false,
    lat:7.3167, lng:-72.4833, phone:"",
    name:{es:"Templo Nuestra Señora de las Angustias", en:"Our Lady of Sorrows Church"},
    desc:{es:"Templo parroquial colonial que custodia el lienzo original de la Virgen y una pila bautismal tallada en piedra. El corazón espiritual e histórico del pueblo.",
          en:"Colonial parish church that safeguards the original canvas of the Virgin and a stone-carved baptismal font. The town's spiritual and historic heart."},
    dist:{es:"En el casco urbano", en:"In town center"},
    time:{es:"Llegada inmediata", en:"Right there"},
    diff:{es:"Acceso fácil", en:"Easy access"},
    rec:{es:"Pregunta por los horarios de misa para entrar a verlo por dentro.", en:"Ask for mass times to see the interior."}
  },
  {
    id:"parque", cat:"cultura", verified:true, coordsApprox:false,
    lat:7.3165, lng:-72.4835, phone:"",
    name:{es:"Parque Principal", en:"Main Square"},
    desc:{es:"El punto de encuentro de Labateca, rodeado de la arquitectura tradicional, el busto del Libertador y el monumento La Columna. Ideal para empezar el recorrido.",
          en:"Labateca's gathering point, surrounded by traditional architecture, the Liberator's bust and La Columna monument. The perfect place to start."},
    dist:{es:"Centro del pueblo", en:"Town center"},
    time:{es:"Punto de partida", en:"Starting point"},
    diff:{es:"Acceso fácil", en:"Easy access"},
    rec:{es:"Por las tardes es el mejor momento para tomar fotos con buena luz.", en:"Late afternoon offers the best light for photos."}
  },
  {
    id:"casa-cultura", cat:"cultura", verified:true, coordsApprox:true,
    lat:7.3169, lng:-72.4830, phone:"",
    name:{es:"Casa de la Cultura", en:"House of Culture"},
    desc:{es:"Espacio dedicado a la memoria y las tradiciones del municipio. Un buen lugar para entender la historia chitarera y la identidad labatecana.",
          en:"A space dedicated to the town's memory and traditions. A great spot to grasp the Chitarera heritage and Labateca's identity."},
    dist:{es:"A pasos del parque", en:"Steps from the square"},
    time:{es:"2 min a pie", en:"2 min walk"},
    diff:{es:"Acceso fácil", en:"Easy access"},
    rec:{es:"Verifica días de apertura con la Alcaldía antes de ir.", en:"Check opening days with the town hall first."}
  },
  {
    id:"lirgua", cat:"naturaleza", verified:true, coordsApprox:true,
    lat:7.305, lng:-72.470, phone:"",
    name:{es:"Cascada La Lirgua", en:"La Lirgua Waterfall"},
    desc:{es:"La joya ecoturística de Labateca: una imponente cascada rodeada de naturaleza exuberante. Una de las caídas de agua más fotografiadas de la región.",
          en:"Labateca's ecotourism jewel: an imposing waterfall surrounded by lush nature. One of the most photographed falls in the region."},
    dist:{es:"~7 km del pueblo", en:"~7 km from town"},
    time:{es:"Carro + caminata", en:"Car + hike"},
    diff:{es:"Dificultad media", en:"Moderate"},
    rec:{es:"Ve con guía local, lleva calzado antideslizante y sal temprano.", en:"Go with a local guide, wear non-slip shoes and start early."}
  },
  {
    id:"laguna-negra", cat:"naturaleza", verified:false, coordsApprox:true,
    lat:7.290, lng:-72.450, phone:"",
    name:{es:"Laguna Negra", en:"Black Lagoon"},
    desc:{es:"Una laguna de montaña enclavada en el entorno del páramo, de aguas oscuras y quietas. Un paraje de altura para los amantes del senderismo.",
          en:"A mountain lagoon set in the páramo, with dark, still waters. A high-altitude spot for hiking lovers."},
    dist:{es:"Zona de páramo", en:"Páramo area"},
    time:{es:"Por confirmar", en:"To be confirmed"},
    diff:{es:"Dificultad alta", en:"Challenging"},
    rec:{es:"Requiere guía y buena condición física. Clima frío del páramo.", en:"Requires a guide and good fitness. Cold páramo weather."}
  },
  {
    id:"santurban", cat:"naturaleza", verified:true, coordsApprox:true,
    lat:7.270, lng:-72.440, phone:"",
    name:{es:"Páramo de Santurbán (sector Labateca)", en:"Santurbán Páramo (Labateca sector)"},
    desc:{es:"Más de 2.000 hectáreas del municipio pertenecen a este ecosistema único, fábrica de agua de Norte de Santander, con frailejones y biodiversidad de altura.",
          en:"Over 2,000 hectares of the municipality belong to this unique ecosystem, a water factory for Norte de Santander, with frailejones and high-altitude biodiversity."},
    dist:{es:"Zona alta del municipio", en:"Upper municipality"},
    time:{es:"Excursión de día", en:"Full-day trip"},
    diff:{es:"Dificultad alta", en:"Challenging"},
    rec:{es:"Solo con guía autorizado. Abrígate: temperaturas muy bajas.", en:"Authorized guide only. Dress warm: very low temperatures."}
  },
  {
    id:"cafe", cat:"gastronomia", verified:false, coordsApprox:true,
    lat:7.320, lng:-72.490, phone:"",
    name:{es:"Ruta del Café", en:"Coffee Route"},
    desc:{es:"Labateca y Toledo son tierra de café orgánico tipo exportación. Visita una finca cafetera para vivir el proceso del grano y probarlo recién tostado.",
          en:"Labateca and Toledo are land of organic export-grade coffee. Visit a coffee farm to experience the bean's journey and taste it freshly roasted."},
    dist:{es:"Veredas cercanas", en:"Nearby countryside"},
    time:{es:"Por coordinar", en:"To arrange"},
    diff:{es:"Acceso medio", en:"Moderate access"},
    rec:{es:"Espacio para una finca de la comunidad. Coordina la visita con anticipación.", en:"Spot for a community farm. Arrange the visit in advance."}
  },
  {
    id:"dulces", cat:"gastronomia", verified:true, coordsApprox:true,
    lat:7.3166, lng:-72.4837, phone:"",
    name:{es:"Dulces y sabores típicos", en:"Local sweets & flavors"},
    desc:{es:"No te vayas sin probar el arequipe de café, el quesillo de ahuyama, los bocadillos, el guarapo de frutas y las hayacas de maíz. Pura tradición nortesantandereana.",
          en:"Don't leave without trying coffee arequipe, squash quesillo, bocadillos, fruit guarapo and corn hayacas. Pure regional tradition."},
    dist:{es:"En el pueblo", en:"In town"},
    time:{es:"Cuando quieras", en:"Anytime"},
    diff:{es:"Acceso fácil", en:"Easy access"},
    rec:{es:"Pregunta en las tiendas del parque por los productos del día.", en:"Ask the shops around the square for the day's treats."}
  },
  {
    id:"hospedaje", cat:"hospedaje", verified:false, coordsApprox:true,
    lat:7.3163, lng:-72.4832, phone:"",
    name:{es:"Hospedaje local", en:"Local lodging"},
    desc:{es:"Espacio reservado para los hospedajes, posadas y fincas turísticas de Labateca. Si tienes uno, ¡este es tu lugar en la guía!",
          en:"A space reserved for Labateca's lodges, inns and tourist farms. If you run one, this is your spot in the guide!"},
    dist:{es:"Por definir", en:"To be defined"},
    time:{es:"—", en:"—"},
    diff:{es:"—", en:"—"},
    rec:{es:"Aporte de la comunidad: agrega aquí los datos de tu negocio.", en:"Community contribution: add your business details here."}
  }
];
── FIN BLOQUE ELIMINADO ── */

/* ============================================================
   🌐 TRADUCCIONES (ES / EN)
   ============================================================ */
const I18N = {
  es:{
    brand_sub:"Volcanes de Dios",
    about_cta:"Conocer la historia documentada desde 1623",
    nav_home:"Inicio", nav_about:"El pueblo", nav_places:"Lugares", nav_map:"Mapa", nav_gallery:"Galería", nav_contact:"Contacto",
    hero_eyebrow:"Norte de Santander · Colombia",
    hero_tag:"Donde la montaña guarda volcanes de Dios",
    hero_lead:"Cascadas que caen por la garganta entre dos montañas, café de altura y 2.000 hectáreas de Páramo de Santurbán. A tres horas y media de Cúcuta.",
    hero_btn1:"Explorar lugares", hero_btn2:"Ver mapa",
    at_aria:"Lo básico para tu viaje", at_bus:"Cómo llegar", at_dormir:"Dónde dormir", at_comer:"Dónde comer", at_agua:"Cascadas", at_fiestas:"Fiestas", hl_btn:"Ver todos los buses y su WhatsApp",
    gl_btn:"Comunícate con el guía local",
    gl_title:"¿Prefieres que alguien te acompañe?",
    gl_sub:"Te orienta por WhatsApp: cómo llegar, cómo están los caminos y qué alcanzas a ver hoy.",
    gl_dos:"Ver los dos guías del pueblo",
    gl_wa:"Escríbele", gl_call:"Llamar",
    gl_msg:"Hola, lo contacto desde la guía turística de Labateca. Quisiera orientación para visitar el pueblo.",
    w_loading:"Consultando clima…", w_place:"Clima en Labateca", w_feels:"Sensación",
    w_rain_now:"Está lloviendo ahora", w_rain_none:"Sin lluvia en las próximas 12 horas",
    w_rain_soon:"Lluvia probable desde", w_rain_hours:"Próximas 12 horas",
    w_rain_prob:"probabilidad de lluvia", w_today:"hoy", w_rain_light:"Lloviznando ahora",
    stat_alt:"m.s.n.m.", stat_dist:"km a Cúcuta", stat_temp:"Promedio",
    dist_btn:"Calcular distancia desde mi ubicación",
    dist_locating:"Ubicándote…",
    dist_pre:"Estás a", dist_post:"de Labateca (en línea recta)",
    dist_route:"Ver ruta y tiempo en Google Maps",
    dist_denied:"No pudimos acceder a tu ubicación. Activa los permisos de ubicación e inténtalo de nuevo.",
    dist_unsupported:"Tu navegador no permite geolocalización. Usa el botón “Cómo llegar”.",
    dist_retry:"Reintentar",
    about_eyebrow:"El pueblo", about_title:"Un pueblo con 400 años de historia escrita",
    about_p1:"<strong>Labateca</strong> —“volcanes de Dios” en lengua chitarera— es un municipio de montaña que vive del café, de la ganadería y de unas cascadas a las que todavía se llega a pie.",
    about_p2:"Más de 2.000 hectáreas de su territorio forman parte del <strong>Páramo de Santurbán</strong>, una de las grandes fábricas de agua de Norte de Santander. Su templo colonial guarda el lienzo original de la Virgen de las Angustias y una pila bautismal tallada en piedra.",
    fact1_t:"Naturaleza viva", fact1_d:"Cascadas, ríos y páramo a pocos minutos del casco urbano.",
    fact2_t:"Café de altura", fact2_d:"Junto con Toledo, tierra de café orgánico tipo exportación.",
    fact3_t:"Herencia colonial", fact3_d:"Templo de Nuestra Señora de las Angustias y parque principal.",
    quote:"“De verdes altares se visten tus cerros, figurando murallas de recio color.”", quote_src:"— Himno de Labateca",
    quote_cta:"Ver el himno completo →",
    quote_aria:"Ver el himno de Labateca completo: letra y video",
    about_video_play:"Reproducir el video de Labateca en YouTube",
    about_video_t:"Labateca en video",
    about_video_d:"Un recorrido corto por el pueblo, sus calles y su paisaje, grabado por la Alcaldía Municipal.",
    about_video_cap:"«Labateca es calidad de vida» · Alcaldía de Labateca",
    about_video_nota:"Video del canal de YouTube de la Alcaldía de Labateca. No se copia aquí: al tocar play se abre el reproductor de YouTube y la reproducción se le cuenta al municipio.",
    places_eyebrow:"Qué visitar", places_title:"Lugares para descubrir",
    places_sub:"Filtra por categoría o por horario, guarda tus favoritos ♥ y arma tu ruta. Toca \"Cómo llegar\" para abrir Google Maps.",
    rutas_eyebrow:"Planes listos", rutas_title:"Rutas sugeridas",
    rutas_sub:"Elige una ruta y sus paradas se te guardan solas. Después quitas las que no te interesen o añades otras.",
    rutas_btn:"Usar esta ruta", rutas_btn_active:"✓ Ruta cargada",
    rutas_lugares:"lugares", rutas_duracion:"Duración", rutas_dificultad:"Dificultad",
    head_home:"Labateca · Volcanes de Dios | Guía turística de Norte de Santander",
    head_lugares:"Lugares para descubrir · Labateca | Volcanes de Dios",
    qr_eyebrow:"Para compartir", qr_title:"Llévate la guía",
    qr_sub:"Apunta la cámara del celular al código y se abre esta misma guía. Sirve para pasársela a alguien sin tener que dictarle la dirección.",
    qr_bajar:"Descargar para imprimir",
    qr_bajar_svg:"Versión vectorial (SVG)",
    qr_nota:"El PNG sirve para compartir e imprimir en cualquier parte. El SVG es vectorial: se amplia al tamaño de una valla sin que se pixele.",
    rutas_parada:"parada", rutas_paradas:"paradas", rutas_ver:"Ver la ruta completa →",
    rutas_prep:"En preparación", rutas_btn_guia:"Preguntarle al guía",
    rutas_idea:"La idea", rutas_tema:"Lo que te llevas", rutas_cuando:"Cuándo ir",
    rutas_modo:"Cómo se hace", rutas_paradas_t:"Las paradas, en orden",
    rutas_lecturas:"Para leer antes de ir", rutas_dormir:"Dónde dormir en esta ruta",
    rutas_fuentes:"Fuentes en este sitio",
    rol_focal:"Parada principal", rol_principal:"Parada", rol_complementario:"Si te queda tiempo",
    ruta_pertenece:"Esta ficha es parte de una ruta", ruta_parada_n:"Parada",
    ruta_de:"de", ruta_anterior:"Anterior", ruta_siguiente:"Siguiente",
    ruta_lectura_de:"Lectura de la ruta", ruta_dormir_de:"Alojamiento de la ruta",
    nav_routes:"Rutas",
    map_eyebrow:"Ubícate", map_title:"Todo Labateca en un mapa", map_sub:"Cada lugar con su punto, su distancia y el botón para que Google Maps te lleve.",
    map_tab_real:"Mapa real", map_tab_ilustrado:"Mapa ilustrado",
    map_track:"Sendero a pie",
    map_tiles_off:"Sin conexión al fondo del mapa. Los puntos y senderos sí funcionan.",
    cta_share:"Compartir",
    skip_link:"Saltar al contenido", menu_aria:"Abrir menú de navegación", nav_close_aria:"Cerrar menú",
    drawer_open_aria:"Abrir Mi ruta", drawer_title_aria:"Mi ruta — lugares guardados",
    fav_add:"Añadir a favoritos:", fav_remove:"Quitar de favoritos:",
    foot_privacy:"Política de privacidad", foot_terms:"Términos de uso",
    hl_eyebrow:"Tu viaje", hl_title:"Cómo llegar a Labateca",
    hl_sub:"Los horarios los dan los propios transportadores y pueden cambiar: confírmalos por WhatsApp antes de viajar.",
    hl_cucuta_t:"Desde Cúcuta",
    hl_cucuta_d:"Son ~113 km, entre 3 y 4 horas por carretera de montaña. Salen de Cúcuta a las 5:00 a. m., 9:20 a. m., 11:30 a. m. y 2:00 p. m. De regreso salen de Labateca a las 5:50 a. m., 1:30 p. m. y 3:15 p. m., que es el último.",
    hl_pamplona_t:"Desde Pamplona",
    hl_pamplona_d:"Es el tramo más corto, entre paisajes de páramo. Salen de Pamplona a las 10:00 a. m., 11:30 a. m., 1:30 p. m. y 2:45 p. m., que es el último. De regreso salen de Labateca a las 5:00 a. m. y 4:15 p. m.",
    hl_buca_t:"Desde Bucaramanga",
    hl_buca_d:"Toma un bus Bucaramanga → Pamplona (~4 horas) y allí haz el cambio hacia Labateca. Sal temprano: el último bus de Pamplona a Labateca sale a las 2:45 p. m.",
    hl_tip:"💡 Si vienes en carro propio: la vía está pavimentada en su mayoría; tanquea en Pamplona o Cúcuta y descarga el mapa offline antes de salir, hay tramos sin señal.",
    ev_eyebrow:"Calendario", ev_title:"Fiestas y eventos",
    ev_sub:"Las fechas en las que Labateca se viste de fiesta. Planea tu visita para vivirlas.",
    gu_eyebrow:"Gente local", gu_title:"Guías y baquianos",
    gu_sub:"Personas de la comunidad que conocen cada sendero. Contrátalos directo por WhatsApp: tu visita deja ingreso local.",
    rv_open:"Opiniones de visitantes",
    rv_loading:"Cargando opiniones…",
    rv_empty:"Aún no hay opiniones de este lugar. ¡Sé la primera persona en contar su experiencia!",
    rv_error:"No pudimos conectarnos. Inténtalo de nuevo en un momento.",
    rv_count:"opiniones",
    rv_form_title:"Cuéntanos tu experiencia",
    rv_name_ph:"Tu nombre",
    rv_comment_ph:"¿Cómo fue tu visita? ¿Qué recomiendas?",
    rv_photo:"📷 Agregar una foto de tu visita (opcional)",
    rv_send:"Enviar opinión",
    rv_moderation:"Tu opinión se publica después de una revisión rápida. ¡Gracias por aportar!",
    rv_need_stars:"Elige una calificación de 1 a 5 estrellas.",
    rv_sending:"Enviando…",
    rv_thanks:"¡Gracias! Tu opinión quedó en revisión y pronto será publicada.",
    rv_photo_big:"La foto es muy pesada (máximo 8 MB).",
    rv_rate:"Se han enviado varias opiniones seguidas desde esta conexión. Espera un rato e inténtalo de nuevo.",
    map_il_leyenda:"Categorías", map_il_fuera:"Fuera de este dibujo:",
    map_il_aqui:"{n} lugares en este punto",
    map_il_error:"No pude cargar el mapa ilustrado. El mapa real sigue funcionando.",
    map_ilustrado_note:"Calles, parque, parroquia y río tal como están en OpenStreetMap · toca un punto para ver la ficha · \"Cómo llegar\" abre Google Maps con la ubicación real",
    map_fallback:"No pudimos cargar el mapa interactivo. Revisa tu conexión e inténtalo de nuevo, o usa el botón \"Cómo llegar\" de cada lugar.",
    gal_eyebrow:"Postales", gal_title:"Galería", gal_sub:"Siete lugares del pueblo. Toca cualquiera y se abre la galería completa de ese lugar.",
    contact_eyebrow:"Hablemos", contact_title:"¿Planeas tu visita?",
    contact_sub:"Escríbenos para recomendaciones, guías locales o información de hospedaje. Respondemos por el canal que prefieras.",
    pdf_btn:"Descargar guía PDF", pdf_sub:"Guía completa de lugares · sin conexión",
    pdf_generating:"Generando PDF…", pdf_done:"¡PDF listo! Revisa tus descargas.",
    ch_wa:"Respuesta rápida · toca para chatear", ch_mail_t:"Correo",
    ch_guia_t:"Guía local", ch_guia:"Orientación y recorridos · toca para chatear",
    ch_loc_t:"Cómo llegar", ch_loc_d:"Parque Principal de Labateca",
    f_name:"Nombre", f_name_ph:"Tu nombre", f_email:"Correo", f_topic:"Tema",
    f_topic1:"Recomendaciones de viaje", f_topic2:"Hospedaje", f_topic3:"Guía local", f_topic4:"Otro",
    f_msg:"Mensaje", f_msg_ph:"Cuéntanos qué te gustaría conocer…", f_send:"Enviar mensaje",
    foot_about:"Guía turística comunitaria de Labateca, Norte de Santander. Hecha por y para quienes aman este rincón de montaña.",
    foot_creator:"Creada por <strong>José Rafael Cáceres Garavito</strong> con la comunidad labatequense.",
    nav_viva:"Labateca viva", nav_bus:"Transporte", nav_bus_aria:"Transporte: buses y horarios",
    bs_open:"Buscar", bs_aria:"Buscar en el sitio",
    bs_ph:"Busca una cascada, un restaurante, la historia…",
    bs_title:"Buscar en Labateca",
    bs_close:"Cerrar la búsqueda",
    bs_hint:"Escribe para buscar entre los lugares, la historia y el libro.",
    bs_none:"No encontramos nada con eso.",
    bs_none_tip:"Prueba con menos palabras, o pregúntale al guía local por WhatsApp.",
    bs_g_lugares:"Lugares", bs_g_paginas:"Historia y páginas",
    bs_count:"resultados", bs_count_1:"resultado",
    bs_pendiente:"ficha pendiente",
    foot_explore:"Explora", foot_useful:"Útil", foot_directions:"Cómo llegar",
    foot_collaborate:"¿Tienes un negocio? Aparece aquí",
    foot_qr:"Carteles QR",
    foot_progress:"Avances del proyecto",
    foot_rights:"Labateca Turismo · Hecho con cariño en la montaña", foot_data:"Datos verificados localmente · algunos por confirmar",
    route_title:"Mi ruta", route_open:"Ver ruta en Google Maps", route_clear:"Vaciar ruta",
    cta_how:"Cómo llegar", cta_add:"Agregar", cta_added:"En ruta",
    cta_whatsapp:"WhatsApp", cta_whatsapp_t:"Contactar por WhatsApp",
    cta_drive:"Llegar al inicio", cta_trail:"Ver sendero",
    cta_llamar:"Llamar", cta_llamar_t:"Llamar a la línea de atención",
    cta_wikiloc:"Navegar (GPS)", cta_wikiloc_t:"Abre el sendero en Wikiloc: te guía con tu ubicación en vivo y funciona sin señal (descarga la ruta antes de salir).",
    usar_eyebrow:"Guía rápida", usar_title:"Cómo usar la app", usar_sub:"Dos videos de poco más de un minuto, grabados en el pueblo. ¿Buscas qué visitar? Toca el botón y explora todos los lugares.",
    usar_video_soon:"Video próximamente", usar_play_aria:"Reproducir el video",
    usar_v1:"Recorrido por la guía", usar_v2:"Cómo crear tu ruta",
    usar_cta:"Ver todos los lugares",
    back_home:"Volver al inicio",
    visits_label:"visitas", visits_aria:"Personas que han visitado el sitio",
    fil_all:"Todos", fil_naturaleza:"Naturaleza", fil_cultura:"Cultura", fil_gastronomia:"Gastronomía", fil_hospedaje:"Hospedaje", fil_comercio:"Comercio", fil_servicios:"Servicios", fil_fav:"♥ Favoritos",
    when_todos:"A cualquier hora", when_ahora:"Abierto ahora", when_dia:"De día", when_noche:"De noche", when_finde:"Solo fines de semana",
    when_aria:"Filtrar lugares por horario", when_empty:"Ningún lugar de esta categoría atiende en ese horario.",
    when_sin:"{n} lugares de esta categoría no tienen horario confirmado y no salen en este filtro.",
    when_sin1:"1 lugar de esta categoría no tiene horario confirmado y no sale en este filtro.",
    when_festivo:"Hoy es festivo en Colombia y algunos lugares cambian el horario. Antes de salir, confírmalo por WhatsApp.",
    verify_badge:"Por verificar", approx_note:"Ubicación aproximada — por confirmar en campo",
    route_empty:"Tu ruta está vacía. Toca “Agregar” en los lugares que quieras visitar.",
    fav_empty:"Aún no tienes favoritos. Toca el ♥ en un lugar para guardarlo.",
    msg_ok:"¡Gracias! Tu mensaje fue enviado. Te responderemos pronto.",
    msg_wa:"Te llevamos a WhatsApp para enviar tu mensaje…",
    msg_err:"Hubo un problema. Escríbenos por WhatsApp y con gusto te ayudamos.",
    ph_photo:"Tu foto aquí",
    lb_close:"Cerrar galería", lb_prev:"Foto anterior", lb_next:"Foto siguiente",
    lb_of:"de", lb_no_photo:"Foto próximamente", lb_open:"Ver fotos", lb_ficha:"Ver página del lugar", cta_guia:"Guía", cta_guia_t:"Escribirle al guía local por WhatsApp", guia_msg:"Hola, lo contacto desde la guía turística de Labateca. Quisiera orientación para visitar ",
    lb_aviso_tit:"Contenido sensible", lb_aviso_btn:"Ver la foto", lb_aviso_pie:"Toca fuera o pasa a la siguiente si prefieres no verla.",
    gal_click_hint:"Toca para ver la ficha del lugar",
    chat_title:"Guía Labateca IA", chat_subtitle:"Pregúntame lo que quieras",
    chat_welcome:"¡Hola! Soy tu guía virtual de Labateca. Puedo ayudarte con lugares para visitar, cómo llegar, qué comer y mucho más. ¿En qué te ayudo?",
    chat_placeholder:"Escribe tu pregunta…",
    chat_sug1:"¿Qué hacer en Labateca?", chat_sug2:"¿Cómo llegar desde Cúcuta?", chat_sug3:"¿Qué comer?",
    chat_error:"No pude conectarme ahora. <a href='{{wa}}' target='_blank' style='color:var(--clay);font-weight:700'>Escríbenos por WhatsApp</a> y te ayudamos.",
    ex_eyebrow:"Guía inteligente",
    ex_title:"¿Qué puedes encontrar en Labateca?",
    ex_lead:"Pregunta lo que quieras: qué visitar, cómo llegar, qué comer o cómo armar tu recorrido. Responde al instante, en español o en inglés, y solo con lo que dicen las fichas de esta guía.",
    ex_ph:"Ej.: ¿Qué cascadas puedo visitar en un día?",
    ex_go:"Preguntar",
    ex_c1:"¿Qué hacer en un fin de semana?",
    ex_c2:"¿Dónde comer comida típica?",
    ex_c3:"¿Cómo llego a la Cascada de Siscata?",
    ex_c4:"Arma un plan de 1 día",
    ex_all:"Ver todos los lugares",
    ex_map:"Ver el mapa"
  },
  en:{
    brand_sub:"God's Volcanoes",
    about_cta:"Read the documented history since 1623",
    nav_home:"Home", nav_about:"The town", nav_places:"Places", nav_map:"Map", nav_gallery:"Gallery", nav_contact:"Contact",
    hero_eyebrow:"Norte de Santander · Colombia",
    hero_tag:"Where the mountains keep God's volcanoes",
    hero_lead:"Waterfalls dropping through the gorge between two mountains, high-altitude coffee and 2,000 hectares of the Santurbán Páramo. Three and a half hours from Cúcuta.",
    hero_btn1:"Explore places", hero_btn2:"View map",
    at_aria:"Trip basics", at_bus:"Getting here", at_dormir:"Where to stay", at_comer:"Where to eat", at_agua:"Waterfalls", at_fiestas:"Festivals", hl_btn:"See every bus and its WhatsApp",
    gl_btn:"Message the local guide",
    gl_title:"Would you rather go with someone who knows the way?",
    gl_sub:"Answers on WhatsApp: how to get there, what shape the trails are in, and what fits into your day.",
    gl_dos:"See both of the town's guides",
    gl_wa:"Message", gl_call:"Call",
    gl_msg:"Hi! I found you on the Labateca tourism guide. I would like some help planning my visit.",
    w_loading:"Checking weather…", w_place:"Weather in Labateca", w_feels:"Feels like",
    w_rain_now:"It is raining right now", w_rain_none:"No rain in the next 12 hours",
    w_rain_soon:"Rain likely from", w_rain_hours:"Next 12 hours",
    w_rain_prob:"chance of rain", w_today:"today", w_rain_light:"Drizzling right now",
    stat_alt:"m.a.s.l.", stat_dist:"km to Cúcuta", stat_temp:"Average",
    dist_btn:"Calculate distance from my location",
    dist_locating:"Locating you…",
    dist_pre:"You're", dist_post:"from Labateca (straight line)",
    dist_route:"See route & time on Google Maps",
    dist_denied:"We couldn't access your location. Enable location permissions and try again.",
    dist_unsupported:"Your browser doesn't support geolocation. Use the “Directions” button.",
    dist_retry:"Try again",
    about_eyebrow:"The town", about_title:"A town with 400 years of written history",
    about_p1:"<strong>Labateca</strong> —“God's volcanoes” in the Chitarera tongue— is a mountain town that lives on coffee, cattle and waterfalls you still reach on foot.",
    about_p2:"Over 2,000 hectares of its territory belong to the <strong>Santurbán Páramo</strong>, one of the great water factories of Norte de Santander. Its colonial church guards the original canvas of the Virgin of Sorrows and a stone-carved baptismal font.",
    fact1_t:"Living nature", fact1_d:"Waterfalls, rivers and páramo just minutes from town.",
    fact2_t:"Highland coffee", fact2_d:"Alongside Toledo, a land of organic export-grade coffee.",
    fact3_t:"Colonial heritage", fact3_d:"Our Lady of Sorrows church and the main square.",
    quote:"“Your hills dress in green altars, shaping walls of mighty color.”", quote_src:"— Anthem of Labateca",
    quote_cta:"Read the full anthem →",
    quote_aria:"Read the full anthem of Labateca: lyrics and video",
    about_video_play:"Play the Labateca video on YouTube",
    about_video_t:"Labateca on video",
    about_video_d:"A short tour of the town, its streets and its landscape, filmed by the Municipal Government.",
    about_video_cap:"“Labateca is quality of life” · Municipality of Labateca",
    about_video_nota:"Video from the YouTube channel of the Municipality of Labateca. It is not copied here: pressing play opens the YouTube player and the view is counted for the municipality.",
    places_eyebrow:"What to see", places_title:"Places to discover",
    places_sub:"Filter by category or by opening hours, save your favorites ♥ and build your route. Tap \"Directions\" to open Google Maps.",
    rutas_eyebrow:"Ready-made plans", rutas_title:"Suggested routes",
    rutas_sub:"Pick a route and its stops are saved for you. Then drop the ones you don't want, or add others.",
    rutas_btn:"Use this route", rutas_btn_active:"✓ Route loaded",
    rutas_lugares:"places", rutas_duracion:"Duration", rutas_dificultad:"Difficulty",
    head_home:"Labateca · Volcanes de Dios | Travel guide to Norte de Santander, Colombia",
    head_lugares:"Places to discover · Labateca | Volcanes de Dios",
    qr_eyebrow:"Share it", qr_title:"Take the guide with you",
    qr_sub:"Point your phone camera at the code and this same guide opens. Handy for passing it on without dictating the address.",
    qr_bajar:"Download for printing",
    qr_bajar_svg:"Vector version (SVG)",
    qr_nota:"The PNG works anywhere for sharing and printing. The SVG is vector art: scale it to billboard size without it going blocky.",
    rutas_parada:"stop", rutas_paradas:"stops", rutas_ver:"See the full route →",
    rutas_prep:"In preparation", rutas_btn_guia:"Ask the guide",
    rutas_idea:"The idea", rutas_tema:"What you take away", rutas_cuando:"When to go",
    rutas_modo:"How it works", rutas_paradas_t:"The stops, in order",
    rutas_lecturas:"Read before you go", rutas_dormir:"Where to sleep on this route",
    rutas_fuentes:"Sources on this site",
    rol_focal:"Main stop", rol_principal:"Stop", rol_complementario:"If you have time",
    ruta_pertenece:"This place is part of a route", ruta_parada_n:"Stop",
    ruta_de:"of", ruta_anterior:"Previous", ruta_siguiente:"Next",
    ruta_lectura_de:"Reading for the route", ruta_dormir_de:"Lodging on the route",
    nav_routes:"Routes",
    map_eyebrow:"Find your way", map_title:"All of Labateca on one map", map_sub:"Every place with its pin, its distance and a button to let Google Maps take you there.",
    map_tab_real:"Real map", map_tab_ilustrado:"Illustrated map",
    map_track:"Walking trail",
    map_tiles_off:"Map background unavailable on this connection. Points and trails still work.",
    cta_share:"Share",
    skip_link:"Skip to content", menu_aria:"Open navigation menu", nav_close_aria:"Close menu",
    drawer_open_aria:"Open My route", drawer_title_aria:"My route — saved places",
    fav_add:"Add to favorites:", fav_remove:"Remove from favorites:",
    foot_privacy:"Privacy policy", foot_terms:"Terms of use",
    hl_eyebrow:"Your trip", hl_title:"How to get to Labateca",
    hl_sub:"Times come from the operators themselves and may change: confirm on WhatsApp before you travel.",
    hl_cucuta_t:"From Cúcuta",
    hl_cucuta_d:"It is ~113 km, 3 to 4 hours on a mountain road. Buses leave Cúcuta at 5:00 a.m., 9:20 a.m., 11:30 a.m. and 2:00 p.m. Going back, they leave Labateca at 5:50 a.m., 1:30 p.m. and 3:15 p.m., which is the last one.",
    hl_pamplona_t:"From Pamplona",
    hl_pamplona_d:"The shortest stretch, through páramo landscapes. Buses leave Pamplona at 10:00 a.m., 11:30 a.m., 1:30 p.m. and 2:45 p.m., which is the last one. Going back, they leave Labateca at 5:00 a.m. and 4:15 p.m.",
    hl_buca_t:"From Bucaramanga",
    hl_buca_d:"Take a Bucaramanga → Pamplona bus (~4 hours) and transfer there towards Labateca. Leave early: the last bus from Pamplona to Labateca departs at 2:45 p.m.",
    hl_tip:"💡 Driving? The road is mostly paved; fill up in Pamplona or Cúcuta and download the offline map before leaving — some stretches have no signal.",
    ev_eyebrow:"Calendar", ev_title:"Festivals & events",
    ev_sub:"The dates when Labateca dresses up to celebrate. Plan your visit around them.",
    gu_eyebrow:"Local people", gu_title:"Guides & trail experts",
    gu_sub:"Community members who know every trail. Hire them directly via WhatsApp — your visit supports local income.",
    rv_open:"Visitor reviews",
    rv_loading:"Loading reviews…",
    rv_empty:"No reviews for this place yet. Be the first to share your experience!",
    rv_error:"We couldn't connect. Please try again in a moment.",
    rv_count:"reviews",
    rv_form_title:"Tell us about your experience",
    rv_name_ph:"Your name",
    rv_comment_ph:"How was your visit? What do you recommend?",
    rv_photo:"📷 Add a photo from your visit (optional)",
    rv_send:"Submit review",
    rv_moderation:"Your review is published after a quick check. Thanks for contributing!",
    rv_need_stars:"Pick a rating from 1 to 5 stars.",
    rv_sending:"Sending…",
    rv_thanks:"Thank you! Your review is pending approval and will be published soon.",
    rv_photo_big:"The photo is too large (8 MB max).",
    rv_rate:"Several reviews were sent from this connection in a row. Please wait a while and try again.",
    map_il_leyenda:"Categories", map_il_fuera:"Beyond this drawing:",
    map_il_aqui:"{n} places at this spot",
    map_il_error:"The illustrated map could not load. The real map still works.",
    map_ilustrado_note:"Streets, square, parish church and river as mapped on OpenStreetMap · tap a dot to see the place card · \"Directions\" opens Google Maps with the real location",
    map_fallback:"We couldn't load the interactive map. Check your connection and try again, or use each place's \"Directions\" button.",
    gal_eyebrow:"Postcards", gal_title:"Gallery", gal_sub:"Seven places in town. Tap any one to open that place’s full photo gallery.",
    contact_eyebrow:"Let's talk", contact_title:"Planning your visit?",
    contact_sub:"Write to us for recommendations, local guides or lodging info. We'll reply through whichever channel you prefer.",
    pdf_btn:"Download PDF guide", pdf_sub:"Full place guide · offline ready",
    pdf_generating:"Generating PDF…", pdf_done:"PDF ready! Check your downloads.",
    ch_wa:"Quick reply · tap to chat", ch_mail_t:"Email",
    ch_guia_t:"Local guide", ch_guia:"Orientation and tours · tap to chat",
    ch_loc_t:"Directions", ch_loc_d:"Labateca Main Square",
    f_name:"Name", f_name_ph:"Your name", f_email:"Email", f_topic:"Topic",
    f_topic1:"Travel recommendations", f_topic2:"Lodging", f_topic3:"Local guide", f_topic4:"Other",
    f_msg:"Message", f_msg_ph:"Tell us what you'd like to discover…", f_send:"Send message",
    foot_about:"A community travel guide to Labateca, Norte de Santander. Made by and for those who love this mountain corner.",
    foot_creator:"Created by <strong>José Rafael Cáceres Garavito</strong> with the Labateca community.",
    nav_viva:"Living Labateca", nav_bus:"Transport", nav_bus_aria:"Transport: buses and timetables",
    bs_open:"Search", bs_aria:"Search the site",
    bs_ph:"Find a waterfall, a restaurant, the history…",
    bs_title:"Search Labateca",
    bs_close:"Close search",
    bs_hint:"Type to search across places, history and the book.",
    bs_none:"We found nothing for that.",
    bs_none_tip:"Try fewer words, or ask the local guide on WhatsApp.",
    bs_g_lugares:"Places", bs_g_paginas:"History and pages",
    bs_count:"results", bs_count_1:"result",
    bs_pendiente:"entry pending",
    foot_explore:"Explore", foot_useful:"Useful", foot_directions:"Directions",
    foot_collaborate:"Have a business? Get listed",
    foot_qr:"QR Posters",
    foot_progress:"Project progress",
    foot_rights:"Labateca Tourism · Made with love in the mountains", foot_data:"Locally verified data · some still to confirm",
    route_title:"My route", route_open:"Open route in Google Maps", route_clear:"Clear route",
    cta_how:"Directions", cta_add:"Add", cta_added:"In route",
    cta_whatsapp:"WhatsApp", cta_whatsapp_t:"Contact on WhatsApp",
    cta_drive:"Drive to start", cta_trail:"View trail",
    cta_llamar:"Call", cta_llamar_t:"Call the phone line",
    cta_wikiloc:"Navigate (GPS)", cta_wikiloc_t:"Open the trail in Wikiloc: it guides you with your live location and works with no signal (download the route before you leave).",
    usar_eyebrow:"Quick guide", usar_title:"How to use the app", usar_sub:"Two videos of just over a minute, recorded in the town. Looking for places to visit? Tap the button and explore them all.",
    usar_video_soon:"Video coming soon", usar_play_aria:"Play the video",
    usar_v1:"A tour of the guide", usar_v2:"How to build your route",
    usar_cta:"See all places",
    back_home:"Back to home",
    visits_label:"visits", visits_aria:"People who have visited the site",
    fil_all:"All", fil_naturaleza:"Nature", fil_cultura:"Culture", fil_gastronomia:"Food", fil_hospedaje:"Lodging", fil_comercio:"Shops", fil_servicios:"Services", fil_fav:"♥ Favorites",
    when_todos:"Any time", when_ahora:"Open now", when_dia:"Daytime", when_noche:"At night", when_finde:"Weekends only",
    when_aria:"Filter places by opening hours", when_empty:"No place in this category is open at those times.",
    when_sin:"{n} places in this category have no confirmed hours and don't show up in this filter.",
    when_sin1:"1 place in this category has no confirmed hours and doesn't show up in this filter.",
    when_festivo:"Today is a public holiday in Colombia and some places change their hours. Check on WhatsApp before you go.",
    verify_badge:"To verify", approx_note:"Approximate location — confirm on site",
    route_empty:"Your route is empty. Tap “Add” on the places you'd like to visit.",
    fav_empty:"No favorites yet. Tap the ♥ on a place to save it.",
    msg_ok:"Thank you! Your message was sent. We'll get back to you soon.",
    msg_wa:"Taking you to WhatsApp to send your message…",
    msg_err:"Something went wrong. Reach us on WhatsApp and we'll gladly help.",
    ph_photo:"Your photo here",
    lb_close:"Close gallery", lb_prev:"Previous photo", lb_next:"Next photo",
    lb_of:"of", lb_no_photo:"Photo coming soon", lb_open:"View photos", lb_ficha:"See this place's page", cta_guia:"Guide", cta_guia_t:"Message the local guide on WhatsApp", guia_msg:"Hi, I found you on the Labateca tourism guide. I would like some help visiting ",
    lb_aviso_tit:"Sensitive content", lb_aviso_btn:"Show the photo", lb_aviso_pie:"Tap outside or move on if you would rather not see it.",
    gal_click_hint:"Tap to see the place card",
    chat_title:"Labateca AI Guide", chat_subtitle:"Ask me anything",
    chat_welcome:"Hi! I'm your Labateca virtual guide. I can help you with places to visit, how to get there, what to eat and much more. How can I help?",
    chat_placeholder:"Type your question…",
    chat_sug1:"What to do in Labateca?", chat_sug2:"How to get from Cúcuta?", chat_sug3:"What to eat?",
    chat_error:"Could not connect right now. <a href='{{wa}}' target='_blank' style='color:var(--clay);font-weight:700'>Write us on WhatsApp</a> and we'll help you.",
    ex_eyebrow:"Smart guide",
    ex_title:"What can you find in Labateca?",
    ex_lead:"Ask anything: what to see, how to get there, what to eat or how to plan your day. It answers instantly, in Spanish or English, using only what this guide's entries say.",
    ex_ph:"e.g. Which waterfalls can I visit in one day?",
    ex_go:"Ask",
    ex_c1:"What to do on a weekend?",
    ex_c2:"Where to eat local food?",
    ex_c3:"How do I get to Siscata Waterfall?",
    ex_c4:"Plan a 1-day trip",
    ex_all:"See all places",
    ex_map:"View map"
  }
};

/* fotos sugeridas para la galería (subjects) */
const GALLERY = [
  {key:"big",  cls:"gal-ph",     cap:{es:"Cascada La Lirgua", en:"La Lirgua Waterfall"}},
  {key:"",     cls:"gal-ph alt", cap:{es:"Templo colonial", en:"Colonial church"}},
  {key:"",     cls:"gal-ph gold",cap:{es:"Café de Labateca", en:"Labateca coffee"}},
  {key:"tall", cls:"gal-ph",     cap:{es:"Páramo de Santurbán", en:"Santurbán Páramo"}},
  {key:"",     cls:"gal-ph alt", cap:{es:"Parque principal", en:"Main square"}},
  {key:"wide", cls:"gal-ph gold",cap:{es:"Paisaje de montaña", en:"Mountain landscape"}},
  {key:"",     cls:"gal-ph",     cap:{es:"Ríos y quebradas", en:"Rivers & streams"}}
];

/* ============================================================
   ESTADO + ALMACENAMIENTO (con respaldo en memoria)
   ============================================================ */
let lang = "es";
let activeFilter = "all";
let activeWhen = "todos";   // segunda fila de filtros: por horario (v217)
const memStore = {};
const store = {
  get(k){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):memStore[k]??null; }catch(e){ return memStore[k]??null; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){ memStore[k]=v; } }
};
let favorites = store.get("lab_favs") || [];
let route = store.get("lab_route") || [];

const t = (k)=> (I18N[lang][k] ?? k);
const placeName = (p)=> (p.nombre || p.name || {})[lang] || '';

/* ============================================================
   ÍCONOS SVG reutilizables
   ============================================================ */
const IC = {
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a8 8 0 0 0-8 8c0 5.4 8 12 8 12s8-6.6 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  hill:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M3 20l6-9 4 5 3-4 5 8"/></svg>',
  cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>',
  heart:'<svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  navi:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  warn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  wa:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.1-1.3A10 10 0 1 0 12 2zm0 2a8 8 0 1 1-4.1 14.9l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 0 1 12 4zm-2.7 4c-.2 0-.5 0-.7.4-.2.4-.9.9-.9 2.1s.9 2.5 1 2.6c.1.2 1.7 2.7 4.3 3.7 2.1.8 2.5.7 3 .6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3l-1.6-.8c-.2-.1-.4-.1-.6.1l-.6.8c-.1.2-.3.2-.5.1-.7-.3-1.4-.6-2.1-1.5-.5-.6-.8-1.2-.9-1.4-.1-.2 0-.4.1-.5l.4-.5c.1-.1.1-.3.2-.4 0-.1 0-.3 0-.4l-.7-1.7c-.2-.5-.4-.4-.6-.4z"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.7a2 2 0 0 1-.5 2.1L8.1 9.6a16 16 0 0 0 6 6l1.1-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.5 2.7.6a2 2 0 0 1 1.7 2z"/></svg>'
};
const CATS = ["all","naturaleza","cultura","gastronomia","hospedaje","comercio","servicios","fav"];

/* El cálculo de horarios se mudó a horario.js (v219): lo comparten esta
   página y las 232 fichas generadas, que no cargan app.js. Esta página lo
   carga ANTES que app.js; aun así, aquí se usa con guarda —si no llegó, la
   fila de filtros no se pinta y el resto del directorio sigue funcionando—. */

/* ── La segunda fila de filtros: por horario (v217) ─────────────────
   Se suma a la de categorías: «Gastronomía» + «De noche». */
const WHEN = ["todos","ahora","dia","noche","finde"];
let _hrUltimaClave = '';
let _hrReloj = null;

function _pasaCategoria(p){
  if(activeFilter==="fav") return favorites.includes(p.id);
  return activeFilter==="all" || (p.categoria||p.cat)===activeFilter;
}
function _pasaCuando(p, w){
  if(typeof hrEstado !== 'function') return w === 'todos';   // no llegó horario.js
  if(w==='ahora'){ const e = hrEstado(p.horas); return !!e && (!!e.abierto || e.k==='aviso'); }
  if(w==='dia')   return hrDeDia(p.horas);
  if(w==='noche') return hrDeNoche(p.horas);
  if(w==='finde') return hrSoloFinde(p.horas);
  return true;
}
/* Con un filtro de horario va primero lo que está abierto. «De noche»,
   además, ordena por la hora de cierre más tarde: los bares arriba y las
   tiendas que cierran a las siete abajo. */
function _listaLugares(){
  const list = PLACES.filter(p=>_pasaCategoria(p) && _pasaCuando(p, activeWhen));
  if(activeWhen==='todos') return list;
  const peso = p=>{ const e = hrEstado(p.horas); return !e ? 3 : e.abierto ? 0 : (e.k==='aviso'||e.k==='sinhora') ? 1 : 2; };
  const pos = new Map(list.map((p,i)=>[p.id,i]));
  return list.sort((a,b)=>
    (activeWhen==='noche' ? hrCierreNoche(b.horas) - hrCierreNoche(a.horas) : 0)
    || (peso(a) - peso(b)) || (pos.get(a.id) - pos.get(b.id)));
}
/* Arriba, si hoy es festivo; abajo, cuántos lugares de la categoría se
   quedaron por fuera por no tener horario confirmado. */
function _hrNotas(){
  if(activeWhen==='todos' || typeof hrParse !== 'function') return { antes:'', despues:'' };
  const antes = hrEsFestivo(hrAhora()) ? `<p class="hr-nota fest">${t('when_festivo')}</p>` : '';
  const sin = PLACES.filter(p=>_pasaCategoria(p) && !hrParse(p.horas)).length;
  const despues = sin ? `<p class="hr-nota">${t(sin===1?'when_sin1':'when_sin').replace('{n}', sin)}</p>` : '';
  return { antes, despues };
}
function pintarFiltroHorario(){
  const wrap = document.getElementById("filtersWhen");
  if (!wrap || typeof hrEstado !== 'function') return;
  const ic = { todos:'', ahora:IC.clock, dia:IC.sun, noche:IC.moon, finde:IC.cal };
  wrap.innerHTML = WHEN.map(w=>{
    const n = PLACES.filter(p=>_pasaCategoria(p) && _pasaCuando(p, w)).length;
    return `<button class="chip ${activeWhen===w?'active':''}" aria-pressed="${activeWhen===w}" onclick="setWhen('${w}')">${ic[w]}${t('when_'+w)} <span class="ct">${n}</span></button>`;
  }).join("");
}
function setWhen(w){ activeWhen = WHEN.includes(w) ? w : 'todos'; renderFilters(); renderPlaces(); }

/* Cada minuto se refrescan los números de la fila y las etiquetas de las
   tarjetas. La grilla solo se vuelve a pintar si cambió QUIÉN sale (con
   «Abierto ahora», a las 6 p. m. entran Sofi Burger y Ateca): repintarla
   cada minuto recargaría las fotos. Al volver a la pestaña se refresca de
   una vez, porque el celular pudo quedar horas en el bolsillo. */
function _hrArrancar(){
  if(_hrReloj || !document.getElementById('placesGrid')) return;
  _hrReloj = setInterval(_hrTick, 60000);
  document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) _hrTick(); });
}
function _hrTick(){
  if(document.hidden || !PLACES.length || typeof hrEstado !== 'function') return;
  if(activeWhen!=='todos' && _listaLugares().map(p=>p.id).join() !== _hrUltimaClave){ renderFilters(); renderPlaces(); return; }
  const cts = document.querySelectorAll('#filtersWhen .ct');
  WHEN.forEach((w,i)=>{ if(cts[i]) cts[i].textContent = PLACES.filter(p=>_pasaCategoria(p) && _pasaCuando(p, w)).length; });
  document.querySelectorAll('.pc-hora[data-hora]').forEach(el=>{
    const p = PLACES.find(x=>x.id===el.dataset.hora);
    const e = p && hrEstado(p.horas);
    if(!e) return;
    const eti = hrEtiqueta(e, lang);
    el.className = 'pc-hora ' + eti.c;
    el.textContent = eti.txt;
  });
}

/* ============================================================
   RENDER FILTROS
   ============================================================ */
function renderFilters(){
  const wrap = document.getElementById("filters");
  if (!wrap) return;   // esta página no tiene la sección de lugares
  wrap.innerHTML = CATS.map(c=>{
    let count;
    if(c==="all") count = PLACES.length;
    else if(c==="fav") count = favorites.length;
    else count = PLACES.filter(p=>(p.categoria||p.cat)===c).length;
    return `<button class="chip ${activeFilter===c?'active':''}" onclick="setFilter('${c}')">
      ${t('fil_'+c)} <span class="ct">${count}</span></button>`;
  }).join("");
  pintarFiltroHorario();
}
function setFilter(c){ activeFilter=c; renderFilters(); renderPlaces(); }

/* ============================================================
   RENDER LUGARES
   ============================================================ */
function renderPlaces(){
  const grid = document.getElementById("placesGrid");
  if (!grid) return;   // esta página no tiene la sección de lugares
  const list  = _listaLugares();
  const notas = _hrNotas();
  _hrUltimaClave = list.map(p=>p.id).join();

  if(!list.length){
    const vacio = activeWhen!=='todos' ? t('when_empty') : (activeFilter==='fav'?t('fav_empty'):'—');
    grid.innerHTML = notas.antes + `<div class="empty-state">${vacio}</div>` + notas.despues;
    return;
  }

  grid.innerHTML = notas.antes + list.map(p=>{
    const isFav   = favorites.includes(p.id);
    const inRoute = route.includes(p.id);
    const cat     = p.categoria || p.cat;
    // Si el lugar tiene sendero a pie, "Cómo llegar" apunta al INICIO (donde se deja
    // el carro) en vez de al destino inalcanzable por carretera.
    // Hay lugares sin coordenada todavía: sin esto el enlace saldría como
    // "query=undefined,undefined" y llevaría al usuario a ninguna parte.
    const tieneCoord = p.trailhead
      ? (p.trailhead.lat != null && p.trailhead.lng != null)
      : (p.lat != null && p.lng != null);
    const navDest = p.trailhead ? `${p.trailhead.lat},${p.trailhead.lng}` : `${p.lat},${p.lng}`;
    const gmaps   = `https://www.google.com/maps/search/?api=1&query=${navDest}`;

    // Foto: schema nuevo usa fotos[] (IDs Cloudinary), schema legacy usa img
    const firstPhoto = (p.fotos && p.fotos.length) ? p.fotos[0] : (p.img || '');
    const photoUrl   = firstPhoto
      ? (firstPhoto.startsWith('http') ? firstPhoto : cldUrl(firstPhoto))
      : '';
    // Imagen responsive: si es Cloudinary, srcset en 3 anchos (WebP via f_auto);
    // width/height fijan la relación (evita CLS); lazy + async no bloquean.
    const isCld = firstPhoto && !firstPhoto.startsWith('http');
    const srcset = isCld
      ? `srcset="${cldUrl(firstPhoto,'w_400,h_250,c_fill,f_auto,q_auto')} 400w, ${cldUrl(firstPhoto,'w_640,h_400,c_fill,f_auto,q_auto')} 640w, ${cldUrl(firstPhoto,'w_900,h_563,c_fill,f_auto,q_auto')} 900w" sizes="(max-width:600px) 92vw, (max-width:1000px) 46vw, 380px"`
      : '';
    const media = photoUrl
      ? `<img src="${photoUrl}" ${srcset} alt="${escHtml(placeName(p))}" loading="lazy" decoding="async" width="640" height="400">`
      : `<div class="pc-ph">${IC.cam}<small>${escHtml(placeName(p))}</small></div>`;

    const badge = p.verified
      ? `<span class="pc-badge">${t('fil_'+cat)}</span>`
      : `<span class="pc-badge pc-verify">${IC.warn} ${t('verify_badge')}</span>`;
    const note = p.coordsApprox
      ? `<div class="pc-note">${IC.warn}<span>${t('approx_note')}</span></div>` : "";

    // Campos: soporte schema nuevo (nombre/tiempo/dificultad) y legacy (name/time/diff).
    // Se escapan al pintar: aunque hoy solo el CMS escribe places.json, un nombre
    // con comillas o etiquetas no debe poder romper el HTML de la tarjeta.
    const nomEsc   = escHtml(placeName(p));
    const idJs     = escJs(p.id);
    const desc     = escHtml((p.desc||{})[lang] || '');
    const dist     = escHtml((p.dist||{})[lang] || '');
    const tiempo   = escHtml((p.tiempo||p.time||{})[lang] || '');
    const dific    = escHtml((p.dificultad||p.diff||{})[lang] || '');
    // Estado de ahora mismo (v217). Sin `horas` no se pinta nada: mejor
    // callar que decir «abierto» sin saberlo.
    const hrEst    = typeof hrEstado === 'function' ? hrEstado(p.horas) : null;
    const hrEti    = hrEst ? hrEtiqueta(hrEst, lang) : null;
    const pill     = hrEti ? `<div class="pc-hora ${hrEti.c}" data-hora="${escHtml(p.id)}">${escHtml(hrEti.txt)}</div>` : '';

    return `
    <article class="place-card">
      <div class="pc-media" role="button" tabindex="0"
           onclick="if(!event.target.closest('.pc-fav'))openLightbox('${idJs}')"
           onkeydown="if((event.key==='Enter'||event.key===' ')&&!event.target.closest('.pc-fav')){event.preventDefault();openLightbox('${idJs}')}"
           aria-label="${t('lb_open')}: ${nomEsc}">
        ${media}
        ${badge}
        <button class="pc-fav ${isFav?'on':''}" onclick="toggleFav('${idJs}')" aria-pressed="${isFav?'true':'false'}" aria-label="${(isFav?t('fav_remove'):t('fav_add'))} ${nomEsc}" title="${t('fav_add')}">${IC.heart}</button>
      </div>
      <div class="pc-body">
        <div class="pc-cat">${t('fil_'+cat)}</div>
        ${pill}
        <h3 class="pc-title"><a href="${escHtml(rutaFicha(p.id))}">${nomEsc}</a></h3>
        <p class="pc-desc">${desc}</p>
        <div class="pc-stats">
          <span class="pc-stat">${IC.pin}${dist}</span>
          <span class="pc-stat">${IC.clock}${tiempo}</span>
          <span class="pc-stat">${IC.hill}${dific}</span>
        </div>
        <div class="pc-actions">
          ${tieneCoord?`<a class="pc-btn map" href="${gmaps}" target="_blank" rel="noopener noreferrer" onclick="trackEvent('${idJs}','ruta')">${IC.navi}${p.track?t('cta_drive'):t('cta_how')}</a>`:''}
          ${p.telefono?`<a class="pc-btn wa" href="https://wa.me/${p.telefono}?text=${encodeURIComponent((lang==='es'?'Hola, te contacto desde la guía turística de Labateca sobre ':'Hi! I found you on the Labateca tourism guide — about ')+placeName(p)+'.')}" target="_blank" rel="noopener noreferrer" title="${t('cta_whatsapp_t')}" onclick="trackEvent('${p.id}','whatsapp')">${IC.wa}${t('cta_whatsapp')}</a>`:''}
          ${(cat==='naturaleza'||cat==='cultura'||!tieneCoord)&&guiaTel()?`<a class="pc-btn wa" href="https://wa.me/${guiaTel()}?text=${encodeURIComponent(t('guia_msg')+placeName(p)+'.').replace(/'/g,'%27')}" target="_blank" rel="noopener noreferrer" title="${t('cta_guia_t')}" aria-label="${t('cta_guia_t')}" onclick="trackEvent('guia-local','whatsapp')">${IC.wa}${t('cta_guia')}</a>`:''}
          ${p.telFijo?`<a class="pc-btn call" href="tel:+${String(p.telFijo).replace(/[^0-9]/g,'')}" title="${t('cta_llamar_t')}" onclick="trackEvent('${idJs}','llamar')">${IC.phone}${t('cta_llamar')}</a>`:''}
          ${p.wikiloc
            ? `<a class="pc-btn trail" href="${escHtml(p.wikiloc)}" target="_blank" rel="noopener noreferrer" title="${t('cta_wikiloc_t')}">${IC.hill}${t('cta_wikiloc')}</a>`
            : (p.track?`<button class="pc-btn trail" onclick="showTrail('${idJs}')">${IC.hill}${t('cta_trail')}</button>`:'')}
          <button class="pc-btn route ${inRoute?'added':''}" onclick="toggleRoute('${idJs}')">
            ${inRoute?IC.check:IC.plus}${inRoute?t('cta_added'):t('cta_add')}
          </button>
          <button class="pc-share" onclick="sharePlace('${idJs}')" aria-label="${t('cta_share')}" title="${t('cta_share')}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"/><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"/></svg>
          </button>
        </div>
        ${CONFIG.reviewsWorkerUrl?`<button class="pc-reviews" onclick="openReviews('${idJs}')">★ ${t('rv_open')}</button>`:''}
        ${note}
      </div>
    </article>`;
  }).join("") + notas.despues;
}

/* ============================================================
   FAVORITOS + RUTA
   ============================================================ */
function toggleFav(id){
  const i = favorites.indexOf(id);
  if(i>-1) favorites.splice(i,1); else favorites.push(id);
  store.set("lab_favs",favorites);
  renderFilters(); renderPlaces();
}
function toggleRoute(id){
  const i = route.indexOf(id);
  if(i>-1) route.splice(i,1); else route.push(id);
  store.set("lab_route",route);
  renderPlaces(); renderDrawer(); updateBadges();
}
function clearRoute(){ route=[]; store.set("lab_route",route); renderPlaces(); renderDrawer(); updateBadges(); }

function updateBadges(){
  const b=document.getElementById("routeBadge");
  b.textContent=route.length; b.classList.toggle("show",route.length>0);
  document.getElementById("drawerCount").textContent=route.length;
}

function renderDrawer(){
  const body=document.getElementById("drawerBody");
  const btn=document.getElementById("routeMapsBtn");
  if(!route.length){
    body.innerHTML=`<div class="drawer-empty">${IC.navi}<p>${t('route_empty')}</p></div>`;
    btn.style.opacity=".5"; btn.style.pointerEvents="none"; btn.removeAttribute("href");
    return;
  }
  body.innerHTML=route.map((id,idx)=>{
    const p=PLACES.find(x=>x.id===id); if(!p) return "";
    const firstPhoto=(p.fotos&&p.fotos.length)?p.fotos[0]:(p.img||'');
    const photoUrl=firstPhoto?(firstPhoto.startsWith('http')?firstPhoto:cldUrl(firstPhoto)):'';
    const thumb=photoUrl
      ?`<img class="route-thumb" src="${photoUrl}" alt="${escHtml(placeName(p))}" loading="lazy">`
      :`<div class="route-ph">${IC.cam}</div>`;
    const dist=escHtml((p.dist||{})[lang]||'');
    const dific=escHtml((p.dificultad||p.diff||{})[lang]||'');
    const meta=[dist,dific].filter(Boolean).join(' · ');
    return `<div class="route-item">
      <span class="route-num">${idx+1}</span>
      ${thumb}
      <span style="flex:1;min-width:0"><b>${escHtml(placeName(p))}</b><span>${meta}</span></span>
      <button class="rm" onclick="toggleRoute('${escJs(p.id)}')" aria-label="${lang==='es'?'Quitar':'Remove'}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>`;
  }).join("");
  /* Ruta de Google Maps: del pueblo a través de cada parada.
     Ignora ids huérfanos Y lugares sin coordenadas. Lo segundo no estaba
     y era un fallo vivo: las fichas pendientes entran sin lat/lng, así que
     la URL salía ".../dir/7.29,-72.49/undefined,undefined". Si no queda
     ninguna parada con coordenadas, el botón se apaga en vez de mandar a
     una URL rota. */
  const puntos=[`${CONFIG.townCoords.lat},${CONFIG.townCoords.lng}`]
    .concat(route.map(id=>PLACES.find(x=>x.id===id))
                 .filter(p=>p&&p.lat!=null&&p.lng!=null)
                 .map(p=>p.trailhead?`${p.trailhead.lat},${p.trailhead.lng}`:`${p.lat},${p.lng}`));
  /* Quitar puntos repetidos seguidos: el Parque Principal tiene las mismas
     coordenadas que el punto de partida, así que la Ruta del pueblo de
     indios mandaba a Google el mismo punto dos veces y le pintaba un primer
     tramo de cero metros. */
  const stops=puntos.filter((p,i)=>i===0||p!==puntos[i-1]).slice(1);
  if(!stops.length){
    btn.style.opacity=".5"; btn.style.pointerEvents="none"; btn.removeAttribute("href");
    return;
  }
  const dir=`https://www.google.com/maps/dir/${CONFIG.townCoords.lat},${CONFIG.townCoords.lng}/${stops.join("/")}`;
  btn.style.opacity="1"; btn.style.pointerEvents="auto"; btn.setAttribute("href",dir);
}

let _drawerFocusPrev=null;
function _drawerKeydown(e){
  if(e.key==="Escape"){ closeDrawer(); return; }
  if(e.key!=="Tab") return;
  const d=document.getElementById("drawer");
  const f=d.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])');
  if(!f.length) return;
  const first=f[0], last=f[f.length-1];
  if(e.shiftKey && document.activeElement===first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement===last){ e.preventDefault(); first.focus(); }
}
function openDrawer(){
  _drawerFocusPrev=document.activeElement;
  document.getElementById("drawer").classList.add("open");
  document.getElementById("drawerOverlay").classList.add("open");
  document.addEventListener("keydown",_drawerKeydown);
  const close=document.querySelector("#drawer .drawer-close");
  if(close) setTimeout(()=>close.focus(),60);
}
function closeDrawer(){
  document.getElementById("drawer").classList.remove("open");
  document.getElementById("drawerOverlay").classList.remove("open");
  document.removeEventListener("keydown",_drawerKeydown);
  if(_drawerFocusPrev && _drawerFocusPrev.focus){ _drawerFocusPrev.focus(); _drawerFocusPrev=null; }
}

/* ============================================================
   COMPARTIR LUGAR (Web Share API, respaldo WhatsApp)
   ============================================================ */
function sharePlace(id){
  const p=PLACES.find(x=>x.id===id); if(!p) return;
  /* Se comparte la ficha propia, en el idioma activo (/lugar/<id> o /en/place/<id>), no el modal (?lugar=<id>).
     Dos razones: WhatsApp y Facebook leen las etiquetas Open Graph de esa
     pagina, asi que la vista previa sale con LA foto y el texto de ESE
     lugar en vez de la portada generica del sitio; y el enlace que la
     gente reenvia apunta a una URL que los buscadores si indexan.
     Los carteles QR ya impresos usan ?lugar= y siguen funcionando. */
  const url=location.origin+rutaFicha(id);
  const text=`${placeName(p)} — Labateca · Volcanes de Dios`;
  if(navigator.share){
    navigator.share({title:text,text,url}).catch(()=>{});
  }else{
    window.open(`https://wa.me/?text=${encodeURIComponent(text+' '+url)}`,'_blank','noopener');
  }
}

/* Página propia de un lugar, en el idioma activo. */
function rutaFicha(id){
  return (lang==='en'?'/en/place/':'/lugar/')+encodeURIComponent(id);
}

/* Escapa HTML para insertar texto de datos (CMS/comunidad) sin riesgo de XSS */
function escHtml(s){
  return String(s==null?'':s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
}

/* Escapa para incrustar dentro de una cadena JS que va en un atributo HTML,
   como onclick="borrar('AQUI')": primero se neutraliza la comilla para JS y
   luego se escapa el HTML. Sin esto, un id con comilla rompe el manejador. */
function escJs(s){
  return escHtml(String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'"));
}

/* ============================================================
   FIESTAS Y EVENTOS (data/eventos.json — sección oculta si vacío)
   ============================================================ */
async function loadEventos(){
  try{
    const r=await fetch('/data/eventos.json');
    const j=await r.json();
    const evs=Array.isArray(j.eventos)?j.eventos:[];
    if(!evs.length) return;
    const grid=document.getElementById('eventosGrid');
    grid.innerHTML=evs.map(ev=>`
      <div class="evento-card reveal in">
        <div class="evento-mes">${escHtml((ev.fecha||{})[lang])}</div>
        <h3>${escHtml((ev.nombre||{})[lang])}</h3>
        <p>${escHtml((ev.desc||{})[lang])}</p>
        ${ev.nota?`<p class="ev-nota">${escHtml(ev.nota[lang])}</p>`:''}
        ${ev.viaje?`<p class="ev-viaje"><a href="${lang==='es'?'/categoria/donde-dormir':'/en/category/where-to-stay'}">${escHtml(t('at_dormir'))}</a> · <a href="${lang==='es'?'/transporte':'/en/transport'}">${escHtml(t('at_bus'))}</a></p>`:''}
      </div>`).join('');
    document.getElementById('eventos').style.display='';
    /* v226 · aviso bajo los atajos: sale y se quita solo, según las fechas del JSON. */
    const av=document.getElementById('avisoFiesta');
    if(av){
      const hoy=new Date().toLocaleDateString('en-CA',{timeZone:'America/Bogota'});
      const ev=evs.find(e=>e.aviso&&hoy>=e.aviso.desde&&hoy<=e.aviso.hasta);
      av.hidden=!ev; av.textContent=ev?'🎉 '+ev.aviso[lang]:'';
    }
  }catch(e){ console.warn('[Labateca] eventos.json:',e.message); }
}

/* ============================================================
   GUÍAS LOCALES (data/guias.json — sección oculta si vacío)
   ============================================================ */
async function loadGuias(){
  try{
    const r=await fetch('/data/guias.json');
    const j=await r.json();
    const gs=Array.isArray(j.guias)?j.guias:[];
    if(!gs.length) return;
    const grid=document.getElementById('guiasGrid');
    grid.innerHTML=gs.map(g=>{
      const foto=g.foto?`<img class="guia-foto" src="${escHtml(cldUrl(g.foto,'w_200,h_200,c_fill,g_face,f_auto,q_auto'))}" alt="${escHtml(g.nombre)}" loading="lazy">`:`<div class="guia-foto-ph">🧭</div>`;
      const tel=String(g.whatsapp||'').replace(/[^0-9]/g,'');
      const wa=tel?`<a class="guia-wa" href="https://wa.me/${tel}?text=${encodeURIComponent(lang==='es'?'Hola, te contacto desde la guía de Labateca. Quisiera información sobre un recorrido.':'Hi! I found you on the Labateca guide. I would like info about a tour.')}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`:'';
      return `<div class="guia-card reveal in">${foto}<h3>${escHtml(g.nombre)}</h3><div class="esp">${escHtml((g.especialidad||{})[lang])}</div>${wa}</div>`;
    }).join('');
    const sec=document.getElementById('guias');
    const oculta=sec.style.display==='none';
    sec.style.display='';
    /* v228 · /lugares enlaza a /#guias, pero la sección aparece tarde: sin esto
       el visitante queda arriba. Solo la primera vez, no al cambiar de idioma. */
    if(oculta&&location.hash==='#guias'&&!_volverA) _irA(()=>sec.getBoundingClientRect().top+scrollY-90);
  }catch(e){ console.warn('[Labateca] guias.json:',e.message); }
}

/* ============================================================
   RESEÑAS DE VISITANTES (worker + D1, moderadas)
   ============================================================ */
let _rvPlaceId=null, _rvRating=0;

function openReviews(id){
  const p=PLACES.find(x=>x.id===id); if(!p||!CONFIG.reviewsWorkerUrl) return;
  _rvPlaceId=id; _rvRating=0;
  document.getElementById('rvTitle').textContent=placeName(p);
  document.getElementById('rvAvg').textContent='';
  document.getElementById('rvMsg').textContent='';
  document.getElementById('rvForm').reset();
  document.getElementById('rvPhotoName').textContent='';
  _paintStars();
  document.getElementById('rvOverlay').hidden=false;
  document.body.style.overflow='hidden';
  loadReviews(id);
}
function closeReviews(){
  document.getElementById('rvOverlay').hidden=true;
  document.body.style.overflow='';
}
const _rvOv = document.getElementById('rvOverlay');
if(_rvOv) _rvOv.addEventListener('click',e=>{ if(e.target===e.currentTarget) closeReviews(); });

function _paintStars(){
  document.querySelectorAll('#rvStars button').forEach(b=>{
    b.classList.toggle('on',+b.dataset.v<=_rvRating);
  });
}
document.querySelectorAll('#rvStars button').forEach(b=>{
  b.addEventListener('click',()=>{ _rvRating=+b.dataset.v; _paintStars(); });
});
const _rvFoto = document.getElementById('rvPhoto');
if(_rvFoto) _rvFoto.addEventListener('change',e=>{
  const f=e.target.files[0];
  document.getElementById('rvPhotoName').textContent=f?f.name:'';
});

async function loadReviews(id){
  const list=document.getElementById('rvList');
  list.innerHTML=`<p class="rv-loading">${t('rv_loading')}</p>`;
  try{
    const r=await fetch(`${CONFIG.reviewsWorkerUrl}/api/reviews?place=${encodeURIComponent(id)}`);
    const j=await r.json();
    if(!j.ok) throw new Error(j.error||'error');
    const revs=j.reviews||[];
    if(j.avg) document.getElementById('rvAvg').textContent=`★ ${j.avg} · ${revs.length} ${t('rv_count')}`;
    if(!revs.length){ list.innerHTML=`<p class="rv-empty">${t('rv_empty')}</p>`; return; }
    list.innerHTML=revs.map(rv=>{
      const stars='★'.repeat(rv.rating)+'☆'.repeat(5-rv.rating);
      const safeName=rv.name.replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
      const safeComment=rv.comment.replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
      const safePhoto=/^https:\/\/res\.cloudinary\.com\/[\w.\/,%~:-]+$/.test(rv.photo||'')?rv.photo:'';
      const img=safePhoto?`<a href="${safePhoto}" target="_blank" rel="noopener noreferrer" aria-label="${lang==='es'?'Ver foto de '+safeName+' en grande':'View photo by '+safeName+' full size'}"><img src="${safePhoto}" alt="${lang==='es'?'Foto de la visita de '+safeName:'Visit photo by '+safeName}" loading="lazy"></a>`:'';
      const d=new Date(rv.created_at).toLocaleDateString(lang==='es'?'es-CO':'en-US',{year:'numeric',month:'short'});
      return `<div class="rv-item">
        <div class="rv-item-head"><b>${safeName}</b><span class="rv-item-stars">${stars}</span></div>
        <p>${safeComment}</p>${img}
        <div class="rv-date">${d}</div>
      </div>`;
    }).join('');
  }catch(e){
    list.innerHTML=`<p class="rv-empty">${t('rv_error')}</p>`;
  }
}

async function _uploadReviewPhoto(file){
  if(!CONFIG.cloudName||!CONFIG.uploadPreset) return '';
  const fd=new FormData();
  fd.append('file',file);
  fd.append('upload_preset',CONFIG.uploadPreset);
  fd.append('folder','visitantes');
  const r=await fetch(`https://api.cloudinary.com/v1_1/${CONFIG.cloudName}/image/upload`,{method:'POST',body:fd});
  const j=await r.json();
  if(!j.secure_url) throw new Error(j.error&&j.error.message||'upload');
  return j.secure_url;
}

async function submitReview(e){
  e.preventDefault();
  const msg=document.getElementById('rvMsg');
  const btn=document.getElementById('rvSubmit');
  if(!_rvRating){ msg.style.color='var(--clay)'; msg.textContent=t('rv_need_stars'); return false; }
  btn.disabled=true; msg.style.color='var(--ink-mut)'; msg.textContent=t('rv_sending');
  try{
    let photo='';
    const file=document.getElementById('rvPhoto').files[0];
    if(file){
      if(file.size>8*1024*1024) throw new Error(t('rv_photo_big'));
      photo=await _uploadReviewPhoto(file);
    }
    const r=await fetch(`${CONFIG.reviewsWorkerUrl}/api/reviews`,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({
        place:_rvPlaceId,
        name:document.getElementById('rvName').value.trim(),
        rating:_rvRating,
        comment:document.getElementById('rvComment').value.trim(),
        photo, lang
      })
    });
    if(r.status===429){ throw new Error('RATE'); }
    const j=await r.json();
    if(!j.ok) throw new Error(j.error||'error');
    msg.style.color='var(--forest)'; msg.textContent=t('rv_thanks');
    document.getElementById('rvForm').reset();
    document.getElementById('rvPhotoName').textContent='';
    _rvRating=0; _paintStars();
  }catch(err){
    msg.style.color='var(--clay)';
    if(err.message==='RATE') msg.textContent=t('rv_rate');
    else msg.textContent=err.message===t('rv_photo_big')?err.message:t('rv_error');
  }
  btn.disabled=false;
  return false;
}

/* ============================================================
   GALERÍA
   Alimentada de PLACES (fotos reales si existen, placeholder si no).
   Cada item es clicable y abre el lightbox del lugar.
   ============================================================ */
function renderGallery(){
  const grid = document.getElementById("galleryGrid");
  if (!grid) return;   // esta página no tiene galería

  // Si PLACES no cargó aún, mostrar skeleton de la galería estática
  if (!PLACES.length) {
    grid.innerHTML = GALLERY.map(g =>
      `<div class="gal ${g.key}"><div class="${g.cls}">${IC.cam}<small>${t('ph_photo')}</small></div>
       <div class="gal-cap">${g.cap[lang]}</div></div>`
    ).join(""); return;
  }

  // Layout de 7 celdas (igual que el grid original)
  const LAYOUT = ['big','','','tall','','wide',''];
  const PH_CLS  = ['gal-ph','gal-ph alt','gal-ph gold','gal-ph','gal-ph alt','gal-ph gold','gal-ph'];

  // Tomar los primeros 7 lugares
  const items = PLACES.slice(0, 7);

  grid.innerHTML = items.map((p, i) => {
    const firstPhoto = p.fotos && p.fotos.length ? p.fotos[0] : '';
    const url        = firstPhoto ? cldUrl(firstPhoto, 'w_800,h_500,c_fill,f_auto,q_auto') : '';
    const caption    = placeName(p);

    const inner = url
      ? `<img src="${url}" alt="${caption}" loading="lazy">`
      : `<div class="${PH_CLS[i]}">${IC.cam}<small>${caption}</small></div>`;

    return `<div class="gal ${LAYOUT[i]||''}"
      role="button" tabindex="0"
      onclick="openLightbox('${escJs(p.id)}')"
      onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openLightbox('${escJs(p.id)}')}"
      aria-label="${t('lb_open')}: ${caption}">
      ${inner}
      <div class="gal-cap">${caption}</div>
    </div>`;
  }).join("");
}

/* ============================================================
   RUTAS TEMÁTICAS
   ============================================================ */
let RUTAS = [];

async function loadRutas() {
  try {
    const res  = await fetch('/data/rutas.json');
    const json = await res.json();
    RUTAS = Array.isArray(json.rutas) ? json.rutas : [];
    renderRutas();
  } catch(e) {
    console.warn('[Labateca] No se pudo cargar rutas.json:', e.message);
  }
}

/* Ids de las paradas de una ruta, en orden y solo las que de verdad
   existen y tienen coordenadas. Es la única fuente para el contador de la
   tarjeta y para el planificador: antes la tarjeta contaba r.lugares.length
   y el cajón recibía otra cosa, así que prometía 4 paradas y entregaba 2. */
function paradasDe(r) {
  return (r.paradas || [])
    .map(p => PLACES.find(x => x.id === p.id))
    .filter(p => p && !p.pendiente && p.lat != null && p.lng != null)
    .map(p => p.id);
}

/* URL de la página propia de la ruta (la que indexa Google). Sin ".html":
   Cloudflare sirve /ruta/cerca y responde 307 a /ruta/cerca.html. */
function urlRuta(id) {
  return lang === 'es' ? `/ruta/${id}` : `/en/route/${id}`;
}

function renderRutas() {
  const grid = document.getElementById('rutasGrid');
  if (!grid || !RUTAS.length) return;

  grid.innerHTML = RUTAS.map((r, i) => {
    const nombre   = escHtml(r.nombre[lang]      || r.nombre.es);
    const idea     = escHtml((r.ideaFuerza||{})[lang] || (r.ideaFuerza||{}).es || '');
    const desc     = escHtml(r.desc[lang]        || r.desc.es);
    const duracion = escHtml(r.duracion[lang]    || r.duracion.es);
    const dific    = escHtml(r.dificultad[lang]  || r.dificultad.es);
    const rec      = escHtml(r.recomendacion[lang] || r.recomendacion.es || '');
    const enPrep   = r.estado === 'preparacion';

    const ids      = paradasDe(r);
    const nParadas = ids.length;
    const yaEnRuta = nParadas > 0 && ids.every(id => route.includes(id));

    /* Una ruta en preparación no manda a nadie a ningún lado: remite al
       guía local, igual que las fichas pendientes. */
    const accion = enPrep
      ? `<a class="ruta-btn prep" href="https://wa.me/${guiaTel()}?text=${encodeURIComponent(lang==='es'
            ? `Hola, vi la ${r.nombre.es} en la guía de Labateca y quiero saber si es posible subir.`
            : `Hi! I saw the ${r.nombre.en} on the Labateca guide and I would like to know if it is possible to go up.`)}"
           target="_blank" rel="noopener noreferrer">${IC.wa}<span>${t('rutas_btn_guia')}</span></a>`
      : `<button class="ruta-btn" onclick="applyRoute('${escJs(r.id)}')" aria-label="${t('rutas_btn')}: ${nombre}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="19" r="3"/><circle cx="18" cy="5" r="3"/><path d="M6 16V8a4 4 0 0 1 4-4h4"/><path d="M18 8v8a4 4 0 0 1-4 4h-1"/></svg>
          <span id="rutaBtn_${r.id}">${yaEnRuta ? t('rutas_btn_active') : t('rutas_btn')}</span>
        </button>`;

    const contador = enPrep
      ? `<div class="ruta-lugares-count prep">${t('rutas_prep')}</div>`
      : `<div class="ruta-lugares-count">${nParadas} ${nParadas === 1 ? t('rutas_parada') : t('rutas_paradas')}</div>`;

    return `
    <div class="ruta-card${enPrep ? ' es-prep' : ''}" style="--ruta-color:${r.color};--ruta-color-soft:${r.colorSoft};animation:cardIn .4s var(--ease) both;animation-delay:${i * 0.08}s">
      <div class="ruta-accent"></div>
      <div class="ruta-body">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px">
          <div class="ruta-icon">${r.icono}</div>
          ${contador}
        </div>
        <div class="ruta-name">${nombre}</div>
        ${idea ? `<div class="ruta-idea">${idea}</div>` : ''}
        <div class="ruta-desc">${desc}</div>
        <div class="ruta-meta">
          <span class="ruta-chip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
            ${duracion}
          </span>
          <span class="ruta-chip dif">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M3 20l6-9 4 5 3-4 5 8"/></svg>
            ${dific}
          </span>
        </div>
        ${rec ? `<div class="ruta-rec">${rec}</div>` : ''}
        ${accion}
        <a class="ruta-mas" href="${urlRuta(r.id)}">${t('rutas_ver')}</a>
      </div>
    </div>`;
  }).join('');

  // Las cards usan animación CSS propia (cardIn) — no necesitan IntersectionObserver
}

function applyRoute(rutaId) {
  const ruta = RUTAS.find(r => r.id === rutaId);
  if (!ruta) return;

  // Reemplazar la ruta actual con las paradas de esta ruta
  route = paradasDe(ruta);
  if (!route.length) return;
  store.set('lab_route', route);

  // Actualizar UI
  renderPlaces();
  renderDrawer();
  updateBadges();
  renderRutas(); // refrescar estado del botón

  // Abrir el drawer para que el usuario lo vea
  openDrawer();
}

/* ============================================================
   i18n: aplicar idioma
   ============================================================ */
function applyI18n(){
  document.documentElement.lang=lang;
  /* El <title> vive en el <head>, asi que el barrido de [data-i18n] no lo
     alcanza: con ?lang=en la pestana seguia diciendo "Lugares para
     descubrir". Cada pagina bilingue declara su clave en el <body>. */
  const kt=document.body&&document.body.getAttribute("data-title-key");
  if(kt&&I18N[lang][kt]) document.title=I18N[lang][kt];
  document.querySelectorAll("[data-i18n]").forEach(el=>{
    const k=el.getAttribute("data-i18n");
    if(I18N[lang][k]!==undefined) el.innerHTML=I18N[lang][k];
  });
  document.querySelectorAll("[data-i18n-ph]").forEach(el=>{
    const k=el.getAttribute("data-i18n-ph");
    if(I18N[lang][k]!==undefined) el.setAttribute("placeholder",I18N[lang][k]);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach(el=>{
    const k=el.getAttribute("data-i18n-aria");
    if(I18N[lang][k]!==undefined) el.setAttribute("aria-label",I18N[lang][k]);
  });
}
function setLang(l){
  /* Si ESTA pagina tiene gemela en el idioma que se pide, el boton no
     traduce: lleva. Hasta la v205 el boton EN de /pueblo dejaba al lector
     en la misma pagina española con el armazon en ingles, teniendo
     /en/town publicada. GEMELAS se declara mas abajo; cuando esto corre,
     el archivo ya termino de evaluarse. */
  try {
    const aqui = (location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/');
    for (const par of GEMELAS) {
      const destino = (l === 'en' && aqui === par[0]) ? par[1]
                    : (l === 'es' && aqui === par[1]) ? par[0] : null;
      if (destino) { store.set("lab_lang", l); location.href = destino; return; }
    }
  } catch(e) { /* si algo falla aqui, que al menos traduzca en sitio */ }

  lang=l; store.set("lab_lang",l);
  const es=document.getElementById("langEs"), en=document.getElementById("langEn");
  es.classList.toggle("active",l==="es"); en.classList.toggle("active",l==="en");
  es.setAttribute("aria-pressed",l==="es"?"true":"false");
  en.setAttribute("aria-pressed",l==="en"?"true":"false");
  applyI18n(); renderFilters(); renderPlaces(); renderGallery(); renderDrawer(); renderRutas();
  marcarSoloES(); enrutarGemelas();      // la marca «ES» se repinta: applyI18n la borra
  wireGuia();   // el mensaje que va precargado en WhatsApp cambia de idioma
  if(document.getElementById('wIcon')) paintWeather();
  if(document.getElementById('eventosGrid')) loadEventos();
  if(document.getElementById('guiasGrid')) loadGuias();
}

/* ============================================================
   GUÍA LOCAL — un solo número, varios botones
   Los enlaces ya vienen escritos en el HTML para que funcionen sin JS
   (son enlaces, no botones: deben servir aunque falle todo lo demás).
   Esto los reescribe desde CONFIG y con el mensaje en el idioma activo.
   ============================================================ */
function guiaTel(){ return String((CONFIG.guiaLocal||{}).tel||'').replace(/[^0-9]/g,''); }

function wireGuia(){
  const tel = guiaTel();
  document.querySelectorAll('.js-guia-wa').forEach(a=>{
    // Sin número no dejamos un botón que no lleva a ninguna parte.
    if(!tel){ a.style.display='none'; return; }
    a.href = `https://wa.me/${tel}?text=${encodeURIComponent(t('gl_msg')).replace(/'/g,'%27')}`;
  });
  document.querySelectorAll('.js-guia-tel').forEach(a=>{
    if(!tel){ a.style.display='none'; return; }
    a.href = 'tel:+' + tel;
  });
  document.querySelectorAll('.js-guia-num').forEach(el=>{
    el.textContent = (CONFIG.guiaLocal||{}).visible || '';
  });
}

/* ============================================================
   CLIMA EN VIVO (Open-Meteo, sin API key)
   ============================================================ */
const WCODE={
  0:{e:"☀️",es:"Despejado",en:"Clear"},1:{e:"🌤️",es:"Mayormente despejado",en:"Mostly clear"},
  2:{e:"⛅",es:"Parcialmente nublado",en:"Partly cloudy"},3:{e:"☁️",es:"Nublado",en:"Cloudy"},
  45:{e:"🌫️",es:"Neblina",en:"Fog"},48:{e:"🌫️",es:"Neblina",en:"Fog"},
  51:{e:"🌦️",es:"Llovizna",en:"Drizzle"},53:{e:"🌦️",es:"Llovizna",en:"Drizzle"},55:{e:"🌦️",es:"Llovizna",en:"Drizzle"},
  56:{e:"🌦️",es:"Llovizna helada",en:"Freezing drizzle"},57:{e:"🌦️",es:"Llovizna helada",en:"Freezing drizzle"},
  61:{e:"🌧️",es:"Lluvia ligera",en:"Light rain"},63:{e:"🌧️",es:"Lluvia",en:"Rain"},65:{e:"🌧️",es:"Lluvia fuerte",en:"Heavy rain"},
  66:{e:"🌧️",es:"Lluvia helada",en:"Freezing rain"},67:{e:"🌧️",es:"Lluvia helada",en:"Freezing rain"},
  80:{e:"🌧️",es:"Chubascos",en:"Showers"},81:{e:"🌧️",es:"Chubascos",en:"Showers"},82:{e:"⛈️",es:"Chubascos fuertes",en:"Heavy showers"},
  95:{e:"⛈️",es:"Tormenta",en:"Thunderstorm"},96:{e:"⛈️",es:"Tormenta",en:"Thunderstorm"},
  99:{e:"⛈️",es:"Tormenta con granizo",en:"Thunderstorm with hail"}
};
let lastWeather=null;
/* Clima con doble proveedor: Open-Meteo (principal) y MET Norway (respaldo).
   Algunos ISP no alcanzan el servidor de Open-Meteo; met.no es gratis y sin clave. */
async function loadWeather(){
  try{ await _weatherOpenMeteo(); }
  catch(e1){
    console.warn('[Labateca] Open-Meteo falló, probando met.no:', e1.message);
    try{ await _weatherMetNo(); }
    catch(e2){
      console.warn('[Labateca] met.no también falló:', e2.message);
      document.getElementById("wTemp").textContent="20";
      document.getElementById("wIcon").textContent="⛅";
      document.getElementById("wCondition").innerHTML=
        `${lang==="es"?"Clima templado":"Mild climate"} &nbsp;<button onclick="loadWeather()" style="font:inherit;font-size:.75rem;background:var(--forest);color:#fff;border:none;border-radius:99px;padding:2px 10px;cursor:pointer">${lang==="es"?"Reintentar":"Retry"}</button>`;
    }
  }
}

function _fetchTimeout(url,ms){
  const ctrl=new AbortController();
  const tid=setTimeout(()=>ctrl.abort(),ms);
  return fetch(url,{signal:ctrl.signal}).finally(()=>clearTimeout(tid));
}

async function _weatherOpenMeteo(){
  const {lat,lng}=CONFIG.townCoords;
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}`+
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,uv_index,cloud_cover`+
    `&hourly=precipitation_probability,precipitation,weather_code`+
    `&daily=precipitation_sum&forecast_days=2&timezone=America/Bogota`;
  const r=await _fetchTimeout(url,6000);
  if(!r.ok) throw new Error('http '+r.status);
  const d=await r.json();
  const c=d.current;
  if(!c||c.temperature_2m==null) throw new Error('bad data');
  lastWeather={
    temp:Math.round(c.temperature_2m),
    feels:Math.round(c.apparent_temperature??c.temperature_2m),
    code:c.weather_code??2,
    hum:c.relative_humidity_2m??0,
    wind:Math.round(c.wind_speed_10m??0),
    rain:+(c.precipitation??0).toFixed(1),
    uv:Math.round(c.uv_index??0),
    cloud:c.cloud_cover??0,
    mmHoy:+(((d.daily||{}).precipitation_sum||[0])[0]??0).toFixed(1),
    horas:_horasOpenMeteo(d)
  };
  paintWeather();
}

/* Mapa de símbolos de met.no → códigos WMO que ya usa WCODE */
const METNO_WMO={clearsky:0,fair:1,partlycloudy:2,cloudy:3,fog:45,
  lightrain:61,lightrainshowers:61,rain:63,rainshowers:80,heavyrain:65,heavyrainshowers:65,
  lightsleet:66,sleet:66,heavysleet:66,lightsnow:71,snow:73,heavysnow:75,
  lightrainandthunder:95,rainandthunder:95,heavyrainandthunder:95,thunderstorm:95};

async function _weatherMetNo(){
  const {lat,lng}=CONFIG.townCoords;
  const url=`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${lat}&lon=${lng}`;
  const r=await _fetchTimeout(url,6000);
  if(!r.ok) throw new Error('http '+r.status);
  const d=await r.json();
  const now=d.properties&&d.properties.timeseries&&d.properties.timeseries[0];
  if(!now) throw new Error('bad data');
  const det=now.data.instant.details;
  const next=(now.data.next_1_hours||now.data.next_6_hours||{});
  const sym=((next.summary||{}).symbol_code||'partlycloudy').split('_')[0];
  lastWeather={
    temp:Math.round(det.air_temperature),
    feels:Math.round(det.air_temperature),
    code:METNO_WMO[sym]??2,
    hum:Math.round(det.relative_humidity??0),
    wind:Math.round((det.wind_speed??0)*3.6),
    rain:+(((next.details||{}).precipitation_amount)??0).toFixed(1),
    uv:Math.round(det.ultraviolet_index_clear_sky??0),
    cloud:Math.round(det.cloud_area_fraction??0),
    mmHoy:_mmHoyMetNo(d),
    horas:_horasMetNo(d)
  };
  paintWeather();
}
function paintWeather(){
  if(!lastWeather) return;
  if(!document.getElementById("wIcon")) return;   // esta página no tiene widget de clima
  const w=WCODE[lastWeather.code]||WCODE[2];
  const lw=lastWeather;
  document.getElementById("wIcon").textContent=w.e;
  document.getElementById("wTemp").textContent=lw.temp;
  document.getElementById("wFeels").textContent=`${t('w_feels')}: ${lw.feels}°C`;
  document.getElementById("wCondition").textContent=w[lang];
  document.getElementById("wHumidity").textContent=`💧 ${lw.hum}%`;
  document.getElementById("wRain").textContent=`🌧 ${_mm(lw.mmHoy!=null?lw.mmHoy:lw.rain)} mm ${t('w_today')}`;
  document.getElementById("wWind").textContent=`💨 ${lw.wind} km/h`;
  document.getElementById("wUV").textContent=`☀️ UV ${lw.uv}`;
  const now=new Date();
  const timeStr=now.toLocaleTimeString(lang==="es"?'es-CO':'en-US',{hour:'2-digit',minute:'2-digit'});
  document.getElementById("wUpdated").textContent=lang==="es"?`Act. ${timeStr}`:`Upd. ${timeStr}`;
  paintRain();
}


/* ── ¿ESTÁ LLOVIENDO? ────────────────────────────────────────
   Códigos WMO que son lluvia de verdad (llovizna incluida). Los
   45/48 son neblina: mojan, pero no son lluvia y no se anuncian
   como tal. */
const WCODE_LLUVIA = [51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99];
const WCODE_LLOVIZNA = [51,53,55,56,57];

/* Coma decimal en español, punto en inglés. */
function _mm(n){
  const s=(Number(n)||0).toFixed(1);
  return lang==="es" ? s.replace(".",",") : s;
}
/* "13" para la barra; "1 p. m." para la frase. */
function _horaCorta(iso){ return iso.slice(11,13); }
function _horaLarga(iso){
  const d=new Date(iso.replace(" ","T"));
  if(isNaN(d)) return iso.slice(11,16);
  return d.toLocaleTimeString(lang==="es"?"es-CO":"en-US",{hour:"numeric",minute:"2-digit"})
          .replace(":00","");
}

/* Doce horas desde la hora en curso. Open-Meteo entrega arreglos
   paralelos y la hora actual viene en current.time. */
function _horasOpenMeteo(d){
  const h=d.hourly; if(!h||!h.time) return [];
  const marca=((d.current||{}).time||"").slice(0,13)+":00";
  let i=h.time.indexOf(marca);
  if(i<0) i=0;
  const out=[];
  for(let k=i;k<i+12&&k<h.time.length;k++){
    out.push({ iso:h.time[k],
               prob:Math.round((h.precipitation_probability||[])[k]||0),
               mm:+(((h.precipitation||[])[k])||0).toFixed(1),
               code:(h.weather_code||[])[k]??0 });
  }
  return out;
}
/* met.no entrega las horas en UTC y Colombia va cinco horas atrás. */
function _aBogota(iso){ return new Date(Date.parse(iso)-5*3600e3).toISOString().slice(0,16); }
/* met.no ya viene ordenado por hora: se toman las 12 primeras. */
function _horasMetNo(d){
  const ts=((d.properties||{}).timeseries)||[];
  return ts.slice(0,12).map(p=>{
    const n1=(p.data&&p.data.next_1_hours)||{};
    const det=n1.details||{};
    const sym=((n1.summary||{}).symbol_code||"").split("_")[0];
    return { iso:_aBogota(p.time),
             prob:Math.round(det.probability_of_precipitation??0),
             mm:+((det.precipitation_amount??0)).toFixed(1),
             code:METNO_WMO[sym]??0 };
  });
}
function _mmHoyMetNo(d){
  const hoy=_aBogota(new Date().toISOString()).slice(0,10);
  const ts=((d.properties||{}).timeseries)||[];
  let s=0;
  ts.slice(0,24).forEach(p=>{
    if(_aBogota(p.time).slice(0,10)!==hoy) return;
    const det=(((p.data||{}).next_1_hours||{}).details)||{};
    s+=det.precipitation_amount||0;
  });
  return +s.toFixed(1);
}

/* Pinta la línea de estado y la tira de 12 horas. */
function paintRain(){
  const linea=document.getElementById("wRainLine");
  const tira =document.getElementById("wHoras");
  if(!linea||!lastWeather) return;
  const w=lastWeather, horas=w.horas||[];

  const llueveAhora = (w.rain>0) || WCODE_LLUVIA.indexOf(w.code)>=0;
  const llovizna    = WCODE_LLOVIZNA.indexOf(w.code)>=0 && !(w.rain>0.4);

  /* Primera hora futura con lluvia razonablemente probable. */
  let prox=null;
  for(let i=1;i<horas.length;i++){
    if(horas[i].prob>=50 || horas[i].mm>=0.3){ prox=horas[i]; break; }
  }

  let clase, icono, texto;
  if(llueveAhora){
    clase="wx-rain--si"; icono="🌧️";
    texto=`<b>${llovizna?t('w_rain_light'):t('w_rain_now')}</b>`+
          (w.rain>0?` · ${_mm(w.rain)} mm`:"");
  } else if(prox){
    clase="wx-rain--pronto"; icono="🌦️";
    /* En español la hora lleva artículo, y la una lo lleva en singular. */
    const h24=+prox.iso.slice(11,13), h12=h24%12===0?12:h24%12;
    const art=lang==="es" ? (h12===1?"la ":"las ") : "";
    texto=`<b>${t('w_rain_soon')} ${art}${_horaLarga(prox.iso)}</b> · ${prox.prob}%`;
  } else {
    clase="wx-rain--no"; icono="🌤️";
    texto=`<b>${t('w_rain_none')}</b>`;
  }
  linea.className="wx-rain "+clase;
  linea.innerHTML=`<span class="wx-rain-ico">${icono}</span><span>${texto}</span>`;
  linea.hidden=false;

  if(!tira) return;
  if(!horas.length){ tira.hidden=true; return; }
  const barras=horas.map((x,i)=>{
    const alto=Math.max(3,Math.round(x.prob*0.34));   // 0–100 % → 3–34 px
    const alta=x.prob>=50?" wx-b--alta":"";
    const tit=`${_horaLarga(x.iso)} · ${x.prob}% ${t('w_rain_prob')}`+
              (x.mm>0?` · ${_mm(x.mm)} mm`:"");
    return `<div class="wx-b${alta}" title="${escHtml(tit)}">`+
           `<i style="height:${alto}px"></i>`+
           `<span>${i%3===0?_horaCorta(x.iso):""}</span></div>`;
  }).join("");
  tira.innerHTML=`<div class="wx-horas-tit">${t('w_rain_hours')}</div>`+
                 `<div class="wx-barras">${barras}</div>`;
  tira.hidden=false;
}

/* ============================================================
   DISTANCIA EN TIEMPO REAL desde la ubicación del visitante
   (Geolocation API + fórmula de Haversine, sin API key)
   ============================================================ */
function haversineKm(lat1,lng1,lat2,lng2){
  const R=6371, toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function showDistError(msg){
  const res=document.getElementById("distResult");
  const btn=document.getElementById("distBtn");
  btn.disabled=false;
  btn.querySelector("span").textContent=t('dist_btn');
  res.hidden=false;
  res.innerHTML=`<span class="dist-err">${msg}</span><button class="dist-retry" onclick="calcDistance()">${t('dist_retry')}</button>`;
}
function calcDistance(){
  const btn=document.getElementById("distBtn");
  const res=document.getElementById("distResult");
  if(!("geolocation" in navigator)){ showDistError(t('dist_unsupported')); return; }
  btn.disabled=true;
  btn.querySelector("span") && (btn.querySelector("span").textContent=t('dist_locating'));
  navigator.geolocation.getCurrentPosition(
    pos=>{
      const {latitude,longitude}=pos.coords;
      const km=Math.round(haversineKm(latitude,longitude,CONFIG.townCoords.lat,CONFIG.townCoords.lng));
      const dir=`https://www.google.com/maps/dir/?api=1&origin=${latitude},${longitude}&destination=${CONFIG.townCoords.lat},${CONFIG.townCoords.lng}&travelmode=driving`;
      // reconstruimos el resultado (por si venía de un error previo)
      res.innerHTML=`
        <div class="dist-line"><span data-i18n="dist_pre">${t('dist_pre')}</span> <b id="distKm">${km}</b> km <span data-i18n="dist_post">${t('dist_post')}</span></div>
        <a id="distRoute" class="dist-route" href="${dir}" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
          <span data-i18n="dist_route">${t('dist_route')}</span>
        </a>`;
      res.hidden=false;
      btn.style.display="none";
    },
    err=>{ showDistError(t('dist_denied')); },
    {enableHighAccuracy:false, timeout:10000, maximumAge:60000}
  );
}

/* ============================================================
   FORMULARIO (Web3Forms + respaldo WhatsApp)
   ============================================================ */
function buildWaLink(text){ return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text).replace(/'/g,'%27')}`; }

/* Contador interno por lugar: registra cuando alguien toca "Cómo llegar"
   (type='ruta') o "WhatsApp" (type='whatsapp') de un lugar. Usa sendBeacon
   para no frenar el clic ni retrasar la apertura de Maps/WhatsApp. Es
   "fire-and-forget": si el worker no responde, no pasa nada (no afecta al
   usuario). Las estadísticas se ven en el panel /stats del worker de reseñas. */
function trackEvent(place, type){
  try {
    if (!place || !CONFIG.reviewsWorkerUrl) return;
    const url = `${CONFIG.reviewsWorkerUrl}/api/track`;
    const body = JSON.stringify({ place, type });
    // text/plain evita el preflight CORS (el worker lo parsea como JSON).
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: 'text/plain' }));
    } else {
      fetch(url, { method:'POST', body, headers:{'Content-Type':'text/plain'}, keepalive:true }).catch(()=>{});
    }
  } catch(e){ /* silencioso a propósito */ }
}

const _contactForm = document.getElementById("contactForm");
if (_contactForm) _contactForm.addEventListener("submit", async (e)=>{
  e.preventDefault();
  const msgBox=document.getElementById("formMsg");

  // Honeypot: si el campo trampa viene lleno, es un bot → abortar en silencio
  const hp=document.getElementById("hpWebsite");
  if(hp && hp.value.trim()!==""){ return; }

  const data={
    name:document.getElementById("name").value.trim().slice(0,100),
    email:document.getElementById("email").value.trim().slice(0,120),
    topic:document.getElementById("topic").value,
    message:document.getElementById("message").value.trim().slice(0,2000)
  };

  // Validación básica de entradas
  const emailOk=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
  if(!data.name || !emailOk || data.message.length<5){
    msgBox.className="form-msg err"; msgBox.textContent=t('msg_err');
    return;
  }

  const waText=`Hola Labateca Turismo 👋\n\nNombre: ${data.name}\nCorreo: ${data.email}\nTema: ${data.topic}\nMensaje: ${data.message}`;

  // Si no hay clave Web3Forms, enviamos por WhatsApp directamente
  if(!CONFIG.web3formsKey || CONFIG.web3formsKey==="TU_ACCESS_KEY"){
    msgBox.className="form-msg ok"; msgBox.textContent=t('msg_wa');
    setTimeout(()=>window.open(buildWaLink(waText),"_blank"),700);
    return;
  }
  try{
    const r=await fetch("https://api.web3forms.com/submit",{
      method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify({access_key:CONFIG.web3formsKey,subject:`Labateca Turismo · ${data.topic}`,...data})
    });
    const out=await r.json();
    if(out.success){ msgBox.className="form-msg ok"; msgBox.textContent=t('msg_ok'); e.target.reset(); }
    else throw 0;
  }catch(err){
    msgBox.className="form-msg err"; msgBox.textContent=t('msg_err');
    setTimeout(()=>window.open(buildWaLink(waText),"_blank"),1200);
  }
});

/* ============================================================
   MAPA (Leaflet) con respaldo
   ============================================================ */
/* Carga diferida de Leaflet AUTO-ALOJADO en el propio dominio (/vendor/leaflet/).
   Se sirve desde el mismo Cloudflare que el sitio: fiable en conexiones rurales/
   lentas, sin depender de un CDN externo (cdnjs). Mismo origen → sin SRI/CORS. */
let _leafletPromise=null;
function ensureLeaflet(){
  if(window.L) return Promise.resolve();
  if(_leafletPromise) return _leafletPromise;
  const css=document.createElement('link');
  css.rel='stylesheet'; css.href='/vendor/leaflet/leaflet.min.css';
  document.head.appendChild(css);
  _leafletPromise=new Promise((resolve,reject)=>{
    const js=document.createElement('script');
    js.src='/vendor/leaflet/leaflet.min.js';
    js.onload=()=>{ window.L ? resolve() : reject(new Error('L undefined')); };
    js.onerror=()=>reject(new Error('leaflet'));
    document.head.appendChild(js);
  });
  return _leafletPromise;
}
/* Inicia el mapa real asegurando primero que Leaflet esté cargado. */
function initMapDeferred(){
  ensureLeaflet().then(initMap).catch(()=>{
    const m=document.getElementById('map'), f=document.getElementById('mapFallback');
    if(m) m.style.display='none'; if(f) f.style.display='block';
  });
}

/* Fondo del mapa resistente: intenta OpenStreetMap y, si la red no lo alcanza,
   cae a CARTO. Si ningún proveedor carga, muestra un aviso (sin romper el mapa:
   los marcadores y senderos siguen visibles). */
function addBaseTiles(map){
  const providers=[
    {url:'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', o:{maxZoom:18, subdomains:'abc', attribution:'© OpenStreetMap'}},
    {url:'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', o:{maxZoom:20, subdomains:'abcd', attribution:'© OpenStreetMap, © CARTO'}}
  ];
  let idx=0, layer=null, loaded=0, errors=0;
  function showTileNote(){
    if(document.getElementById('tileNote')) return;
    const n=document.createElement('div');
    n.id='tileNote';
    n.style.cssText='position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:500;background:rgba(22,53,42,.92);color:#f6efe3;font-size:.78rem;font-weight:600;padding:7px 14px;border-radius:99px;max-width:90%;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,.3)';
    n.textContent=t('map_tiles_off');
    const c=document.getElementById('map'); if(c) c.appendChild(n);
  }
  function place(){
    if(layer) map.removeLayer(layer);
    loaded=0; errors=0;
    layer=L.tileLayer(providers[idx].url, providers[idx].o).addTo(map);
    layer.on('tileload',()=>{ loaded++; const n=document.getElementById('tileNote'); if(n) n.remove(); });
    layer.on('tileerror',()=>{ errors++; if(loaded===0 && errors>=4 && idx<providers.length-1){ idx++; place(); } });
  }
  place();
  // Si tras 7s ningún proveedor cargó un solo tile → avisar (el mapa sigue usable)
  setTimeout(()=>{ if(loaded===0) showTileNote(); }, 7000);
}

function initMap(){
  if(typeof L==="undefined"){ // librería no disponible
    document.getElementById("map").style.display="none";
    document.getElementById("mapFallback").style.display="block";
    return;
  }
  try{
    const {lat,lng}=CONFIG.townCoords;
    const map=L.map("map",{scrollWheelZoom:false}).setView([lat,lng],13);
    window._leafletMapReal = map;
    addBaseTiles(map);

    const icon=L.divIcon({
      className:"",html:`<div style="width:30px;height:30px;background:#bd5d34;border:3px solid #fbf8f1;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 4px 10px rgba(0,0,0,.3)"></div>`,
      iconSize:[30,30],iconAnchor:[15,28]
    });
    const townIcon=L.divIcon({
      className:"",html:`<div style="width:34px;height:34px;background:#16352a;border:3px solid #d4a23f;border-radius:50%;box-shadow:0 4px 12px rgba(0,0,0,.35)"></div>`,
      iconSize:[34,34],iconAnchor:[17,17]
    });

    L.marker([lat,lng],{icon:townIcon}).addTo(map)
      .bindPopup(`<div class="map-pop"><b>Labateca</b>${lang==="es"?"Parque Principal":"Main Square"}</div>`);

    window._placeIcon = icon;
    paintMapMarkers();
    setTimeout(()=>map.invalidateSize(),300);
  }catch(e){
    document.getElementById("map").style.display="none";
    document.getElementById("mapFallback").style.display="block";
  }
}

/* Pinta (o repinta) los marcadores de lugares y sus senderos.
   Se llama desde initMap() y de nuevo cuando places.json termina de cargar. */
function paintMapMarkers(){
  const map=window._leafletMapReal;
  if(!map||typeof L==="undefined"||!PLACES.length) return;
  if(window._placesLayer) map.removeLayer(window._placesLayer);
  const layer=L.layerGroup().addTo(map);
  window._placesLayer=layer;
  const {lat,lng}=CONFIG.townCoords;
  const group=[[lat,lng]];
  PLACES.forEach(p=>{
    if(p.lat==null||p.lng==null) return;
    const gmaps=`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
    L.marker([p.lat,p.lng],{icon:window._placeIcon}).addTo(layer)
      .bindPopup(`<div class="map-pop"><b>${escHtml(placeName(p))}</b>${escHtml((p.dist||{})[lang]||'')} · ${escHtml((p.dificultad||p.diff||{})[lang]||'')}<br><a href="${gmaps}" target="_blank" rel="noopener noreferrer" onclick="trackEvent('${escJs(p.id)}','ruta')">${IC.navi} ${t('cta_how')}</a></div>`);
    group.push([p.lat,p.lng]);
    if(p.track) drawTrack(p,layer);
  });
  map.fitBounds(group,{padding:[50,50]});
}

/* ============================================================
   TRACKS GPX — senderos propios grabados en campo
   Cada lugar puede tener track:"data/tracks/archivo.gpx".
   Se dibuja como línea sobre el mapa real (vanilla, sin librerías:
   el GPX es XML y se parsea con DOMParser).
   ============================================================ */
function drawTrack(p,layer){
  fetch('/'+p.track.replace(/^\//,''))
    .then(r=>{ if(!r.ok) throw new Error('http '+r.status); return r.text(); })
    .then(xml=>{
      const doc=new DOMParser().parseFromString(xml,"application/xml");
      if(doc.querySelector('parsererror')) throw new Error('GPX inválido');
      // trkpt = track grabado; rtept = ruta planificada (soportamos ambos)
      let pts=[...doc.querySelectorAll('trkpt')];
      if(!pts.length) pts=[...doc.querySelectorAll('rtept')];
      const coords=pts.map(pt=>[parseFloat(pt.getAttribute('lat')),parseFloat(pt.getAttribute('lon'))])
                      .filter(c=>!isNaN(c[0])&&!isNaN(c[1]));
      if(coords.length<2) return;
      let km=0;
      for(let i=1;i<coords.length;i++) km+=haversineKm(coords[i-1][0],coords[i-1][1],coords[i][0],coords[i][1]);
      const pl=L.polyline(coords,{color:'#a44a24',weight:4,opacity:.9,dashArray:'1 7',lineCap:'round'})
        .addTo(layer)
        .bindPopup(`<div class="map-pop"><b>${escHtml(placeName(p))}</b>${t('map_track')} · ${km.toFixed(1)} km</div>`);
      // Registrar el sendero para poder resaltarlo desde el botón "Ver sendero"
      window._trackLayers=window._trackLayers||{};
      window._trackLayers[p.id]=pl;
    })
    .catch(e=>console.warn('[Labateca] track',p.id,':',e.message));
}

/* "Ver sendero": baja al mapa, asegura Leaflet y resalta la ruta del lugar. */
function showTrail(id){
  const sec=document.getElementById('mapa');
  try{ switchMap('real'); }catch(e){}
  if(sec) sec.scrollIntoView({behavior:'smooth'});
}

/* ============================================================
   TOGGLE MAPA REAL ↔ MAPA ILUSTRADO
   ============================================================ */
let _mapIlustradoInited = false;
let _mapaFoco = null;   // id del lugar que se pidió con ?mapa=ID

function switchMap(type) {
  const isReal = type === 'real';
  // Mapa real = iframe de Google My Maps (no necesita Leaflet).
  // Mapa ilustrado = Leaflet CRS.Simple sobre imagen propia (sí lo necesita).
  if (!isReal && typeof L === "undefined") {
    ensureLeaflet().then(() => switchMap(type)).catch(()=>{});
    return;
  }
  // Si se muestra el mapa real, asegurar que el iframe de Google tenga su src cargado.
  if (isReal) { const gmf=document.getElementById('gmapsFrame'); if(gmf && !gmf.src && gmf.dataset.src){ gmf.src=gmf.dataset.src; } }
  // Mostrar/ocultar contenedores. OJO: #map-ilustrado tiene display:none en CSS,
  // así que para mostrarlo hay que poner 'block' explícito (con '' volvería a none).
  document.getElementById("map").style.display           = isReal ? 'block' : 'none';
  document.getElementById("map-ilustrado").style.display = isReal ? 'none' : 'block';
  document.getElementById("mapIlustradoNote").style.display = isReal ? 'none' : 'block';
  // Actualizar tabs
  document.getElementById("tabMapReal").classList.toggle("active", isReal);
  document.getElementById("tabMapIlustrado").classList.toggle("active", !isReal);
  // Inicializar mapa ilustrado solo una vez (al primer clic)
  if (!isReal && !_mapIlustradoInited) {
    initMapIlustrado();
    _mapIlustradoInited = true;
  }
  if (!isReal && window._leafletMapIlustrado) {
    setTimeout(() => window._leafletMapIlustrado.invalidateSize(), 60);
  }
}

/* ============================================================
   MAPA ILUSTRADO (Leaflet CRS.Simple + imagen artística)
   IMPORTANTE: es estático — sin GPS encima del dibujo.
   Las coordenadas reales se delegan a Google Maps.
   ============================================================ */
function initMapIlustrado() {
  if (typeof L === 'undefined') return;
  fetch('/data/mapa.json', { cache: 'no-cache' })
    .then(r => r.json())
    .then(m => _construirMapaIlustrado(m))
    .catch(e => {
      console.warn('[Labateca] no pude leer data/mapa.json:', e.message);
      const cont = document.getElementById('map-ilustrado');
      if (cont) cont.innerHTML =
        '<p style="padding:26px;text-align:center;color:#6a6357">' + t('map_il_error') + '</p>';
    });
}

/* Colores por categoría. Son los mismos que usan las fichas. */
const CAT_COLOR = {
  naturaleza:  '#2d6149',
  cultura:     '#bd5d34',
  gastronomia: '#d4a23f',
  hospedaje:   '#3d8ec0',
  comercio:    '#8a5a9c',
  servicios:   '#3d5a80'
};

function _construirMapaIlustrado(M) {
  const IMG_W = M.w, IMG_H = M.h;
  /* CRS.Simple: [lat, lng] = [fila desde abajo, columna].
     Para un píxel de pantalla (x, y): lat = IMG_H - y, lng = x. */
  const aLatLng = (x, y) => [IMG_H - y, x];
  const bordes  = [[0, 0], [IMG_H, IMG_W]];

  const mapIl = L.map('map-ilustrado', {
    crs: L.CRS.Simple,
    minZoom: -2.5,
    maxZoom: 2.5,
    zoomSnap: 0,
    zoomDelta: 0.6,
    wheelPxPerZoomLevel: 140,
    attributionControl: false,
    zoomControl: true,
    maxBoundsViscosity: 0.7
  });
  window._leafletMapIlustrado = mapIl;

  L.imageOverlay(M.imagen, bordes, { interactive: false, alt: '' }).addTo(mapIl);
  mapIl.setMaxBounds([[-140, -140], [IMG_H + 140, IMG_W + 140]]);

  /* Encuadre de arranque: el casco urbano, no el lienzo entero. */
  const v = M.vista || { x0: 0, y0: 0, x1: IMG_W, y1: IMG_H };
  const vistaCasco = [aLatLng(v.x0, v.y1), aLatLng(v.x1, v.y0)];
  /* Se calcula el zoom en vez de leerlo después de fitBounds: con
     animación, getZoom() todavía devuelve el anterior y el tope no
     se aplicaba. El piso solo evita que en una pantalla muy angosta
     el pueblo quede del tamaño de una moneda; para el detalle está
     el zoom, y los pines mantienen su tamaño en pantalla. */
  const Z_MIN = -1.55;
  const centroVista = aLatLng((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2);
  function encuadrar() {
    const z = mapIl.getBoundsZoom(vistaCasco, false, L.point(12, 12));
    mapIl.setView(centroVista, Math.max(z, Z_MIN), { animate: false });
  }
  encuadrar();

  /* ── Los lugares que sí caen dentro del dibujo ─────────────
     El pin ya no se pone a mano: mapaX / mapaY los calcula
     pines_mapa.js desde el GPS con la misma proyección con la
     que se dibujó el mapa. */
  const puntos = PLACES.filter(p =>
    typeof p.mapaX === 'number' && typeof p.mapaY === 'number' && !p.mapaFuera);

  const capa = L.layerGroup().addTo(mapIl);
  const apagadas = new Set();          // categorías ocultas por la leyenda

  const catDe = p => p.categoria || p.cat || 'naturaleza';

  function popupDe(p) {
    const cat   = catDe(p);
    const color = CAT_COLOR[cat] || '#bd5d34';
    const gmaps = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
    const dist  = escHtml((p.dist || {})[lang] || '');
    const dific = escHtml((p.dificultad || p.diff || {})[lang] || '');
    const rec   = escHtml((p.recomendacion || p.rec || {})[lang] || '');
    const aviso = !p.verified
      ? `<span class="map-pop-verif">${t('verify_badge')}</span>` : '';
    return `
      <div class="map-pop">
        <div class="map-pop-cat" style="color:${color}">${t('fil_' + cat)}</div>
        <b>${escHtml(placeName(p))}</b>
        ${aviso}
        ${dist || dific ? `<span class="map-pop-stats">${[dist, dific].filter(Boolean).join(' · ')}</span>` : ''}
        ${rec ? `<span class="map-pop-rec">${rec}</span>` : ''}
        <a href="${gmaps}" target="_blank" rel="noopener noreferrer"
           onclick="trackEvent('${escJs(p.id)}','ruta')">${IC.navi} ${t('cta_how')}</a>
        <a href="${escHtml(rutaFicha(p.id))}">${t('lb_ficha')} →</a>
      </div>`;
  }

  /* En el celular el globo casi llena el mapa: se angosta y se corre para que
     los botones + y − no tapen el nombre. */
  const opcGlobo = { maxWidth: Math.min(268, mapIl.getSize().x - 106), minWidth: 190,
                     autoPanPaddingTopLeft: [52, 10], autoPanPaddingBottomRight: [6, 10] };

  function iconoLugar(color, foco) {
    return L.divIcon({
      className: 'pin-wrap' + (foco ? ' pin-foco' : ''),
      html: `<span class="pin-il" style="--pin:${color}"></span>`,
      iconSize: [16, 16], iconAnchor: [8, 8], popupAnchor: [0, -10]
    });
  }
  function iconoGrupo(n) {
    const d = n < 5 ? 30 : n < 12 ? 36 : 42;
    return L.divIcon({
      className: 'pin-wrap',
      html: `<span class="pin-grupo" style="width:${d}px;height:${d}px">${n}</span>`,
      iconSize: [d, d], iconAnchor: [d / 2, d / 2]
    });
  }

  /* ── Agrupar lo que se solapa ──────────────────────────────
     Rejilla sencilla: se divide la vista en celdas de 42 px de
     PANTALLA y lo que cae en la misma celda se junta. Al acercar,
     la celda vale menos píxeles del dibujo y los grupos se abren
     solos. No hace falta librería: markercluster es un script de
     CDN y el CSP del sitio no deja cargar scripts de fuera. */
  const CELDA = 42;
  function repintar() {
    capa.clearLayers();
    const escala = mapIl.getZoomScale(mapIl.getZoom(), 0);   // px pantalla por px dibujo
    const celda  = CELDA / Math.max(escala, 0.05);
    const cubos  = new Map();

    puntos.forEach(p => {
      if (apagadas.has(catDe(p)) || p.id === _mapaFoco) return;
      const k = Math.floor(p.mapaX / celda) + ':' + Math.floor(p.mapaY / celda);
      if (!cubos.has(k)) cubos.set(k, []);
      cubos.get(k).push(p);
    });

    cubos.forEach(grupo => {
      if (grupo.length === 1) {
        const p = grupo[0];
        L.marker(aLatLng(p.mapaX, p.mapaY),
                 { icon: iconoLugar(CAT_COLOR[catDe(p)] || '#bd5d34'),
                   riseOnHover: true, title: placeName(p) })
          .addTo(capa)
          .bindPopup(popupDe(p), opcGlobo)
          .bindTooltip(escHtml(placeName(p)), { direction: 'top', offset: [0, -9], opacity: .96 });
        return;
      }
      const cx = grupo.reduce((s, p) => s + p.mapaX, 0) / grupo.length;
      const cy = grupo.reduce((s, p) => s + p.mapaY, 0) / grupo.length;
      const nombres = grupo.slice(0, 6).map(p => escHtml(placeName(p)));
      if (grupo.length > 6) nombres.push('…');
      const xs = grupo.map(p => p.mapaX), ys = grupo.map(p => p.mapaY);
      const ancho = Math.max(Math.max(...xs) - Math.min(...xs),
                             Math.max(...ys) - Math.min(...ys));
      /* ¿Acercar los separa? Si ni en el zoom máximo quedan a 26 px
         unos de otros -están en el mismo edificio- acercar no sirve
         y el grupo abre su listado. */
      const separables = ancho * Math.pow(2, mapIl.getMaxZoom()) > 26;
      const m = L.marker(aLatLng(cx, cy), { icon: iconoGrupo(grupo.length), riseOnHover: true })
        .addTo(capa)
        .bindTooltip(nombres.join('<br>'), { direction: 'top', offset: [0, -14], opacity: .96 });

      if (separables) {
        m.on('click', () => mapIl.flyToBounds(
          [aLatLng(Math.min(...xs) - 26, Math.max(...ys) + 26),
           aLatLng(Math.max(...xs) + 26, Math.min(...ys) - 26)],
          { maxZoom: 2.4, duration: .5 }));
      } else {
        m.bindPopup(
          '<div class="map-pop map-pop-lista">' +
          '<b>' + escHtml(t('map_il_aqui').replace('{n}', grupo.length)) + '</b>' +
          '<ul>' + grupo.map(p =>
            '<li><a href="' + escHtml(rutaFicha(p.id)) + '">' +
            escHtml(placeName(p)) + '</a></li>').join('') +
          '</ul></div>', { maxWidth: 250, minWidth: 180 });
      }
    });
  }
  mapIl.on('zoomend', repintar);
  repintar();

  /* El lugar pedido va en su propia capa: en la de siempre quedaría metido en
     un grupo, y repintar() cerraría su globo en cada acercamiento. */
  const elegido = _mapaFoco && puntos.find(p => p.id === _mapaFoco);
  function enfocar() {
    const donde = aLatLng(elegido.mapaX, elegido.mapaY);
    mapIl.setView(donde, 0.4, { animate: false });
    L.marker(donde, { icon: iconoLugar(CAT_COLOR[catDe(elegido)] || '#bd5d34', true),
                      zIndexOffset: 1000, title: placeName(elegido) })
      .addTo(mapIl)
      .bindPopup(popupDe(elegido), opcGlobo)
      .openPopup();
  }

  /* ── Leyenda: además de explicar el color, filtra ─────────── */
  const cats = [...new Set(puntos.map(catDe))]
    .sort((a, b) => t('fil_' + a).localeCompare(t('fil_' + b), lang));
  const leyenda = L.control({ position: 'bottomright' });
  leyenda.onAdd = function () {
    const d = L.DomUtil.create('div', 'map-leyenda');
    d.innerHTML =
      `<button type="button" class="map-ley-tit" aria-expanded="true">${t('map_il_leyenda')}</button>` +
      '<div class="map-ley-lista">' +
      cats.map(c =>
        `<button type="button" class="map-ley-it" data-cat="${escHtml(c)}">` +
        `<i style="background:${CAT_COLOR[c] || '#bd5d34'}"></i>` +
        `<span>${t('fil_' + c)}</span></button>`).join('') +
      '</div>';
    L.DomEvent.disableClickPropagation(d);
    L.DomEvent.disableScrollPropagation(d);
    d.querySelector('.map-ley-tit').addEventListener('click', () => {
      const abierta = !d.classList.toggle('cerrada');
      d.querySelector('.map-ley-tit').setAttribute('aria-expanded', String(abierta));
    });
    d.querySelectorAll('.map-ley-it').forEach(b => {
      b.addEventListener('click', () => {
        const c = b.dataset.cat;
        if (apagadas.has(c)) { apagadas.delete(c); b.classList.remove('off'); }
        else { apagadas.add(c); b.classList.add('off'); }
        repintar();
      });
    });
    return d;
  };
  leyenda.addTo(mapIl);
  // En el celular la leyenda abierta taparía el lugar al que se vino.
  if (elegido && mapIl.getSize().x < 600) leyenda.getContainer().querySelector('.map-ley-tit').click();

  /* ── Los que no caben en el dibujo ─────────────────────────
     Lirgua está a 6 km y El Chorrerón a 12: antes se pintaban
     dentro del pueblo, que es sencillamente falso. Ahora salen
     debajo del mapa, con su distancia y su enlace a Google. */
  pintarLugaresFuera();

  setTimeout(() => { mapIl.invalidateSize(); elegido ? enfocar() : encuadrar(); }, 300);
}

/* Lista de los lugares que quedan fuera del lienzo del dibujo. */
function pintarLugaresFuera() {
  const cont = document.getElementById('mapFuera');
  if (!cont) return;
  const fuera = PLACES
    .filter(p => p.mapaFuera && typeof p.lat === 'number' && typeof p.lng === 'number')
    .map(p => ({ p, km: haversineKm(CONFIG.townCoords.lat, CONFIG.townCoords.lng, p.lat, p.lng) }))
    .sort((a, b) => a.km - b.km);
  if (!fuera.length) { cont.hidden = true; return; }
  cont.innerHTML =
    `<span class="map-fuera-tit">${t('map_il_fuera')}</span>` +
    fuera.map(({ p, km }) => {
      const o = p.trailhead || p;   // donde empieza el camino, igual que «Cómo llegar»
      const g = `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}`;
      const d = km < 1 ? Math.round(km * 1000) + ' m'
                       : (lang === 'es' ? km.toFixed(1).replace('.', ',') : km.toFixed(1)) + ' km';
      return `<a class="map-fuera-chip" href="${g}" target="_blank" rel="noopener noreferrer"
        onclick="trackEvent('${escJs(p.id)}','ruta')">${escHtml(placeName(p))}<b>${d}</b></a>`;
    }).join('');
  cont.hidden = false;
}

/* ============================================================
   ENLACES DE CONTACTO / SOCIAL desde CONFIG
   ============================================================ */
function wireLinks(){
  const wa=buildWaLink("Hola Labateca Turismo, quisiera información para visitar el pueblo.");
  const mapTown=`https://www.google.com/maps/search/?api=1&query=${CONFIG.townCoords.lat},${CONFIG.townCoords.lng}`;
  // Uso wrapper seguro: si el elemento no existe, no crashea
  const set=(id,prop,val)=>{ const el=document.getElementById(id); if(el) el[prop]=val; };
  set("chWhatsapp","href",wa);
  set("footWa","href",wa);
  wireGuia();
  set("chMail","href",`mailto:${CONFIG.email}`);
  set("mailText","textContent",CONFIG.email);
  set("chLoc","href",mapTown);
  set("footMap","href",mapTown);
  // Redes sociales: si no están configuradas ("#" o vacío), ocultar el ícono
  const social=(id,url)=>{
    const el=document.getElementById(id); if(!el) return;
    if(!url || url==="#"){ el.style.display="none"; }
    else { el.href=url; el.style.display=""; }
  };
  social("socIg",CONFIG.social.instagram);
  social("socFb",CONFIG.social.facebook);
  social("socTk",CONFIG.social.tiktok);
}

/* Contador de visitas visible (usa el Worker de reseñas + D1).
   Cuenta UNA vez por visitante por día (vía localStorage) para no inflar:
   el primer acceso del día suma (POST), el resto solo lee (GET). */
function loadVisitCounter(){
  const wrap = document.getElementById('visitCounter');
  const num  = document.getElementById('visitCount');
  if (!wrap || !num || !CONFIG.reviewsWorkerUrl) return;
  const today = new Date().toISOString().slice(0, 10);
  const alreadyToday = store.get('lab_visit_day') === today;
  fetch(`${CONFIG.reviewsWorkerUrl}/api/visits`, { method: alreadyToday ? 'GET' : 'POST' })
    .then(r => r.json())
    .then(d => {
      if (!d || !d.ok || typeof d.total !== 'number') return;
      if (!alreadyToday) store.set('lab_visit_day', today);
      num.textContent = d.total.toLocaleString(lang === 'es' ? 'es-CO' : 'en-US');
      wrap.hidden = false;
    })
    .catch(() => { /* si el worker no responde, el contador queda oculto */ });
}

/* ============================================================
   LIGHTBOX
   ============================================================ */
let _lbPlace    = null;   // lugar activo
let _lbIdx      = 0;      // índice de foto actual
let _lbFocusPrev = null;  // elemento con foco antes de abrir (para restaurarlo)
let _lbTouchX   = 0;      // para swipe en móvil

/* La galería ocupa una entrada del historial para que el botón «Atrás» del
   celular la cierre en vez de sacar al visitante del sitio. `desdeHistorial`
   = esa entrada ya existe (volvió de la ficha): no se agrega otra. */
function openLightbox(placeId, photoIdx, desdeHistorial) {
  const p = PLACES.find(x => x.id === placeId);
  if (!p) return;
  _lbPlace     = p;
  _lbIdx       = photoIdx || 0;
  _lbFocusPrev = document.activeElement;
  if (!desdeHistorial) history.pushState({ lb: placeId, foto: _lbIdx }, '');
  _lbDestapadas.clear();   // el aviso vuelve a salir en cada visita al lugar
  paintLightbox();
  const lb = document.getElementById('lightbox');
  lb.removeAttribute('hidden');
  document.body.style.overflow = 'hidden';
  document.getElementById('lbClose').focus();
}

function closeLightbox() {
  _ocultarLightbox();
  if (history.state && history.state.lb) history.back();
}

window.addEventListener('popstate', e => {
  const lb = document.getElementById('lightbox');
  if (!lb) return;
  const abierto = !lb.hasAttribute('hidden');
  if (e.state && e.state.lb) { if (!abierto) openLightbox(e.state.lb, e.state.foto, true); }
  else if (abierto) _ocultarLightbox();
});

function _ocultarLightbox() {
  const lb = document.getElementById('lightbox');
  lb.setAttribute('hidden', '');
  document.body.style.overflow = '';
  _lbPlace = null;
  if (_lbFocusPrev) _lbFocusPrev.focus();
}

/* Índices de fotos con aviso que el visitante ya decidió ver. Se vacía
   cada vez que se abre el lightbox. */
let _lbDestapadas = new Set();

function lightboxNav(dir) {
  if (!_lbPlace) return;
  const total = (_lbPlace.fotos || []).length;
  if (total < 2) return;
  _lbIdx = (_lbIdx + dir + total) % total;
  if (history.state && history.state.lb) history.replaceState({ lb: _lbPlace.id, foto: _lbIdx }, '');
  paintLightbox();
}

function paintLightbox() {
  if (!_lbPlace) return;
  const p      = _lbPlace;
  const fotos  = p.fotos || [];
  const total  = fotos.length;
  const media  = document.getElementById('lbMedia');

  // ── Imagen o placeholder ──
  if (total > 0) {
    const aviso   = (p.fotosAviso || {})[_lbIdx];
    const tapada  = !!aviso && !_lbDestapadas.has(_lbIdx);
    // Con aviso sin destapar se pide la versión difuminada por Cloudinary:
    // así la imagen nítida ni siquiera se descarga.
    // `c_limit` NO ES OPCIONAL. Un `w_1600` a secas es `c_scale`, que ESTIRA:
    // de los 614 originales del sitio, 355 miden menos de 1.600 px de ancho
    // (las de WhatsApp «como foto» son 720x1280), y el peor caso —la-pena-03,
    // de 540 px— salía inflado casi al triple. Eso es lo que se veía borroso.
    // Con `c_limit` Cloudinary devuelve el original cuando ya es más chico.
    const tr      = tapada ? 'w_900,c_limit,e_blur:2000,f_auto,q_auto' : 'w_1600,c_limit,f_auto,q_auto';
    const url = cldUrl(fotos[_lbIdx], tr)
             || cldUrl(fotos[_lbIdx], 'w_1200,c_limit,f_auto,q_auto');
    if (url) {
      const img = new Image();
      img.id      = 'lbImg';
      img.className = 'loading';
      img.alt     = tapada ? t('lb_aviso_tit') : placeName(p);
      img.onload  = () => {
        img.classList.remove('loading');
        /* Primero la de 1.600, que abre rápido; luego, la de 2.400 para quien
           amplía. Solo si el original da para más (si no llegó a 1.600 es que
           no hay más) y si la conexión no es lenta ni pide ahorrar datos. */
        const red = navigator.connection || {};
        if (tapada || img.naturalWidth < 1600 || red.saveData || /2g|3g/.test(red.effectiveType || '')) return;
        const hd = new Image();
        hd.onload = () => { if (img.isConnected) { img.onload = null; img.src = hd.src; } };
        hd.src = cldUrl(fotos[_lbIdx], 'w_2400,c_limit,f_auto,q_auto:good');
      };
      img.src     = url;
      media.innerHTML = '';
      media.appendChild(img);
      if (tapada) {
        const capa = document.createElement('div');
        capa.className = 'lb-aviso';
        capa.innerHTML = '<strong>' + t('lb_aviso_tit') + '</strong>'
          + '<p>' + escHtml(aviso[lang] || aviso.es || '') + '</p>'
          + '<button type="button">' + t('lb_aviso_btn') + '</button>'
          + '<small>' + t('lb_aviso_pie') + '</small>';
        capa.querySelector('button').addEventListener('click', () => {
          _lbDestapadas.add(_lbIdx);
          paintLightbox();
        });
        media.appendChild(capa);
      }
    } else {
      // Public ID existe pero cloudName vacío → mostrar placeholder con aviso
      media.innerHTML = lbPlaceholder(p, true);
    }
  } else {
    // Sin fotos aún
    media.innerHTML = lbPlaceholder(p, false);
  }

  // ── Leyenda ── (por foto si existe fotosCap[idx]; si no, la recomendación del lugar)
  document.getElementById('lbTitle').textContent = placeName(p);
  const rec  = (p.recomendacion || p.rec || {})[lang] || '';
  const caps = p.fotosCap || null;
  const cap  = (caps && caps[_lbIdx]) ? (caps[_lbIdx][lang] || caps[_lbIdx].es || '') : '';
  document.getElementById('lbRec').textContent   = cap || rec;

  // ── Contador y nav ──
  const showNav = total > 1;
  document.getElementById('lbPrev').toggleAttribute('hidden', !showNav);
  document.getElementById('lbNext').toggleAttribute('hidden', !showNav);
  document.getElementById('lbCounter').textContent = showNav
    ? `${_lbIdx + 1} ${t('lb_of')} ${total}` : '';

  // ── Salida a la página del lugar ──
  // Se crea aquí y no en el HTML: así no depende de qué HTML tenga en caché.
  let ficha = document.getElementById('lbFicha');
  if (!ficha) {
    ficha = document.createElement('a');
    ficha.id = 'lbFicha';
    ficha.className = 'lb-ficha';
    document.querySelector('#lightbox .lb-caption').appendChild(ficha);
  }
  ficha.href = rutaFicha(p.id);
  ficha.textContent = t('lb_ficha') + ' →';
}

function lbPlaceholder(p, hasIds) {
  const cat   = p.categoria || p.cat || 'naturaleza';
  const msg   = hasIds
    ? `<p style="font-size:.82rem;opacity:.6">Configura CONFIG.cloudName<br>para ver las fotos</p>`
    : `<p>${t('lb_no_photo')}</p>`;
  return `<div class="lb-ph">
    ${IC.cam}
    <strong style="font-family:'Fraunces',serif;font-size:1.3rem;color:var(--cream)">${escHtml(placeName(p))}</strong>
    <span style="font-size:.8rem;letter-spacing:.1em;text-transform:uppercase;color:var(--gold-soft);font-weight:800">${t('fil_'+cat)}</span>
    ${msg}
  </div>`;
}

/* ── Teclado: Esc / flechas / focus trap ── */
document.addEventListener('keydown', e => {
  const lb = document.getElementById('lightbox');
  if (!lb || lb.hasAttribute('hidden')) return;
  if (e.key === 'Escape')     { closeLightbox(); return; }
  if (e.key === 'ArrowLeft')  { lightboxNav(-1); return; }
  if (e.key === 'ArrowRight') { lightboxNav(1);  return; }
  // Focus trap: tab cicla dentro del lightbox
  if (e.key === 'Tab') {
    const focusable = Array.from(lb.querySelectorAll('button:not([hidden]),a[href],[tabindex="0"]:not([hidden])'));
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }
});

/* ── Swipe en móvil ── */
(function(){
  const lb = document.getElementById('lightbox');
  if (!lb) return; // guarda si el SW sirvió HTML viejo sin el lightbox
  lb.addEventListener('touchstart', e => {
    _lbTouchX = e.touches[0].clientX;
  }, { passive: true });
  lb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - _lbTouchX;
    if (Math.abs(dx) > 50) lightboxNav(dx < 0 ? 1 : -1);
  }, { passive: true });
})();

/* ============================================================
   PDF DESCARGABLE — generado en el cliente con jsPDF
   ============================================================ */
function generatePDF() {
  const statusEl = document.getElementById('pdfStatus');
  if (statusEl) statusEl.textContent = t('pdf_generating');

  // Cargar jsPDF de forma diferida (no afecta la carga inicial)
  const loadJsPDF = new Promise((resolve, reject) => {
    if (window.jspdf) { resolve(window.jspdf.jsPDF); return; }
    const s = document.createElement('script');
    s.src = '/vendor/jspdf/jspdf.umd.min.js';  // auto-alojado (sin CDN externo)
    s.onload  = () => resolve(window.jspdf.jsPDF);
    s.onerror = reject;
    document.head.appendChild(s);
  });

  loadJsPDF.then(jsPDF => {
    const doc  = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W    = 210;  // A4 width mm
    const H    = 297;  // A4 height mm
    const ML   = 18;   // margin left
    const MR   = 18;   // margin right
    const CW   = W - ML - MR; // content width
    const FOREST  = [22, 53, 42];
    const CLAY    = [189, 93, 52];
    const GOLD    = [212, 162, 63];
    const CREAM   = [246, 239, 227];
    const INK     = [29, 26, 21];
    const INK_MUT = [106, 99, 87];

    const CAT_COLORS = {
      naturaleza:  [31, 74, 57],
      cultura:     [139, 58, 26],
      gastronomia: [122, 92, 30],
      hospedaje:   [26, 58, 92],
      comercio:    [138, 90, 156],
      servicios:   [61, 90, 128]
    };
    const CAT_LABELS_ES = { naturaleza:'Naturaleza', cultura:'Cultura', gastronomia:'Gastronomía', hospedaje:'Hospedaje', comercio:'Comercio', servicios:'Servicios' };
    const CAT_LABELS_EN = { naturaleza:'Nature', cultura:'Culture', gastronomia:'Food', hospedaje:'Lodging', comercio:'Shops', servicios:'Services' };
    const catLabel = (cat) => (lang === 'es' ? CAT_LABELS_ES : CAT_LABELS_EN)[cat] || cat;

    // ── Helpers ───────────────────────────────────────────────
    function setFont(style, size, color) {
      doc.setFont('helvetica', style);
      doc.setFontSize(size);
      if (color) doc.setTextColor(...color); else doc.setTextColor(...INK);
    }
    function fillRect(x, y, w, h, color) {
      doc.setFillColor(...color);
      doc.rect(x, y, w, h, 'F');
    }
    function addWrappedText(text, x, y, maxW, lineH) {
      const lines = doc.splitTextToSize(text, maxW);
      doc.text(lines, x, y);
      return y + lines.length * lineH;
    }

    // ── PORTADA ───────────────────────────────────────────────
    fillRect(0, 0, W, H, FOREST);
    // Banda dorada top
    fillRect(0, 0, W, 3, GOLD);
    // Triángulo/montaña decorativo
    doc.setFillColor(...[45, 97, 73]);
    doc.triangle(0, H, W/2, H*0.35, W, H, 'F');
    doc.setFillColor(...[31, 74, 57]);
    doc.triangle(0, H, W*0.3, H*0.5, W*0.6, H, 'F');

    // Títulos
    setFont('bold', 42, GOLD);
    doc.text('Labateca', W/2, 90, { align: 'center' });
    setFont('normal', 16, CREAM);
    doc.text(lang === 'es' ? 'Volcanes de Dios' : "God's Volcanoes", W/2, 102, { align: 'center' });
    // Línea decorativa
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.5);
    doc.line(ML + 30, 108, W - MR - 30, 108);
    // Subtítulo
    setFont('normal', 12, [200, 190, 175]);
    doc.text(
      lang === 'es' ? 'Guía turística completa · Norte de Santander, Colombia'
                    : 'Complete travel guide · Norte de Santander, Colombia',
      W/2, 116, { align: 'center' }
    );
    // Datos
    setFont('normal', 10, [160, 150, 135]);
    doc.text('1.566 m.s.n.m.  ·  ~20 °C  ·  ~113 km de Cúcuta', W/2, 128, { align: 'center' });
    // Fecha
    const fecha = new Date().toLocaleDateString(lang === 'es' ? 'es-CO' : 'en-US', { year:'numeric', month:'long' });
    setFont('normal', 9, [130, 120, 110]);
    doc.text(fecha, W/2, H - 20, { align: 'center' });
    doc.text(DIRECCION_SITIO, W/2, H - 14, { align: 'center' });

    // ── ORGANIZAR LUGARES POR CATEGORÍA ──────────────────────
    const cats = ['naturaleza', 'cultura', 'gastronomia', 'hospedaje', 'comercio', 'servicios'];
    const bycat = {};
    cats.forEach(c => { bycat[c] = PLACES.filter(p => (p.categoria || p.cat) === c); });

    let pageNum = 1;

    cats.forEach(cat => {
      const list = bycat[cat];
      if (!list.length) return;

      // ── PÁGINA DE CATEGORÍA ───────────────────────────────
      doc.addPage();
      pageNum++;
      const catColor = CAT_COLORS[cat] || FOREST;

      // Header de categoría
      fillRect(0, 0, W, 28, catColor);
      fillRect(0, 0, W, 2, GOLD);
      setFont('bold', 22, CREAM);
      doc.text(catLabel(cat).toUpperCase(), ML, 18);
      setFont('normal', 9, [200, 190, 175]);
      doc.text(`Labateca · ${list.length} ${lang === 'es' ? 'lugares' : 'places'}`, ML, 25);

      let y = 40;

      list.forEach((p, idx) => {
        const nombre  = (p.nombre || p.name || {})[lang] || p.id;
        const desc    = (p.desc || {})[lang] || '';
        const dist    = (p.dist || {})[lang] || '';
        const tiempo  = (p.tiempo || p.time || {})[lang] || '';
        const dific   = (p.dificultad || p.diff || {})[lang] || '';
        const como    = (p.comoLlegar || {})[lang] || '';
        const rec     = (p.recomendacion || p.rec || {})[lang] || '';

        // Estimar altura necesaria
        const descLines  = doc.splitTextToSize(desc, CW - 4).length;
        const comoLines  = como ? doc.splitTextToSize(como, CW - 4).length : 0;
        const recLines   = rec  ? doc.splitTextToSize(rec,  CW - 4).length : 0;
        const neededH    = 10 + descLines * 4.5 + (comoLines + recLines) * 4.5 + 22;

        // Salto de página si no cabe
        if (y + neededH > H - 20) {
          doc.addPage(); pageNum++;
          fillRect(0, 0, W, 12, catColor);
          fillRect(0, 0, W, 2, GOLD);
          setFont('bold', 9, CREAM);
          doc.text(catLabel(cat).toUpperCase() + ' (cont.)', ML, 9);
          y = 20;
        }

        // Borde izquierdo de color
        doc.setFillColor(...catColor);
        doc.rect(ML, y, 3, neededH - 4, 'F');

        // Número
        setFont('bold', 8, catColor);
        doc.text(String(idx + 1).padStart(2, '0'), ML + 6, y + 6);

        // Nombre
        setFont('bold', 13, INK);
        doc.text(nombre, ML + 16, y + 6);

        // Chips: dist · tiempo · dific
        let cx = ML + 16;
        const chips = [dist, tiempo, dific].filter(Boolean);
        setFont('normal', 7.5, INK_MUT);
        if (chips.length) {
          y += 10;
          doc.text(chips.join('  ·  '), ML + 16, y);
          y += 6;
        } else {
          y += 10;
        }

        // Descripción
        if (desc) {
          setFont('normal', 9, INK);
          y = addWrappedText(desc, ML + 16, y, CW - 16, 4.5);
          y += 2;
        }

        // Cómo llegar
        if (como) {
          setFont('bold', 8, catColor);
          doc.text(lang === 'es' ? 'Cómo llegar:' : 'How to get there:', ML + 16, y);
          y += 4.5;
          setFont('normal', 8.5, INK_MUT);
          y = addWrappedText(como, ML + 16, y, CW - 16, 4.2);
          y += 1;
        }

        // Recomendación
        if (rec) {
          setFont('bold', 8, GOLD.map(v => Math.max(0, v - 30)));
          doc.text(lang === 'es' ? 'Consejo:' : 'Tip:', ML + 16, y);
          y += 4.5;
          setFont('normal', 8.5, INK_MUT);
          y = addWrappedText(rec, ML + 16, y, CW - 16, 4.2);
          y += 1;
        }

        // Separador
        doc.setDrawColor(...[220, 215, 205]);
        doc.setLineWidth(0.3);
        doc.line(ML + 4, y + 1, W - MR, y + 1);
        y += 7;
      });
    });

    // ── PIE EN TODAS LAS PÁGINAS ──────────────────────────────
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      if (i > 1) { // no en portada
        fillRect(0, H - 10, W, 10, FOREST);
        setFont('normal', 7, [180, 170, 155]);
        doc.text('Labateca · Volcanes de Dios · ' + DIRECCION_SITIO, ML, H - 4);
        doc.text(`${i} / ${total}`, W - MR, H - 4, { align: 'right' });
      }
    }

    // ── GUARDAR ────────────────────────────────────────────────
    const filename = `Labateca-Guia-${lang.toUpperCase()}-${new Date().getFullYear()}.pdf`;
    doc.save(filename);

    if (statusEl) statusEl.textContent = t('pdf_done');
    setTimeout(() => { if (statusEl) statusEl.textContent = t('pdf_sub'); }, 4000);
  }).catch(err => {
    console.error('jsPDF no cargó:', err);
    if (statusEl) statusEl.textContent = lang === 'es' ? 'Error al generar el PDF. Intenta de nuevo.' : 'PDF generation failed. Please try again.';
  });
}

/* ============================================================
   EXPLORA CON IA — buscador conversacional del inicio
   Reutiliza el mismo Worker del chat, pero muestra la respuesta
   en línea (grande) y sugiere lugares mencionados + acciones.
   ============================================================ */
/* Quita tildes y baja a minúsculas para comparar sin acentos. */
function _norm(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,''); }

/* Palabras que salen en casi todas las fichas ("labateca" está en 58 de 66):
   si puntúan, todo el mundo empata y el ranking deja de distinguir. */
const _STOP = new Set([
  'labateca','casco','urbano','pueblo','municipio','norte','santander','colombia',
  'todos','todas','dias','dia','lugar','lugares','sitio','sitios','local','locales',
  'donde','puedo','podemos','hay','tiene','tienen','cerca','cerquita','quiero','necesito',
  'busco','buscar','como','para','por','con','del','las','los','una','uno','que','cual',
  'cuales','esta','este','esa','ese','mas','muy','bien','mejor','favor','tambien',
  'atencion','contacto','whatsapp','ideal','encuentras','ofrece','servicio','servicios'
]);

/* Lo que escribe un visitante → las palabras que de verdad están en las fichas.
   Sin esto, "córtame el pelo" no encuentra la barbería (su ficha dice "cabello"). */
const _SYN = {
  pelo:['cabello','barberia','barber','corte'], peluqueria:['barberia','barber','cabello','belleza'],
  peluqueria2:['barberia'], barbero:['barberia','barber','cabello'], cortarme:['corte','cabello','barberia'],
  cortar:['corte','cabello','barberia'], manicure:['unas','belleza'], manicurista:['unas','belleza'],
  farmacia:['drogueria','medicamentos'], droga:['drogueria','medicamentos'], drogas:['drogueria','medicamentos'],
  remedio:['medicamentos','drogueria'], remedios:['medicamentos','drogueria'], medicina:['medicamentos','drogueria'],
  medicinas:['medicamentos','drogueria'], medico:['drogueria','salud','naturista'], enfermo:['drogueria','medicamentos'],
  pastillas:['medicamentos','drogueria'],
  dormir:['hospedaje','habitaciones','posada'], hotel:['hospedaje','habitaciones','posada'],
  alojamiento:['hospedaje','habitaciones'], hospedarme:['hospedaje','habitaciones'], noche:['hospedaje','bar'],
  comer:['restaurante','comida','almuerzo','cafeteria'], hambre:['restaurante','comida','almuerzo'],
  almorzar:['almuerzo','restaurante','comida'], desayunar:['desayuno','cafeteria','panaderia'],
  cenar:['cena','restaurante','comida'], hamburguesa:['hamburguesas'], hamburguesas:['hamburguesas'],
  tinto:['cafe','cafeteria'], pan:['panaderia','pan'],
  trago:['bar','cerveza','estadero'], rumba:['bar','estadero','billar'], fiesta:['bar','estadero','billar'],
  tomar:['bar','cerveza','bebidas'], cerveza:['cerveza','bar','estadero'],
  mercado:['supermercado','viveres','tienda','granero'], compras:['tienda','supermercado','comercio'],
  verduras:['verduras','frutas'],
  plata:['banco','corresponsal','cajero'], efectivo:['cajero','banco','corresponsal'],
  retiro:['cajero','banco','corresponsal'], retirar:['cajero','banco','corresponsal'],
  banco:['banco','corresponsal','cajero'], giro:['giros','supergiros','corresponsal'],
  celular:['recargas','claro','sim'], recarga:['recargas','claro'], internet:['internet','recargas'],
  wifi:['internet'], sim:['sim','claro','recargas'],
  moto:['motos','taller','repuestos'], llanta:['llantas','taller','motos'], mecanico:['taller','mecanica','motos'],
  taller:['taller','mecanica'], herramientas:['ferreteria','herramientas'],
  ropa:['ropa','vestuario'], zapatos:['ropa','calzado'], regalo:['detalles','regalos','variedades'],
  cuaderno:['papeleria','utiles'], utiles:['papeleria','utiles','escolares'], papeleria:['papeleria','utiles'],
  mascota:['veterinario','agropecuario','concentrados'], veterinario:['veterinario','agropecuario'],
  cascada:['cascada','salto','quebrada'], caminar:['sendero','caminata','mirador'],
  paisaje:['mirador','vista','paramo'], nadar:['balneario','quebrada','rio'],
  /* Habla de la región: la gente no dice "cortarme el cabello", dice "tusarme". */
  tusar:['cabello','barberia','corte'], tusarme:['cabello','barberia','corte'],
  tuso:['cabello','barberia','corte'], motilar:['cabello','barberia','corte'],
  rumbear:['bar','estadero','billar','cerveza'], rumbiar:['bar','estadero','billar'],
  parranda:['bar','estadero','billar'], frias:['cerveza','bar','estadero'],
  pola:['cerveza','bar','estadero'], polas:['cerveza','bar','estadero'],
  guaro:['bar','estadero','licor'], banar:['balneario','quebrada','rio','charco'],
  banarme:['balneario','quebrada','rio'], charco:['balneario','quebrada','rio'],
  onces:['panaderia','pan','cafeteria'], algo:['panaderia','cafeteria','pan'],
  corrientazo:['almuerzo','restaurante','comida'], sancocho:['almuerzo','restaurante','comida'],
  mercar:['supermercado','viveres','tienda','granero'], revuelto:['verduras','frutas'],
  granero:['granero','viveres','tienda'], miscelanea:['variedades','papeleria'],
  minutos:['recargas','claro'], pieza:['hospedaje','habitaciones'],
  residencia:['hospedaje','habitaciones','posada'], pinchar:['llantas','taller','motos'],
  pincho:['llantas','taller','motos'], vulcanizadora:['llantas','taller','motos'],
  /* Inglés: las fichas en inglés dicen "lodging", no "sleep". */
  sleep:['lodging','rooms','stay','guesthouse'], stay:['lodging','rooms','guesthouse'],
  hotel_en:['lodging','rooms'], eat:['restaurant','food','lunch','grill'],
  food:['restaurant','food','meals'], lunch:['lunch','restaurant','meals'],
  dinner:['restaurant','food','burgers'], breakfast:['breakfast','bakery','cafe'],
  haircut:['barber','barbershop','hair'], barber:['barber','barbershop','hair'],
  hair:['barber','barbershop','hair'], pharmacy:['pharmacy','medicines','drugstore'],
  drugstore:['pharmacy','medicines'], medicine:['medicines','pharmacy'],
  cash:['bank','atm','correspondent'], money:['bank','atm','correspondent'],
  withdraw:['atm','bank','correspondent'], groceries:['groceries','store','minimarket'],
  grocery:['groceries','store','minimarket'], market:['market','store','groceries'],
  beer:['beer','bar','drinks'], drink:['bar','drinks','beer'],
  coffee:['coffee','cafe'], bread:['bakery','bread'], bakery:['bakery','bread'],
  clothes:['clothing','clothes','store'], clothing:['clothing','clothes'],
  swim:['swimming','river','pool'], hike:['trail','hiking','viewpoint','walk'],
  waterfall:['waterfall'], motorcycle:['motorcycle','workshop','repair'],
  tire:['tires','workshop','motorcycle'], phone:['top-up','recharge','claro']
};

/* La jerga local ("me tuso", "unas frías") el modelo no la entiende, aunque el
   lugar correcto le llegue de primero: probado, respondía con datos del pueblo.
   Le añadimos los términos equivalentes como pista. No cambia la pregunta del
   visitante ni inventa nada: solo traduce su modismo a las palabras de la ficha. */
function _hint(question){
  const crudas = _norm(question).match(/[a-z0-9]{3,}/g) || [];
  const t = [];
  crudas.forEach(w=>{
    if(_STOP.has(w)) return;
    const s = _syn(w);
    if(s) s.forEach(x=>{ if(t.indexOf(x) === -1) t.push(x); });
  });
  if(!t.length) return question;
  return question + (lang === 'es'
    ? '\n(el visitante busca: ' + t.slice(0,6).join(', ') + ')'
    : '\n(the visitor is looking for: ' + t.slice(0,6).join(', ') + ')');
}

/* Busca sinónimos tolerando variantes ("rumba"/"rumbear", "tusar"/"tusarme"). */
function _syn(w){
  if(_SYN[w]) return _SYN[w];
  for(const k in _SYN){
    if(k.length >= 5 && w.length >= 5 && (w.indexOf(k.slice(0,5)) === 0 || k.indexOf(w.slice(0,5)) === 0)) return _SYN[k];
  }
  return null;
}

/* Recorta sin partir palabras: el worker corta en seco a 300 caracteres. */
function _clip(s, n){
  s = String(s||'').trim();
  if(s.length <= n) return s;
  const cut = s.slice(0, n);
  const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf(', '), cut.lastIndexOf(' '));
  return (i > n*0.6 ? cut.slice(0, i+1) : cut).trim() + '…';
}

/* El worker SOLO lee nombre, desc, dist, comoLlegar y recomendacion — el horario
   y el teléfono viven en otros campos y nunca le llegaban al modelo (por eso
   respondía "no tengo el horario" teniéndolo cargado). Aquí los metemos al
   principio de "recomendacion", que sí viaja, sin tener que tocar el worker. */
/* "Todos los días" es obvio para una persona, no para el modelo: al preguntarle
   "¿abre los domingos?" respondía que no sabía. Se lo dejamos explícito. */
function _horaClara(p){
  return ((p.tiempo || {})[lang] || '')
    .replace(/todos los d[ií]as/i, 'Todos los días (lunes a domingo, incluye sábado y domingo)')
    .replace(/every day/i, 'Every day (Monday to Sunday, including Saturday and Sunday)');
}

function _forAI(p){
  const rec  = (p.recomendacion || p.rec || {})[lang] || '';
  // "Todos los días" es obvio para una persona, no para el modelo: al preguntarle
  // "¿abre los domingos?" respondía que no sabía. Se lo dejamos explícito.
  const hora = _horaClara(p);
  /* Y el estado de AHORA, si horario.js está cargado: «¿qué hay abierto?» es
     la pregunta más común y el modelo no sabe qué hora es en Labateca. */
  const est  = typeof hrEstado === 'function' ? hrEstado(p.horas) : null;
  const ya   = est ? (lang==='es' ? 'Ahora: ' : 'Right now: ') + hrEtiqueta(est, lang).txt + '. ' : '';
  const tel  = p.telefono ? String(p.telefono).replace(/^57/, '') : '';
  const cab  = (hora ? (lang==='es' ? 'Horario: ' : 'Hours: ') + hora + ' ' : '')
             + ya
             + (tel  ? 'WhatsApp: ' + tel + '. ' : '');
  const o = Object.assign({}, p);
  o.desc = Object.assign({}, p.desc || {});
  o.desc[lang] = _clip((p.desc || {})[lang] || '', 295);
  o.recomendacion = Object.assign({}, p.recomendacion || {});
  o.recomendacion[lang] = _clip(cab + rec, 295);
  return o;
}

/* Surtido variado: una vuelta por cada categoría, para que ante una pregunta
   general ("¿qué puedo hacer?") la IA vea de todo y no solo el inicio del archivo. */
function _variado(n){
  const porCat = {};
  PLACES.forEach(p=>{ const c = p.categoria || p.cat || 'otros'; (porCat[c] = porCat[c] || []).push(p); });
  const cats = Object.keys(porCat), out = [];
  for(let r = 0; out.length < n && r < PLACES.length; r++){
    let puso = false;
    for(const c of cats){
      const p = porCat[c][r];
      if(p){ out.push(p); puso = true; if(out.length >= n) break; }
    }
    if(!puso) break;
  }
  return out;
}

/* ── CONTEXTO QUE VIAJA A LA IA ─────────────────────────────────────
   Antes viajaban 30 lugares completos y el resto quedaba INVISIBLE para el
   asistente: preguntar "¿dónde hay bares?" (en plural) dejaba fuera al bar
   principal del pueblo, porque "bares" no aparece dentro de "bar". Ahora
   viajan TODOS los lugares, en dos niveles:

     · compacto  → nombre [categoría] | horario | teléfono      (~90 chars)
     · detallado → la ficha entera, podada                      (~580 chars)

   El presupuesto de caracteres es FIJO, así que al crecer el directorio baja
   sola la cantidad de fichas detalladas: nunca se desborda el modelo. Y como
   el ranking sigue leyendo la ficha COMPLETA aquí en el navegador, el lugar
   por el que preguntan siempre asciende a detallado. */

/* ~8.800 tokens. Subido de 18.000 a 30.000 el 24 ago 2026, con 88 lugares.

   Los 18.000 originales se fijaron cuando el sitio tenía 30 lugares y ahí
   sobraban; con 88 el piso llegó a 16.679 y solo UNA ficha alcanzaba a subir
   a detalle. Se notaba: a «arma un plan de dos días» el asistente mandaba al
   visitante al Centro de Salud y a desayunar a una papelería, porque de la
   línea compacta solo sabe el nombre y la categoría.

   El límite NO es del modelo: llama-3.1-8b-instruct-fast tiene una ventana de
   128.000 tokens y nuestro directorio entero, con todas las fichas en detalle,
   son 16.910 tokens — el 13 % de la ventana. Se acaban los datos antes que el
   contexto. Lo que sí cuesta es lo que sube el visitante desde el celular
   (22,8 → 37,1 KB por pregunta) y la cuota diaria gratis de Cloudflare.

   30.000 es donde se satura la calidad: medido, con 30.000 el plan de dos días
   sale limpio y con 57.494 (todo en detalle) no sale mejor, solo pesa el doble.
   Deja ~30 fichas en detalle y aguanta bastante más de 100 lugares. */
const CTX_PRESUPUESTO = 30000;

/* "bares" no aparece dentro de "bar", ni "tiendas" dentro de "tienda": el
   buscador compara texto literal. Y la gente escribe en plural justo cuando
   explora ("¿qué restaurantes hay?"). Devuelve la raíz para poder emparejar. */
function _singular(w){
  const r = [];
  if(w.length >= 5 && /es$/.test(w)) r.push(w.slice(0, -2));   // bares -> bar
  if(w.length >= 4 && /s$/.test(w))  r.push(w.slice(0, -1));   // tiendas -> tienda
  return r.filter(x => x.length >= 3);
}

/* Ordena TODOS los lugares por relevancia a la pregunta (sin recortar). */
function _ranking(question){
  const crudas = _norm(question).match(/[a-z0-9]{3,}/g) || [];
  const words = [];
  const meter = x => { const nn = _norm(x); if(nn && !words.includes(nn)) words.push(nn); };
  crudas.forEach(w=>{
    if(_STOP.has(w)) return;
    // la palabra, su raíz singular, y los sinónimos de ambas
    [w].concat(_singular(w)).forEach(base=>{
      meter(base);
      (_syn(base) || []).forEach(meter);
    });
  });
  if(!words.length) return _variado(PLACES.length);

  const scored = PLACES.map((p, i)=>{
    const nom    = _norm(placeName(p));
    const cat    = _norm(p.categoria || p.cat || '');
    const cuerpo = _norm(((p.desc||{})[lang]||'') + ' ' + ((p.recomendacion||{})[lang]||''));
    let sc = 0;
    for(const w of words){
      if(nom.includes(w))         sc += 3;   // el nombre pesa más que todo
      else if(cat.includes(w))    sc += 2;
      else if(cuerpo.includes(w)) sc += 1;
    }
    // A igual relevancia, primero la ficha con foto y teléfono (no la más antigua).
    if(sc){ if((p.fotos||[]).length) sc += 0.5; if(p.telefono) sc += 0.25; }
    return { p, s:sc, i };
  });

  const hit = scored.filter(x=>x.s > 0).sort((a,b)=> b.s - a.s || a.i - b.i).map(x=>x.p);
  if(!hit.length) return _variado(PLACES.length);
  // Los que no puntuaron igual viajan (compactos), repartidos por categoría.
  return hit.concat(_variado(PLACES.length).filter(p => hit.indexOf(p) === -1));
}

/* Ficha completa, podada. Dos podas distintas:
   · de contenido → "En el casco urbano" se repite 49 veces en el directorio y
     la guía maestra ya lo dice una sola vez;
   · de transporte → antes viajaban también fotos, coordenadas y pies de foto,
     que el worker ni lee. Con 66 lugares eso eran 48 KB de subida por pregunta,
     y buena parte de los visitantes están en red móvil de montaña. */
function _detalle(p){
  const f    = _forAI(p);                       // recorta textos e inyecta horario/WhatsApp
  const como = (p.comoLlegar || {})[lang] || '';
  return {
    id:            p.id,
    nombre:        _soloL(p.nombre),
    desc:          _soloL(f.desc),
    recomendacion: _soloL(f.recomendacion),
    tiempo:        _soloL(p.tiempo),
    telefono:      p.telefono,
    comoLlegar:    /casco urbano/i.test(como) ? {} : _soloL(p.comoLlegar)  // solo si sale del pueblo
  };
}

/* Cada texto viene en español e inglés, pero la consulta usa uno solo:
   mandar los dos duplica los kilobytes que sube el visitante. */
function _soloL(m){ const o = {}; o[lang] = (m || {})[lang] || ''; return o; }

/* Lo mínimo para que el lugar EXISTA para el modelo y pueda nombrarlo.

   Ojo con el horario: aquí va CRUDO, sin la aclaración de _horaClara. Esa
   coletilla —«(lunes a domingo, incluye sábado y domingo)»— son 43 caracteres
   repetidos en cada uno de los ~43 lugares que dicen «Todos los días»: 1.848
   caracteres de presupuesto gastados en explicar cuarenta y tres veces algo
   que las instrucciones del worker ya dicen UNA vez («Si un lugar dice
   "Todos los días", eso incluye sábados y domingos»). En la ficha detallada
   sí se conserva, que son pocas y ahí no pesa. */
function _compacto(p){
  const o = { id:p.id, nombre:_soloL(p.nombre), telefono:p.telefono, desc:{}, tiempo:{} };
  o.desc[lang]   = '[' + (p.categoria || p.cat || '') + ']';
  o.tiempo[lang] = (p.tiempo || {})[lang] || '';
  return o;
}

/* Cuánto ocupará en el prompt la línea que el worker arma con este objeto.
   Calca su formato exacto —etiquetas incluidas—, porque estimarlo por lo bajo
   hacía que el paquete se pasara del presupuesto. */
function _peso(o){
  const g   = f => ((o[f] || {})[lang] || '').length;
  const rec = (o.recomendacion || {})[lang] || '';
  const tel = String(o.telefono || '').replace(/[^0-9]/g, '').length;
  let n = 4 + g('nombre') + g('desc');                                  // '• ' + nombre + ': '
  if(g('tiempo') && !/horario:/i.test(rec))  n += g('tiempo') + 11;     // ' Horario: X.'
  if(tel         && !/whatsapp:/i.test(rec)) n += tel + 12;             // ' WhatsApp: Y.'
  if(g('dist'))       n += g('dist') + 12;
  if(g('comoLlegar')) n += g('comoLlegar') + 15;
  if(rec)             n += rec.length + 6;                              // ' Tip: '
  return n;
}

/* Arma el paquete: todos compactos, y asciende a detallados los más relevantes
   hasta agotar el presupuesto. Van ordenados por relevancia, así que si el
   worker todavía recorta, los que sobreviven son justamente los que importan. */
function _contexto(question){
  const orden     = _ranking(question);
  const compactos = orden.map(_compacto);
  const salida    = compactos.slice();
  let usado = compactos.reduce((a,o)=> a + _peso(o), 0)
            + (GUIA[lang] || '').length
            + 1000;                                    // instrucciones fijas del worker

  for(let k = 0; k < orden.length; k++){
    const det   = _detalle(orden[k]);
    const extra = _peso(det) - _peso(compactos[k]);
    if(usado + extra > CTX_PRESUPUESTO) break;
    salida[k] = det;
    usado += extra;
  }
  return salida;
}

async function heroAsk(preset){
  const inp = document.getElementById('exInput');
  const q = String(preset || (inp ? inp.value : '')).trim();
  if(!q) return;
  if(inp){ if(preset) inp.value = preset; }
  const ans = document.getElementById('exAnswer');
  if(!ans) return;
  ans.hidden = false;
  ans.innerHTML = `<div class="ex-loading"><span></span><span></span><span></span></div>`;
  ans.scrollIntoView({behavior:'smooth', block:'nearest'});
  try{
    const resp = await fetch(CONFIG.chatWorkerUrl, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ question:_hint(q), lang:lang, places:_contexto(q), guia:(GUIA[lang]||'') })
    });
    const data = await resp.json();
    if(!(data.ok && data.answer)) throw new Error(data.error || 'no-answer');
    // escHtml: la respuesta del modelo se pinta como texto (nunca como HTML)
    ans.innerHTML = `<div class="ex-a">${escHtml(data.answer)}</div>`
      + _exMatchPlaces(data.answer + ' ' + q)
      + _exActions();
  }catch(err){
    const wa = buildWaLink(q);
    ans.innerHTML = `<div class="ex-a">${t('chat_error').replace('{{wa}}', wa)}</div>` + _exActions();
  }
}

/* Detecta lugares nombrados en la respuesta/pregunta y los ofrece como accesos
   directos a "cómo llegar" (Google Maps). Sin coincidencias → nada. */
function _exMatchPlaces(text){
  const low = ' ' + String(text).toLowerCase() + ' ';
  const seen = new Set();
  const hits = [];
  for(const p of PLACES){
    const n = placeName(p).toLowerCase();
    if(n.length > 3 && !seen.has(p.id) && low.includes(n)){
      seen.add(p.id); hits.push(p);
      if(hits.length >= 4) break;
    }
  }
  if(!hits.length) return '';
  return `<div class="ex-places">` + hits.map(p=>{
    const dest = p.trailhead ? `${p.trailhead.lat},${p.trailhead.lng}` : `${p.lat},${p.lng}`;
    // sin coordenada no se ofrece enlace al mapa, solo el nombre
    if(/undefined|null/.test(dest)) return `<span class="ex-place">${IC.pin}${escHtml(placeName(p))}</span>`;
    const g = `https://www.google.com/maps/search/?api=1&query=${dest}`;
    return `<a class="ex-place" href="${g}" target="_blank" rel="noopener noreferrer">${IC.pin}${escHtml(placeName(p))}</a>`;
  }).join('') + `</div>`;
}

function _exActions(){
  return `<div class="ex-actions">
    <a class="ex-act" href="/lugares.html">${t('ex_all')}</a>
    <a class="ex-act ghost" href="#mapa">${t('ex_map')}</a>
  </div>`;
}

/* ============================================================
   CHAT IA FLOTANTE
   ============================================================ */
let _chatOpen = false;

function toggleChat(open) {
  _chatOpen = (open !== undefined) ? !!open : !_chatOpen;
  const panel = document.getElementById('chat-panel');
  if (!panel) return;
  panel.classList.toggle('open', _chatOpen);
  panel.setAttribute('aria-hidden', String(!_chatOpen));
  if (_chatOpen) {
    setTimeout(() => { const inp = document.getElementById('chatInput'); if(inp) inp.focus(); }, 150);
  }
}

function _chatAddMsg(text, role, isHTML) {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return null;
  const div = document.createElement('div');
  div.className = 'chat-msg ' + role;
  if (isHTML) div.innerHTML = text; else div.textContent = text;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

function _chatTyping() {
  const msgs = document.getElementById('chatMessages');
  if (!msgs) return null;
  const div = document.createElement('div');
  div.className = 'chat-msg typing';
  div.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
  return div;
}

function sendSuggestion(btn) {
  const inp = document.getElementById('chatInput');
  if (inp) inp.value = btn.textContent;
  const sugs = document.getElementById('chatSuggestions');
  if (sugs) sugs.style.display = 'none';
  sendChat();
}

async function sendChat() {
  const inp  = document.getElementById('chatInput');
  const send = document.getElementById('chatSend');
  const q    = inp ? inp.value.trim() : '';
  if (!q) return;

  // Reset input
  if (inp)  { inp.value = ''; inp.style.height = 'auto'; }
  if (send) send.disabled = true;
  const sugs = document.getElementById('chatSuggestions');
  if (sugs) sugs.style.display = 'none';

  _chatAddMsg(q, 'user', false);
  const typing = _chatTyping();

  try {
    const resp = await fetch(CONFIG.chatWorkerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: _hint(q), lang: lang, places: _contexto(q), guia: (GUIA[lang]||'') })
    });
    const data = await resp.json();
    if (typing) typing.remove();
    if (data.ok && data.answer) {
      _chatAddMsg(data.answer, 'ai', false);
    } else {
      throw new Error(data.error || 'Sin respuesta');
    }
  } catch(err) {
    if (typing) typing.remove();
    const wa  = buildWaLink(q);
    const key = lang === 'es' ? 'chat_error' : 'chat_error';
    const msg = t(key).replace('{{wa}}', wa);
    _chatAddMsg(msg, 'ai', true);
  }

  if (send) send.disabled = false;
  if (inp)  inp.focus();
}

/* ============================================================
   NAV: scroll, menú móvil, reveal
   ============================================================ */
function toggleMenu(){
  const links=document.getElementById("navLinks");
  // Solo cuatro paginas traen el div del fondo; en las demas era null y
  // toggleMenu reventaba justo antes de actualizar aria-expanded.
  const overlay=document.getElementById("navOverlay");
  const open=links.classList.toggle("open");
  if(overlay) overlay.classList.toggle("open",open);
  const burger=document.getElementById("hamburger");
  if(burger) burger.setAttribute("aria-expanded",open?"true":"false");
  // Al abrir, llevar el foco al primer enlace; al cerrar, devolverlo a la hamburguesa
  if(open){ const a=links.querySelector("a"); if(a) setTimeout(()=>a.focus(),50); }
  else if(burger){ burger.focus(); }
}
document.querySelectorAll(".nav-links a").forEach(a=>a.addEventListener("click",()=>{
  const links=document.getElementById("navLinks");
  const overlay=document.getElementById("navOverlay");
  if(links) links.classList.remove("open");
  if(overlay) overlay.classList.remove("open");
}));

window.addEventListener("scroll",()=>{
  document.getElementById("header").classList.toggle("scrolled",window.scrollY>40);
});

const io=new IntersectionObserver((entries)=>{
  entries.forEach(en=>{ if(en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target);} });
},{threshold:.12});

/* ============================================================
   INIT
   ============================================================ */
function init(){
  _leerVuelta();
  // 0. Abrir SIEMPRE arriba (en el hero), salvo que la URL pida un lugar concreto.
  //    Evita que el navegador o una app instalada (PWA) restaure el scroll anterior
  //    o que algún recurso (mapa/imágenes) arrastre la página hacia abajo al cargar.
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const _wantsLugar = new URLSearchParams(location.search).get('lugar');
    const _wantsMapa  = new URLSearchParams(location.search).get('mapa');
    const _wantsGaleria = history.state && history.state.lb;
    if (!_wantsLugar && !_wantsMapa && !_wantsGaleria && !_volverA && !location.hash) {
      window.scrollTo(0, 0);
      // Re-afirmar el tope tras el primer pintado y tras cargar recursos (imágenes/
      // fuentes) que pudieran haber arrastrado la página hacia abajo. {once} evita
      // interferir con el scroll posterior del usuario (p. ej. al bajar al mapa).
      requestAnimationFrame(() => window.scrollTo(0, 0));
      window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
    }
  } catch(e) { /* no romper el arranque */ }

  // 1. Cargar idioma: primero ?lang= en la URL, luego lo guardado
  //    Las paginas en ingles (/en/place/... y /en/category/...) mandan a
  //    la guia con /?lang=en. Sin esto el enlace no hacia nada y el
  //    visitante que venia leyendo en ingles caia en la portada en
  //    espanol. Se guarda para que el resto de la visita siga igual.
  const _urlLang = new URLSearchParams(location.search).get("lang");
  if (_urlLang === "es" || _urlLang === "en") store.set("lab_lang", _urlLang);
  lang = store.get("lab_lang") || "es";
  const _es = document.getElementById("langEs"), _en = document.getElementById("langEn");
  if(_es) _es.classList.toggle("active",lang==="es");
  if(_en) _en.classList.toggle("active",lang==="en");
  const _yr = document.getElementById("year");
  if(_yr) _yr.textContent=new Date().getFullYear();
  applyI18n();

  // 2. Render inicial — cada función en try individual para que un error no detenga todo
  try { renderFilters(); } catch(e) { console.warn('renderFilters',e); }
  try { renderPlaces();  } catch(e) { console.warn('renderPlaces',e);  }
  try { renderGallery(); } catch(e) { console.warn('renderGallery',e); }
  try { renderDrawer();  } catch(e) { console.warn('renderDrawer',e);  }
  try { updateBadges();  } catch(e) { console.warn('updateBadges',e);  }
  try { wireLinks();     } catch(e) { console.warn('wireLinks',e);     }
  try { initBuscador(); } catch(e) { console.warn('initBuscador',e); }
  try { marcarSoloES(); enrutarGemelas();     } catch(e) { console.warn('marcarSoloES',e);  }
  try { initVideos();    } catch(e) { console.warn('initVideos',e);    }
  try { initYouTube();   } catch(e) { console.warn('initYouTube',e);   }
  try { loadVisitCounter(); } catch(e) { console.warn('loadVisitCounter',e); }
  try { loadWeather();   } catch(e) { console.warn('loadWeather',e);   }
  // Mapa real = iframe de Google My Maps. Se carga SOLO cuando la sección del mapa
  // entra en pantalla. Así el iframe no roba el foco al abrir la página (evita que la
  // página baje sola hasta el mapa). Leaflet solo lo usa el mapa ilustrado.
  try {
    const gmf=document.getElementById('gmapsFrame'), mapaSec=document.getElementById('mapa');
    const loadGmaps=()=>{ if(gmf && !gmf.src && gmf.dataset.src){ gmf.src=gmf.dataset.src; } };
    if(gmf && mapaSec && 'IntersectionObserver' in window){
      const mo=new IntersectionObserver((ents,obs)=>{
        if(ents.some(x=>x.isIntersecting)){ obs.disconnect(); loadGmaps(); }
      },{rootMargin:'200px'});
      mo.observe(mapaSec);
    } else { loadGmaps(); }
  } catch(e){ console.warn('gmaps defer',e); }
  try { loadEventos();   } catch(e) { console.warn('loadEventos',e);   }
  try { loadGuias();     } catch(e) { console.warn('loadGuias',e);     }

  // Activar animaciones de scroll (progressive enhancement):
  // primero el contenido está visible (sin .js-anim),
  // luego activamos las animaciones para las secciones debajo del fold
  setTimeout(() => {
    document.documentElement.classList.add('js-anim');
    document.querySelectorAll(".reveal").forEach(el => io.observe(el));
  }, 200);

  // Fallback: garantiza que ningún elemento .reveal quede invisible si IntersectionObserver falla
  setTimeout(()=>{ document.querySelectorAll('.reveal:not(.in)').forEach(el=>el.classList.add('in')); }, 3500);

  // 3. Cargar datos JSON en paralelo (no bloquea el render inicial)
  fetch('/data/places.json')
    .then(r => r.json())
    .then(json => {
      PLACES = Array.isArray(json.lugares) ? json.lugares : [];
      renderFilters(); renderPlaces(); renderGallery();
      try { paintMapMarkers(); } catch(e) { console.warn('paintMapMarkers', e); }
      // Después de cargar los lugares, verificar si hay ?lugar= en la URL
      _checkLugarParam();
      _hrArrancar();   // «abierto / cerrado» se refresca solo cada minuto
    })
    .catch(e => console.warn('[Labateca] places.json:', e.message));

  // 4. Guía maestra del municipio (contexto para la IA, en paralelo)
  fetch('/data/guia.json')
    .then(r => r.json())
    .then(j => { GUIA = { es: j.es || '', en: j.en || '' }; })
    .catch(e => console.warn('[Labateca] guia.json:', e.message));

  // 5. Cargar rutas temáticas (también en paralelo)
  loadRutas();
}

/* ── ?mapa=ID: lleva al mapa ilustrado con ese punto abierto ── */
function _abrirMapaEn(id) {
  const sec = document.getElementById('map-ilustrado');
  const p = id && PLACES.find(x => x.id === id);
  if (!sec || !p || typeof p.mapaX !== 'number' || p.mapaFuera) return false;
  _mapaFoco = id;
  switchMap('ilustrado');
  _irA(() => sec.getBoundingClientRect().top + scrollY - (innerHeight - sec.offsetHeight) / 2);
  return true;
}

/* Salta a una altura, sin animación: el mapa está a 9.000 px del inicio en un
   celular. Las rutas y los eventos llegan después y empujan todo hacia abajo,
   así que se corrige cada vez que la página crece, hasta que el visitante toca
   algo o pasan 8 segundos. */
function _irA(altura) {
  const gestos = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  let alto = 0;
  // Con reloj y no con ResizeObserver: ese no avisa en una pestaña de fondo.
  const reloj = setInterval(() => {
    const h = document.documentElement.scrollHeight;
    if (h === alto) return;
    alto = h;
    window.scrollTo({ top: altura(), behavior: 'instant' });
  }, 200);
  const soltar = () => {
    clearInterval(reloj);
    gestos.forEach(g => window.removeEventListener(g, soltar));
  };
  gestos.forEach(g => window.addEventListener(g, soltar, { passive: true }));
  setTimeout(soltar, 8000);
}

/* ── Volver con «Atrás» al listado tal como estaba ──
   Cuando el navegador no conserva la página en memoria la carga de cero, y el
   visitante perdía el filtro y quedaba arriba del todo. */
const _VOLVER = 'lab_volver:' + location.pathname;
let _volverA = null;
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(_VOLVER, JSON.stringify({ f: activeFilter, w: activeWhen, y: scrollY }));
  } catch(e) { /* sin sessionStorage solo se pierde esta comodidad */ }
});
function _leerVuelta() {
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (!nav || nav.type !== 'back_forward') return;
    _volverA = JSON.parse(sessionStorage.getItem(_VOLVER));
    if (_volverA) { activeFilter = _volverA.f; activeWhen = _volverA.w; }
  } catch(e) { _volverA = null; }
}

/* ── Abrir lugar desde URL ?lugar=ID (para QR codes físicos) ── */
function _checkLugarParam() {
  try {
    const params  = new URLSearchParams(window.location.search);
    // Volvió con «Atrás» desde la ficha: se le devuelve la foto que miraba.
    const previo = history.state && history.state.lb ? history.state : null;
    if (previo) openLightbox(previo.lb, previo.foto, true);
    if (_abrirMapaEn(params.get('mapa'))) return;
    if (_volverA) { _irA(() => _volverA.y); return; }
    if (previo) return;
    const lugarId = params.get('lugar');
    if (!lugarId) return;
    const p = PLACES.find(x => x.id === lugarId);
    if (!p) return;
    // Scroll a la sección de lugares y abrir el lightbox
    const secLugares = document.getElementById('lugares');
    if (secLugares) secLugares.scrollIntoView({ behavior: 'smooth', block: 'start' });
    /* ?resenas=1 lleva DIRECTO al panel de opiniones, sin abrir el visor de
       fotos. Lo usan las 222 fichas estáticas de /lugar/, que es donde
       aterriza el tráfico de Google y donde hasta ahora no había ninguna
       forma de dejar una reseña: la única puerta estaba dentro de la app.
       Abrir los dos superponía el visor encima y el visitante que venía a
       opinar terminaba mirando fotos. */
    const _quiereResenas = params.get('resenas') === '1' && CONFIG.reviewsWorkerUrl;
    if (_quiereResenas) {
      setTimeout(() => { try { openReviews(lugarId); } catch(e){} }, 600);
    } else {
      // Pequeño delay para que el scroll empiece antes de abrir el modal
      setTimeout(() => openLightbox(lugarId), 600);
    }
  } catch(e) { /* ignorar */ }
}

// 4. Registrar Service Worker (HTTPS o localhost)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    /* Si YA había un service worker, esta visita puede quedar A MEDIAS: la
       página se pintó con lo que había en caché (HTML nuevo, CSS viejo) y así
       se queda hasta que alguien recargue a mano. Pasó de verdad con el botón
       de Transporte y la foto de /viva. Cuando el SW nuevo toma el control se
       recarga UNA sola vez y todo queda del mismo lote. En la primera visita
       no hay nada que recargar, por eso el guard. */
    const habíaSW = !!navigator.serviceWorker.controller;
    let recargado = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!habíaSW || recargado) return;
      recargado = true;
      console.log('[SW] Versión nueva activa — recargando una vez');
      location.reload();
    });

    // updateViaCache:'none' → el navegador siempre comprueba sw.js fresco (detecta updates rápido)
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then(reg => { console.log('[SW] Registrado:', reg.scope); reg.update(); })
      .catch(err => console.warn('[SW] Error al registrar:', err));
  });
}


/* ============================================================
   🔎 BUSCADOR
   ------------------------------------------------------------
   El sitio tenía 111 lugares, un libro, 17 páginas de historia y
   251 fotos antiguas, y ninguna forma de buscar: había que navegar
   hasta encontrar. Esto añade una sola caja que busca en todo.

   Decisiones:
   · Se normalizan los acentos en los DOS lados (consulta e índice).
     Sin esto "siscata" no encuentra "Siscatá" y "angustias" no
     encuentra "Angustias", que es justo como escribe la gente en el
     celular.
   · Los lugares se leen de PLACES en el momento de buscar, no en un
     índice construido al arrancar: PLACES llega por fetch después
     del primer pintado, y un índice hecho antes saldría vacío.
   · El disparador va en la barra solo desde 431px. Por debajo, los
     controles ya ocupan los 44px mínimos de WCAG 2.5.8 y no cabe
     uno más sin volver a cortar el nombre del sitio, así que ahí
     vive dentro del menú.
   ============================================================ */

/* Páginas de contenido que no son lugares. Se escriben a mano porque
   son pocas y no hay índice del sitio; las palabras extra son los
   términos por los que la gente busca, no los del título. */
const BS_PAGINAS = [
  { url:"/pueblo",    es:"El pueblo · historia desde 1623", en:"The town · history since 1623",
    kes:"historia origen fundacion chitareros indigenas resguardo 1623 pueblo de indios", ken:"history origins founding indigenous" },
  { url:"/libro",     es:"El libro «Volcanes de Dios»", en:"The book “God's Volcanoes”",
    kes:"libro completo volcanes de dios cronologia", ken:"book complete chronology" },
  { url:"/biblioteca", es:"La biblioteca de Labateca", en:"The Labateca library",
    kes:"biblioteca documentos fuentes lecturas archivo", ken:"library documents sources readings" },
  { url:"/viva",      es:"Labateca viva · ferias, fiestas, gente y cine", en:"Living Labateca · fairs, festivals, people and cinema",
    kes:"ferias fiestas carnaval gustavito comparsas candelaria angustias cine pelicula gente musica", ken:"fairs festivals carnival gustavito cinema film people music" },
  { url:"/transporte", es:"Transporte · buses y horarios", en:"Transport · buses and timetables",
    kes:"bus buses transporte horarios cucuta pamplona bucaramanga como llegar carro moto", ken:"bus buses transport timetables how to get there" },
  { url:"/lugares",   es:"Todos los lugares", en:"All places",
    kes:"lugares directorio mapa categorias", ken:"places directory map categories" },
  { url:"/proponer",  es:"Propón tu lugar o negocio", en:"Suggest your place or business",
    kes:"proponer agregar negocio sumar aparecer registrar", ken:"suggest add business join register" },
  { url:"/historia/fotos-antiguas", es:"Las fotos antiguas de Labateca", en:"The old photographs of Labateca",
    kes:"fotos antiguas archivo album viejas historicas retratos", ken:"old photos archive album historic portraits" },
  { url:"/historia/himno-de-labateca", es:"El Himno de Labateca", en:"The Labateca Anthem",
    kes:"himno letra cancion musica verdes altares", ken:"anthem lyrics song music" },
  { url:"/historia/virgen-de-las-angustias", es:"La Virgen que salvó el resguardo", en:"The Virgin who saved the reservation",
    kes:"virgen angustias patrona morenita milagro aparicion bochaga", ken:"virgin sorrows patron saint miracle apparition" },
  { url:"/historia/auto-1623", es:"Auto de Población del Valle de los Locos, 1623", en:"Founding Charter of the Valley of the Madmen, 1623",
    kes:"auto poblacion 1623 valle de los locos villabona zubiaurre fundacion trece pueblos", ken:"founding charter 1623 valley madmen" },
  { url:"/historia/los-chitareros", es:"Los Chitareros · Silvano Pabón, 1992", en:"The Chitarero people · Silvano Pabón, 1992",
    kes:"chitareros indigenas prehispanico laches uwa tunebo", ken:"chitarero indigenous pre-hispanic" },
  { url:"/historia/pueblo-de-indios", es:"El Pueblo de Indios de Labateca", en:"The Indian Town of Labateca",
    kes:"pueblo de indios encomienda doctrina colonial", ken:"indian town colonial encomienda" },
  { url:"/historia/valle-de-las-angustias", es:"Valle de las Angustias · Samuel Ramírez, 1922", en:"Valley of Sorrows · Samuel Ramírez, 1922",
    kes:"valle angustias ramirez 1922 veredas altitud", ken:"valley sorrows 1922" },
  { url:"/historia/peregrinacion-de-alpha", es:"La Peregrinación de Alpha · Manuel Ancízar, 1853", en:"Alpha's Pilgrimage · Manuel Ancízar, 1853",
    kes:"ancizar 1853 peregrinacion alpha comision corografica viaje", ken:"ancizar 1853 pilgrimage chorographic" },
  { url:"/historia/corazon-de-mis-recuerdos", es:"Corazón de mis Recuerdos · Josefina Jaimes, 2020", en:"Heart of my Memories · Josefina Jaimes, 2020",
    kes:"josefina jaimes recuerdos memorias 2020", ken:"josefina jaimes memories 2020" },
  { url:"/historia/vivencias-en-mi-pueblo", es:"Vivencias en mi Pueblo · Pedro Buitrago, 2011", en:"Life in my Town · Pedro Buitrago, 2011",
    kes:"buitrago vivencias 2011 memorias", ken:"buitrago 2011 memories" },
  { url:"/historia/redactando-14", es:"Redactando · 14ª edición, U. de Pamplona, 2024", en:"Redactando · 14th edition, U. de Pamplona, 2024",
    kes:"redactando revista universidad pamplona 2024 reportajes", ken:"magazine university pamplona 2024" },
  { url:"/historia/haciendas-cafeteras", es:"Las haciendas cafeteras", en:"The coffee estates",
    kes:"cafe cafeteras haciendas cultivo economia", ken:"coffee estates farming economy" },
  { url:"/historia/regimen-del-resguardo", es:"El régimen del resguardo en Santander", en:"The reservation system in Santander",
    kes:"resguardo tierras indigenas santander", ken:"reservation indigenous land santander" },
  { url:"/historia/poblamiento-norte-santander", es:"Poblamiento, orígenes e institucionalidad", en:"Settlement, origins and institutions",
    kes:"poblamiento origenes pabon norte de santander", ken:"settlement origins pabon" },
  { url:"/historia/region-de-occidente", es:"Poblamiento de la Región de Occidente", en:"Settlement of the Western Region",
    kes:"region occidente poblamiento pabon", ken:"western region settlement" },
  { url:"/historia/america-dolor-inedito", es:"América Dolor Inédito", en:"América Dolor Inédito",
    kes:"america dolor inedito compilacion", ken:"compilation" },
  { url:"/historia/bibliografia", es:"Informe de investigación bibliográfica", en:"Bibliographic research report",
    kes:"bibliografia fuentes investigacion referencias", ken:"bibliography sources research references" }
];

/* Quita acentos y pasa a minúsculas, para comparar como escribe la gente. */
function bsNorm(s){
  return String(s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/* Devuelve {lugares, paginas}. Puntúa: el nombre pesa más que el texto,
   y empezar por el término pesa más que contenerlo. */
function bsBuscar(q){
  const term = bsNorm(q).trim();
  if (term.length < 2) return { lugares: [], paginas: [] };
  const palabras = term.split(/\s+/).filter(Boolean);

  const puntua = (nombre, cuerpo) => {
    const n = bsNorm(nombre), c = bsNorm(cuerpo);
    let p = 0;
    for (const w of palabras){
      if (n.startsWith(w))      p += 10;
      else if (n.includes(w))   p += 6;
      else if (c.includes(w))   p += 2;
      else return 0;            // todas las palabras deben aparecer
    }
    return p;
  };

  const lugares = (PLACES || []).map(l => {
    const nombre = (l.nombre || {})[lang] || (l.nombre || {}).es || "";
    const cuerpo = [(l.desc||{})[lang], (l.comoLlegar||{})[lang],
                    (l.recomendacion||{})[lang], l.categoria].join(" ");
    return { l, p: puntua(nombre, cuerpo), nombre };
  }).filter(x => x.p > 0).sort((a,b) => b.p - a.p).slice(0, 8);

  const paginas = BS_PAGINAS.map(pg => {
    const nombre = pg[lang] || pg.es;
    const cuerpo = (lang === "en" ? pg.ken : pg.kes) || "";
    return { pg, p: puntua(nombre, cuerpo), nombre };
  }).filter(x => x.p > 0).sort((a,b) => b.p - a.p).slice(0, 6);

  return { lugares, paginas };
}

/* ── Interfaz ── */
let _bsIdx = -1;          // opción resaltada con el teclado
let _bsAntes = null;      // a quién devolverle el foco al cerrar

function bsMontar(){
  if (document.getElementById("buscador")) return;

  const ov = document.createElement("div");
  ov.id = "buscador";
  ov.hidden = true;
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-modal", "true");
  ov.setAttribute("aria-labelledby", "bsTitulo");
  ov.innerHTML =
    '<div class="bs-caja">' +
      '<div class="bs-cab">' +
        '<h2 id="bsTitulo" class="sr-only" data-i18n="bs_title">Buscar en Labateca</h2>' +
        '<svg class="bs-lupa" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
             'stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
        '<input id="bsInput" type="search" autocomplete="off" spellcheck="false" ' +
               'data-i18n-ph="bs_ph" data-i18n-aria="bs_aria" ' +
               'aria-controls="bsRes" aria-expanded="false" role="combobox">' +
        '<button class="bs-x" onclick="bsCerrar()" data-i18n-aria="bs_close" aria-label="Cerrar la búsqueda">✕</button>' +
      '</div>' +
      '<div id="bsRes" class="bs-res" role="listbox"></div>' +
    '</div>';
  ov.addEventListener("click", e => { if (e.target === ov) bsCerrar(); });
  document.body.appendChild(ov);

  const inp = ov.querySelector("#bsInput");
  inp.addEventListener("input", bsPintar);
  inp.addEventListener("keydown", bsTeclas);
}

function bsAbrir(){
  bsMontar();
  const ov = document.getElementById("buscador");
  _bsAntes = document.activeElement;
  ov.hidden = false;
  document.body.style.overflow = "hidden";
  const inp = document.getElementById("bsInput");
  inp.value = ""; _bsIdx = -1;
  bsPintar();
  setTimeout(() => inp.focus(), 30);
}

function bsCerrar(){
  const ov = document.getElementById("buscador");
  if (!ov || ov.hidden) return;
  ov.hidden = true;
  document.body.style.overflow = "";
  if (_bsAntes && _bsAntes.focus) _bsAntes.focus();
}

function bsPintar(){
  const inp = document.getElementById("bsInput");
  const caja = document.getElementById("bsRes");
  if (!inp || !caja) return;
  const q = inp.value;

  if (bsNorm(q).trim().length < 2){
    caja.innerHTML = '<p class="bs-vacio">' + escHtml(t("bs_hint")) + '</p>';
    inp.setAttribute("aria-expanded", "false");
    _bsIdx = -1;
    return;
  }

  const { lugares, paginas } = bsBuscar(q);
  const total = lugares.length + paginas.length;
  inp.setAttribute("aria-expanded", total ? "true" : "false");

  if (!total){
    caja.innerHTML = '<p class="bs-vacio"><b>' + escHtml(t("bs_none")) + '</b><br>' +
                     escHtml(t("bs_none_tip")) + '</p>';
    _bsIdx = -1;
    return;
  }

  let h = "", i = 0;

  if (lugares.length){
    h += '<div class="bs-grupo">' + escHtml(t("bs_g_lugares")) + '</div>';
    for (const x of lugares){
      const cat = escHtml(t("fil_" + (x.l.categoria || x.l.cat)) || "");
      const marca = x.l.pendiente ? ' <em class="bs-pend">· ' + escHtml(t("bs_pendiente")) + '</em>' : "";
      h += '<a class="bs-item" role="option" aria-selected="false" data-i="' + i + '" ' +
           'href="' + escHtml(rutaFicha(x.l.id)) + '">' +
           '<span class="bs-n">' + escHtml(x.nombre) + '</span>' +
           '<span class="bs-m">' + cat + marca + '</span></a>';
      i++;
    }
  }
  if (paginas.length){
    h += '<div class="bs-grupo">' + escHtml(t("bs_g_paginas")) + '</div>';
    for (const x of paginas){
      h += '<a class="bs-item" role="option" aria-selected="false" data-i="' + i + '" ' +
           'href="' + x.pg.url + '">' +
           '<span class="bs-n">' + escHtml(x.nombre) + '</span></a>';
      i++;
    }
  }
  h += '<p class="bs-total">' + total + " " +
       escHtml(total === 1 ? t("bs_count_1") : t("bs_count")) + '</p>';

  caja.innerHTML = h;
  _bsIdx = -1;
}

function bsTeclas(e){
  const items = [].slice.call(document.querySelectorAll("#bsRes .bs-item"));
  if (e.key === "Escape"){ e.preventDefault(); bsCerrar(); return; }
  if (!items.length) return;

  if (e.key === "ArrowDown" || e.key === "ArrowUp"){
    e.preventDefault();
    _bsIdx += (e.key === "ArrowDown" ? 1 : -1);
    if (_bsIdx < 0) _bsIdx = items.length - 1;
    if (_bsIdx >= items.length) _bsIdx = 0;
    items.forEach((el, n) => {
      const on = n === _bsIdx;
      el.classList.toggle("sel", on);
      el.setAttribute("aria-selected", on ? "true" : "false");
      if (on) el.scrollIntoView({ block: "nearest" });
    });
  }
  if (e.key === "Enter"){
    const el = items[_bsIdx] || items[0];
    if (el){ e.preventDefault(); window.location.href = el.getAttribute("href"); }
  }
}

/* ============================================================
   🇬🇧 AVISO DE CONTENIDO SOLO EN ESPAÑOL
   ------------------------------------------------------------
   Las 111 fichas y las 6 categorías sí están traducidas, y la guía
   misma cambia de idioma entera. Pero /pueblo, /viva, /transporte,
   /libro y las páginas legales tienen el armazón traducido y el
   CUERPO solo en español.

   Cuando la guía está en inglés esos enlaces se marcan con «ES»,
   igual que en las fichas generadas: avisar antes de que pulsen es
   mejor que prometer inglés y entregar español.

   Tiene que correr DESPUÉS de applyI18n(), porque esa función
   reescribe el innerHTML de todo lo que lleva data-i18n y se
   llevaría por delante la marca.
   ============================================================ */
/* /transporte YA NO va aqui: desde la v191 tiene gemela en ingles en
   /en/transport, asi que en vez de marcarse con la etiqueta ES se
   reescribe al idioma que toca (ver enrutarGemelas). */
/* Paginas cuyo CUERPO sigue en español: se enlazan igual, pero marcadas
   con la etiqueta ES y hreflang="es". Privacidad y Terminos salieron de
   aqui en la v204, junto con /viva y /pueblo: ya tienen gemela de verdad
   en /en/privacy, /en/terms, /en/living y /en/town. */
const SOLO_ES = ['/libro', '/biblioteca', '/proponer'];

/* Paginas que SI tienen gemela traducida de verdad. El enlace se manda a la
   version del idioma activo. Se llama junto a marcarSoloES() -despues de
   applyI18n(), que reescribe innerHTML-, porque varios de estos enlaces
   llevan data-i18n y se repintan.

   Ojo: se aceptan las dos formas, «/privacidad» y «/privacidad.html». En el
   sitio conviven: index.html y lugares.html enlazan con .html, el sitemap y
   las fichas sin el. */
const GEMELAS = [
  ['/transporte', '/en/transport'],
  ['/pueblo',     '/en/town'],
  ['/viva',       '/en/living'],
  ['/privacidad', '/en/privacy'],
  ['/terminos',   '/en/terms'],
  ['/categoria/donde-dormir', '/en/category/where-to-stay'],
  ['/categoria/donde-comer',  '/en/category/where-to-eat'],
  ['/categoria/naturaleza',   '/en/category/nature']
];
function enrutarGemelas(){
  GEMELAS.forEach(par => {
    const rutaEs = par[0], rutaEn = par[1];
    const destino = (lang === 'en') ? rutaEn : rutaEs;
    const sel = 'a[href="' + rutaEs + '"], a[href="' + rutaEs + '.html"], ' +
                'a[href="' + rutaEn + '"]';
    document.querySelectorAll(sel).forEach(a => {
      a.setAttribute('href', destino);
      if (lang === 'en') a.setAttribute('hreflang', 'en'); else a.removeAttribute('hreflang');
    });
  });
}

function marcarSoloES(){
  document.querySelectorAll('a[href]').forEach(a => {
    const base = (a.getAttribute('href') || '')
      .split('?')[0].split('#')[0].replace(/\.html$/, '');
    if (SOLO_ES.indexOf(base) === -1) return;
    /* Los controles de solo icono se saltan: llevan data-i18n-aria en vez
       de texto visible (su etiqueta va oculta), así que la marca sería lo
       ÚNICO que se ve dentro del botón redondo. El del bus es el caso. */
    if (a.hasAttribute('data-i18n-aria')) return;
    const marca = a.querySelector('.solo-es');
    if (lang === 'en') {
      a.setAttribute('hreflang', 'es');
      if (!marca) {
        const s = document.createElement('span');
        s.className = 'solo-es';
        s.title = 'Only available in Spanish';
        s.textContent = 'ES';
        a.appendChild(s);
      }
    } else {
      a.removeAttribute('hreflang');
      if (marca) marca.remove();
    }
  });
}

function initBuscador(){
  bsMontar();

  /* Disparador en la barra (solo ≥431px, ver el CSS: abajo no cabe sin
     recortar otra vez el nombre del sitio). */
  const tools = document.querySelector(".nav-tools");
  if (tools && !document.querySelector(".bs-btn")){
    const b = document.createElement("button");
    b.className = "icon-btn bs-btn";
    b.type = "button";
    b.setAttribute("data-i18n-aria", "bs_aria");
    b.setAttribute("aria-label", "Buscar en el sitio");
    b.onclick = bsAbrir;
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
                  'stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/>' +
                  '<path d="m20 20-3.5-3.5"/></svg>';
    tools.insertBefore(b, tools.firstChild);
  }

  /* Y dentro del menú, que es el único acceso en pantallas pequeñas. */
  const menu = document.getElementById("navLinks");
  if (menu && !menu.querySelector(".bs-menu")){
    const li = document.createElement("li");
    li.className = "bs-menu";
    li.innerHTML = '<a href="#" data-i18n="bs_open">Buscar</a>';
    li.querySelector("a").addEventListener("click", e => {
      e.preventDefault();
      if (typeof toggleMenu === "function" && menu.classList.contains("open")) toggleMenu();
      bsAbrir();
    });
    const primero = menu.querySelector("li:nth-child(2)");
    menu.insertBefore(li, primero || null);
  }

  /* Atajos de teclado: "/" y Ctrl/Cmd+K, como en cualquier buscador. */
  document.addEventListener("keydown", e => {
    const ov = document.getElementById("buscador");
    const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName || "")) ||
                        e.target.isContentEditable;
    if (e.key === "Escape" && ov && !ov.hidden){ bsCerrar(); return; }
    if (escribiendo) return;
    if (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")){
      e.preventDefault(); bsAbrir();
    }
  });

  applyI18n();
}

init();

/* ============================================================
   VISOR DE FOLIOS DEL ACTA DE 1623
   Lo usan pueblo.html (mosaico + destacados) y historia/auto-1623.html
   (el boton "ver el original" al lado de cada marca de folio).
   Si la pagina no trae #acVisor, no hace nada.
   ============================================================ */
(function(){
  var visor = document.getElementById('acVisor');
  if (!visor) return;

  var img    = document.getElementById('acVisorImg');
  var elFol  = document.getElementById('acVisorFolio');
  var elTit  = document.getElementById('acVisorTit');
  var elDesc = document.getElementById('acVisorDesc');
  var link   = document.getElementById('acVisorLink');

  /* El orden de navegacion sale del mosaico si lo hay; si no, de los
     botones que acompanan a la transcripcion. Las tarjetas destacadas
     repiten folios del mosaico, asi que no entran en el orden. */
  var lista = [].slice.call(document.querySelectorAll('.ac-mosaico .ac-hoja'));
  if (!lista.length) lista = [].slice.call(document.querySelectorAll('.doc-folio-facs'));

  var i = 0, abridor = null;

  function pinta(b){
    if (!b) return;
    img.src = b.dataset.full;
    img.alt = 'Folio ' + b.dataset.folio + ' del auto de poblacion de 1623';
    elFol.textContent  = 'Folio ' + b.dataset.folio;
    elTit.textContent  = b.dataset.tit  || '';
    elDesc.textContent = b.dataset.desc || '';
    if (b.dataset.ancla) {
      link.href = '/historia/auto-1623.html#' + b.dataset.ancla;
      link.hidden = false;
    } else {
      link.hidden = true;
    }
  }

  function abre(b){
    var pos = lista.indexOf(b);
    if (pos === -1) {
      /* una tarjeta destacada: busca su folio en el orden del mosaico */
      for (var k = 0; k < lista.length; k++) {
        if (lista[k].dataset.folio === b.dataset.folio) { pos = k; break; }
      }
    }
    i = pos === -1 ? 0 : pos;
    pinta(lista.length ? lista[i] : b);
    abridor = b;
    visor.hidden = false;
    document.body.style.overflow = 'hidden';
    visor.querySelector('.ac-cerrar').focus();
  }

  function cierra(){
    visor.hidden = true;
    document.body.style.overflow = '';
    img.src = '';
    if (abridor) { abridor.focus(); abridor = null; }
  }

  function mueve(d){
    if (lista.length < 2) return;
    i = (i + d + lista.length) % lista.length;
    pinta(lista[i]);
  }

  document.addEventListener('click', function(e){
    var b = e.target.closest('.ac-hoja, .ac-card, .doc-folio-facs');
    if (b) { abre(b); return; }
    if (e.target.closest('.ac-visor-fondo, .ac-cerrar')) { cierra(); return; }
    if (e.target.closest('.ac-nav--ant')) { mueve(-1); return; }
    if (e.target.closest('.ac-nav--sig')) { mueve(1);  return; }
  });

  document.addEventListener('keydown', function(e){
    if (visor.hidden) return;
    if (e.key === 'Escape')     { cierra(); }
    if (e.key === 'ArrowLeft')  { mueve(-1); }
    if (e.key === 'ArrowRight') { mueve(1); }
  });
})();
