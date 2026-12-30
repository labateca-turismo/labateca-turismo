# Labateca · Volcanes de Dios — cómo está hecho este sitio

Guía turística del municipio de **Labateca, Norte de Santander (Colombia)**.
Bilingüe español/inglés. Sin frameworks, sin bundler, sin paso de compilación.

> Este archivo se carga solo como contexto al abrir el proyecto. Si algo de
> aquí no coincide con el código, **el código manda y este archivo hay que
> corregirlo**. Estuvo desactualizado desde junio hasta el 2 de septiembre de
> 2026 y en ese lapso hizo más daño que bien.

**Estado al 21 de diciembre de 2026 (v225):** 116 lugares · 627 fotos ·
6 rutas temáticas · 12 conductores · 2 videos · 306 páginas HTML · 298 URLs
en el sitemap. **7 fichas pendientes**, todas de naturaleza. Desde la v220 las
244 páginas de aterrizaje miden contactos y 92 lugares declaran su horario en
schema.org.

---

## 1. Lo primero: cómo se despliega

El sitio vive en **Cloudflare Workers** (no Pages) y está **conectado a
GitHub: se despliega solo al empujar a `main`**. Tarda de segundos a varios
minutos; si no aparece, esperar, no re-empujar.

**El orden correcto, siempre:**

```bash
python subir_version.py NNN     # desde la carpeta del proyecto, no desde files/
node medir_fotos.js             # solo le pregunta a Cloudinary por las fotos nuevas
node check_horas.js             # valida el horario que lee la pestaña Lugares
node gen_seo.js
cd files && git add -A && git commit -m "vNNN: ..." && git push origin main
```

`subir_version.py` toca **tres sitios que tienen que ir sincronizados**:
`CACHE_VERSION` en `sw.js`, el precache de `/styles.css?v=NNN` dentro de
`sw.js`, y el `<link>` de las 25 páginas escritas a mano.

> ⚠️ **Nunca subir la versión con `sed`.** Un `sed 's/labateca-v182/v183/'`
> solo cambia `CACHE_VERSION` y deja el CSS de las 25 páginas en la versión
> anterior: el visitante sigue viendo la hoja de estilos vieja. Ya pasó.

**Los tres workers NO se despliegan con el sitio.** `.assetsignore` los
excluye a propósito. Se actualizan **pegando el `.js` en el panel de
Cloudflare**:

| Worker | Qué hace | Ojo |
|---|---|---|
| `worker-chat.js` | Asistente de IA (Workers AI, Llama 3.1) | Usa la vinculación `env.AI`. Desplegarlo por CLI sin declarar `[ai] binding = "AI"` **la borra y rompe el chat** |
| `worker-reviews.js` | Reseñas + visitas + eventos (D1) | Panel `/moderar?key=…` y `/stats?key=…` |
| `worker-cms-auth.js` | OAuth del panel Sveltia | |

---

## 2. Cómo está organizado

```
labateca proyect/
├─ files/              ← ESTO es el repo git y lo que se publica
│  ├─ index.html, lugares.html, pueblo.html, viva.html, libro.html…
│  ├─ historia/        ← 17 páginas de fuentes históricas (a mano)
│  ├─ lugar/           ← 116 fichas ES   ┐
│  ├─ en/place/        ← 116 fichas EN   │ GENERADAS: no editar a mano,
│  ├─ categoria/       ← 6 categorías ES │ se reescriben en cada corrida
│  ├─ en/category/     ← 6 categorías EN ┘
│  ├─ ruta/            ← 6 páginas de ruta ES  ┐ GENERADAS
│  ├─ en/route/        ← 6 páginas de ruta EN  ┘
│  ├─ data/places.json ← FUENTE ÚNICA de los lugares
│  ├─ data/rutas.json  ← FUENTE ÚNICA de las rutas
│  ├─ media/           ← el MP3 del himno y los dos videos (35 MB)
│  ├─ app.js, styles.css, sw.js
│  └─ worker-*.js      ← no se publican (.assetsignore)
├─ fuentes/           ← 100 carpetas, UNA POR NEGOCIO O LUGAR: los
│                       originales de camara y el consentimiento firmado
├─ horneado/          ← out_libro, out_rest y out_flyer. Las antiguas NO estan
│                       todas en Cloudinary (faltan 71 sin publicar): no borrar
├─ entregables/       ← videos maestros, afiches, audio: piezas terminadas
├─ scripts-hechos/    ← los add_*, bake_*, fix_* y patch_* que ya corrieron.
│                       Traen la ruta absoluta, asi que siguen sirviendo
│                       desde ahi. Son el registro de como entro cada lote
├─ documentos/        ← PDF, Word, Excel y las dos presentaciones. Aqui
│                       esta el portafolio de ASATECA (Asociacion Agro
│                       Turistica y Ambiental de Labateca), 21 paginas
├─ LIBRO LABATECA/    ← 3,7 GB de escaneos originales. SIN RESPALDO
├─ HISTORIADOR SILVANO PABON VILLAMIZAR/  ← las fuentes del historiador
├─ clasificar/        ← fotos de campo todavia sin ficha (queda Gases del Oriente)
├─ notas_rest/        ← publicar.txt y retenidas.txt de las fotos antiguas
└─ *.js, *.py         ← generadores y scripts de lote (fuera del repo)
```

**Ordenado el 10 de septiembre de 2026.** Antes habia 120 carpetas y 102
archivos sueltos en la raiz; quedaron 17 carpetas y 33 archivos.
**No se borro ningun script:** los 85 juntos pesan 0,82 MB y son la memoria
de como se construyo cada cosa. Al mover se reescribieron las rutas absolutas de
22 scripts de lote. `files/` **no se movio** y no se puede mover: son las
rutas de `subir_version.py` y `gen_seo.js`, la tuberia viva.

Los duplicados comprobados estan apartados en
`C:/rafa/_duplicados-verificados/` con su `LEEME.txt`. Cada cosa de ahi es
identica byte a byte a una copia que se quedo en su sitio.

**Generadores** (se corren desde la carpeta del proyecto, no desde `files/`):

- **`gen_seo.js`** — el importante. De `places.json` y `rutas.json` escribe
  las 246 páginas de lugar, categoría y ruta en los dos idiomas, el
  `sitemap.xml` y el directorio de `lugares.html`. Se puede correr siempre.
- **`check_rutas.js`** — valida `rutas.json`. **Correrlo ANTES de `gen_seo.js`.**
- `gen_pueblo.js`, `gen_libro.js`, `gen_biblioteca.js`, `gen_antiguas.js`,
  `gen_anexos.js` — cada uno arma su página.
- **`gen_qr.js`** — el código QR del sitio (SVG y PNG) y su sección en la
  portada. Usa `files/qr-encoder.js` (codificador propio, sin dependencias,
  que también sirve a `/qr`) y `png.js` (escribe PNG con el zlib de Node).
- `poner_beacon.py` — el beacon de analítica en las páginas a mano.
- `add_loteNN` / `bake_loteNN` / `subir_*` — carga de lotes de lugares y fotos.

---

## 3. Contratos que no se rompen

### `data/places.json`

```json
{ "id":"templo", "categoria":"cultura", "verified":true, "pendiente":false,
  "coordsApprox":false, "lat":7.29, "lng":-72.49, "mapaX":513, "mapaY":355,
  "telefono":"57...", "nombre":{"es":"","en":""}, "desc":{"es":"","en":""},
  "comoLlegar":{}, "dist":{}, "tiempo":{}, "dificultad":{}, "recomendacion":{},
  "fotos":["labateca/templo-01"], "fotosCap":[{"es":"","en":""}] }
```

Categorías: `naturaleza · cultura · gastronomia · hospedaje · comercio · servicios`.
Opcionales: `telFijo`, `correo`, `track`, `trailhead`, `wikiloc`, `fotosAviso`,
`mapaFuera`, `horas`.

- **`pendiente: true`** = ficha reportada pero **sin levantar en campo**. Entra
  **sin `lat`/`lng`, sin `mapaX`/`mapaY` y con `fotos: []` a propósito**: poner
  la coordenada del pueblo mandaría a la gente al parque a buscar una cascada.
  El código ya lo soporta en los dos lados. Hoy hay 7.
- **`verified: false`** pinta la etiqueta amarilla «por verificar».
- **`mapaX` / `mapaY` NO se escriben a mano.** Los calcula `pines_mapa.js`
  desde `lat`/`lng` con la misma proyección con la que se dibujó el mapa
  (ver «El mapa ilustrado» más abajo). Después de agregar lugares:
  `node gen_mapa.js && node pines_mapa.js`.
- **`mapaFuera: true`** = el lugar tiene `lat`/`lng` de verdad pero **cae
  fuera del lienzo**, que cubre 1.200 × 1.050 m alrededor del casco. Lo pone
  y lo quita `pines_mapa.js`; **no se edita a mano**. Hoy son doce, y la
  página los lista debajo del mapa con su distancia real.
- **`telefono` es opcional.** La Personería tachó la casilla del teléfono en su
  formato y su ficha va sin él: `gen_seo.js` simplemente no pinta la fila de
  WhatsApp. No hay que inventar un número para llenar el hueco.
- **`desc` admite párrafos**, separándolos con una **línea en blanco**.
  `gen_seo.js` los parte (`parrafos()`); el primero lleva `class="lead"`. Se
  usa cuando después de la descripción va texto que no es nuestro —la misión
  de la Personería, por ejemplo—. El resto de los campos es un solo párrafo.
- **`horas` es el horario que lee la página; `tiempo`, el que lee la
  persona. Van los dos**, y si se cambia uno se cambia el otro en la misma
  pasada. Es una lista de renglones:
  - `"lu-vi 08:00-12:00"` — días y franja. Días: `lu ma mi ju vi sa do`;
    rangos con guion que corren de lunes a domingo (`vi-do` = viernes,
    sábado y domingo), listas con coma, `todos`, y `fe` = festivo.
  - `"vi-do 14:00-02:00"` — si cierra a una hora menor que la de abrir,
    cierra al día siguiente.
  - `"do ?"` — ese día atiende, pero la hora no está confirmada.
  - `"fe cierra"` · `"24h"` · `"aviso"` (normalmente abierto, avisando
    antes). `24h` y `aviso` van solos.

  **Sin `horas` la tarjeta no dice ni abierto ni cerrado**, y eso es lo
  correcto mientras el horario no esté confirmado. Después de tocarlo:
  `node check_horas.js`.

### `data/conductores.json`

Alimenta a la vez `/transporte` y `/en/transport`, que **no cargan `app.js`**:
cada página trae su propio lector, su propio `escHtml()` y su propio `T()`.

```json
{ "id":"motilones", "tipo":"intermunicipal", "nombre":"Los Motilones",
  "whatsapp":"573112001221", "foto":"labateca/transporte-motilones",
  "vehiculo":{"es":"","en":""}, "rutas":{"es":"","en":""},
  "horario":{"es":"","en":""}, "notas":{"es":"","en":""} }
```

- **`tipo`** vale `"intermunicipal"` o `"municipal"`, escrito así exactamente:
  de eso depende en qué sección cae la tarjeta.
- **`whatsapp`** son 12 dígitos, `57` + los diez del celular. Sin espacios ni
  `+`; el lector limpia lo que no sea dígito, pero el dato entra limpio.
- **Los campos de texto aceptan cadena suelta o `{es,en}`.** `T()` escoge el
  idioma en cada página. Un nombre propio va como cadena; «bus naranja» va
  bilingüe, porque en la página inglesa se lee.
- **`vehiculo` es para reconocer el carro en la plaza**, no para el registro:
  marca, color y seña. **La placa solo se escribe si se lee sin duda** en una
  foto del vehículo o en el formato. Dos de las del registro quedaron
  ilegibles y se dejaron por fuera: una placa equivocada es peor que ninguna.
- **`foto` es opcional** y es el `public_id` de Cloudinary. Hay **dos clases
  de imagen y no se pintan igual**:
  - **`foto` sola** (`labateca/transporte-…`) = fotografía real del vehículo.
    Se recorta a 16:9 y llena el ancho de la tarjeta.
  - **`foto` + `fotoTipo:"aviso"`** (`labateca/aviso-…`) = la pieza
    publicitaria de la propia empresa, que los transportistas entregaron para
    salir en la guía. Va **completa y con su propia forma** (`aspect-ratio:
    auto`), porque lo útil de ella son los horarios impresos y cualquier
    recorte los corta. Y lleva **pie —«Aviso de la propia empresa»—** para que
    no se lea como foto nuestra del bus.

  Las capturas de WhatsApp traen bandas negras; `bake_avisos.py` las recorta
  por detección de filas oscuras. La del 034 tenía 222 px, casi un tercio.

  La tarjeta sin imagen simplemente empieza por el título.
- En cuanto haya un `"municipal"`, el aviso de «esta parte la estamos
  levantando» se apaga solo y aparece `#condMunNota` en su lugar.

### `data/rutas.json`

Sigue la metodología de guiones temáticos de Fontur/MinCIT: una ruta no es
una lista de ids, es un producto con **idea fuerza**, **tema central** y
**paradas ordenadas con un rol**.

```json
{ "id":"fe", "estado":"activa", "modo":"autoguiada",
  "icono":"🕊️", "color":"#3f5b8f", "colorSoft":"#e3e9f4",
  "nombre":{}, "ideaFuerza":{}, "desc":{}, "temaCentral":{},
  "duracion":{}, "dificultad":{}, "inicio":{}, "cuando":{}, "recomendacion":{},
  "paradas":[ {"id":"templo","rol":"focal","guion":{"es":"","en":""}} ],
  "lecturas":["virgen-angustias"], "alojamiento":["la-pena"],
  "paginas":[{"url":"/historia/…","titulo":{}}] }
```

Roles: `focal` · `principal` · `complementario`. `estado`: `activa` o
`preparacion` (sin paradas, remite al guía local).

Las tres listas de apoyo **no son paradas** y por eso van aparte:

- **`lecturas`** — fichas que se leen, no puntos que se visitan. `templo` y
  `virgen-angustias` comparten coordenadas: si la patrona fuera parada, la
  ruta mandaría a Google Maps el mismo punto dos veces.
- **`alojamiento`** — dónde dormir. La Peña es cabaña con vista al cañón,
  no una parada del recorrido.
- **`paginas`** — fuentes históricas del propio sitio.

### Traducción

Los textos de interfaz llevan `data-i18n` (o `-ph` / `-aria`) y viven en
`I18N.es` / `I18N.en` en `app.js`. **Toda cadena nueva va en los dos idiomas.**

> `applyI18n()` **reescribe el `innerHTML`** de todo lo que lleva `data-i18n`.
> Cualquier cosa que se inyecte dentro de esos elementos hay que repintarla
> DESPUÉS —es lo que hace `marcarSoloES()` al final de `setLang()`—.

### Qué es bilingüe de verdad y qué no

- **Sí:** `index.html` (159 claves) y `lugares.html` (60). Con `?lang=en`
  salen enteras en inglés. Las 116 fichas, las 6 categorías y las 6 rutas
  tienen su gemela en `/en/`. **Cinco páginas de prosa tienen gemela
  traducida a mano**: `/transporte` → `/en/transport` (v191); en la **v204**
  `/viva` → `/en/living`, `/privacidad` → `/en/privacy` y `/terminos` →
  `/en/terms`; y en la **v205** `/pueblo` → `/en/town`. Es prosa, no interfaz,
  así que no se resuelve con `data-i18n` sino con una página aparte, igual que
  las fichas.
- **No:** `libro`, `biblioteca`, `proponer`, `autorizacion` y
  16 de las 17 de historia. Tienen el armazón traducido y **el cuerpo en
  español**. Se enlazan igual, pero marcados con la etiqueta `ES` y
  `hreflang="es"` (`marcarSoloES()` en `app.js`, `marcaES()` en `gen_seo.js`).

**Cada pareja se cablea en cinco sitios, y si falta uno se nota:**

1. La página gemela bajo `/en/`.
2. `hreflang` **en las dos**, más `x-default` apuntando a la española.
3. Su entrada en la lista del sitemap de `gen_seo.js` **y** en el mapa de
   `fechaDe()`, que es de donde sale el `lastmod`.
4. Salir de `SOLO_ES` y entrar en **`GEMELAS`** (`app.js`), que es la tabla
   que `enrutarGemelas()` usa para mandar cada enlace al idioma activo. Se
   llamaba `enrutarTransporte()` hasta la v204, cuando dejó de ser solo
   transporte.
5. El pie y el menú que escribe `gen_seo.js`: en inglés el enlace va a la
   gemela y **sin** la etiqueta `ES`.
6. **Que se pueda ir y volver.** `setLang()` mira `GEMELAS` antes de traducir:
   si la página actual tiene hermana en el idioma pedido, **navega** en vez de
   traducir en sitio. Hasta la v206 el botón EN de `/pueblo` dejaba al lector
   en la misma página española con el armazón en inglés. Y las páginas que no
   cargan `app.js` necesitan su enlace escrito a mano: `/transporte` estuvo
   desde la v191 **sin ninguna forma de llegar a `/en/transport`**.

**`/autorizacion` se deja en español a propósito.** Es el formato que la gente
imprime y firma, y es un documento legal colombiano: una versión en inglés
invitaría a firmar un papel que no es el que vale. Igual con el cuerpo legal
de `/en/privacy` y `/en/terms`, que dicen arriba, y enlazado, que **la versión
española es la que prevalece**.

### Otros

- `store.get/set` para `localStorage`, nunca directo (tiene respaldo en
  memoria). Claves: `lab_favs`, `lab_route`, `lab_lang`, `lab_visit_day`.
- Sin frameworks ni dependencias en el sitio publicado.

---

## 4. Reglas duras, aprendidas a golpes

**Encabezado.** Los controles llevan `min-width:44px` por **WCAG 2.5.8** (área
táctil mínima) y **no se encogen**. Cuando el encabezado no cuadre: medir
(`ancho − padding − nav-tools − gap`) y sacar el espacio quitando o fusionando
controles, **nunca recortando el nombre del sitio**. Así se resolvió: el icono
del bus se oculta bajo 430px (su destino está en el menú) y el par ES/EN se
volvió **un solo botón bajo 760px** ocultando el activo.

**`styles.css` tiene reglas duplicadas.** `.nav-bus` se declara en cuatro
sitios; una regla puesta antes de la línea ~1366 la pierde por orden de
aparición. Lo que tenga que ganar seguro, **al final del archivo**.

**La marca del encabezado.** Entre el nombre y «Volcanes de Dios» hay un
`<br>`, y el alto de esas dos líneas lo manda el **interlineado heredado del
padre**, no el de cada `span`. Por eso `.brand>span` es una columna flex con
el `<br>` oculto.

**Las rutas se pudren solas.** En junio `rutas.json` citaba 13 lugares; en
septiembre 9 ya no existían y nadie se dio cuenta, porque `renderDrawer`
hacía `.filter(Boolean)` y los huérfanos desaparecían callados: la tarjeta
prometía 4 paradas, el cajón entregaba 2 y la Ruta del Café entregaba 0.
Peor: una ficha **pendiente** entra sin `lat`, así que la URL salía
`…/dir/7.29,-72.49/undefined,undefined`. Por eso existe `check_rutas.js` y
por eso el contador de la tarjeta cuenta paradas **resueltas**, no las que
declara el JSON. **Correr `node check_rutas.js` antes de cada despliegue.**

**El QR impreso ata el sitio a esta dirección.** Un QR no caduca: es la
dirección escrita en cuadritos. Lo que muere es la dirección. Hay carteles
pegados en el pueblo con `labateca-turismo.labatecacolombia.workers.dev`
dentro, así que **esa dirección no se puede borrar nunca**. Si algún día hay
dominio propio, el worker viejo se deja vivo redirigiendo al nuevo.

**La CSP solo deja scripts de `'self'` y de Cloudflare.** `/qr` cargaba la
librería de QR desde cdnjs y por eso nunca pintó un solo código en
producción. Nada de CDN: lo que haga falta, servido desde el sitio.

**El `<title>` vive en el `<head>`,** así que el barrido de `[data-i18n]` no
lo alcanza. Cada página bilingüe declara `data-title-key` en su `<body>` y
`applyI18n()` lo cambia. Sin eso, `?lang=en` dejaba la pestaña en español.

**Cloudinary va sin credenciales.** Ni el sitio, ni los tres `subir_*.py`,
ni los workers usan `api_key` o `api_secret`: todo sube por el preset **sin
firma** `labateca_visitantes` y se entrega por URL pública. Por eso rotar la
clave (hecho el 2 de septiembre de 2026, la filtrada quedó en *Disabled*) no
rompió nada. Si algún día hace falta una API key, que **no** sea Master Admin.

**En `places.json` no cabe una sola etiqueta HTML.** Todos los textos salen
escapados: `gen_seo.js` pasa `desc`, `comoLlegar`, `recomendacion` y también
el **pie de foto** por `esc()`, y `app.js` pinta el pie con `textContent`.
Un `<b>` puesto en un `fotosCap` se lee **literal** en la página. Pasó en el
lote 15-b con los correos del directorio de la Alcaldía y se quitó en v192.
Si algo tiene que ir en negrita o ser un enlace, se cambia la plantilla, no
el dato. Lo único que el dato puede pedir es un **salto de párrafo en `desc`**,
con una línea en blanco, y eso porque `gen_seo.js` lo entiende a propósito.

**Hay dos bares llamados «La Barra» y no tienen nada que ver.**
`teca-bar-la-barra` (Dioselina Vera, mural y mesas de billar) y
`disco-bar-la-barra` (María Segura, sobre el Parque Principal) están a unos
300 m, con dueñas y teléfonos distintos. Las dos fichas se avisan la una de
la otra en la recomendación: si alguien «unifica» los duplicados, rompe eso.

**`pines_lote15.js` y `fix_pines.js` quedaron obsoletos en la v198** y
arrancan con un `process.exit(1)`. Ponían los pines «artísticamente» y los
separaban a empujones cuando se encimaban; correrlos hoy movería los puntos
de su sitio real. Antes de eso dieron dos regresiones seguidas: a las fichas
**pendientes** les escribían `"mapaX": null` (que no es lo mismo que no tener
la clave), y a los lugares lejanos les devolvían un pin dentro del pueblo
porque quitárselo era un paso **manual** —y un paso manual se olvida: se
olvidó en el lote 16 y salió publicado en la v192—. Hoy no hay paso manual:
`pines_mapa.js` calcula el punto o marca `mapaFuera`, y no hay tercera opción.

### El mapa ilustrado (v198)

Ya no es un dibujo inventado. `mapa/osm_labateca.json` son los datos reales de
**OpenStreetMap** descargados el 3 de septiembre de 2026: las carreras 1 a 12,
las calles 1 a 5, el Parque Principal, la parroquia, la alcaldía, el puesto de
salud, el cementerio, la cancha Jesús Núñez, la plaza de toros, los colegios,
las manchas de bosque y el río Culagá.

```
mapa_proj.js     la proyección: (lat,lng) -> (x,y). Un solo sitio decide.
gen_mapa.js      dibuja  files/images/mapa-labateca.svg + data/mapa.json
pines_mapa.js    recalcula mapaX/mapaY de TODOS los lugares
```

**Las tres piezas comparten `mapa_proj.js`.** Si no compartieran la cuenta, los
puntos caerían al lado de la calle que les toca. El lienzo son 1.200 × 1.050 px
= 1.200 × 1.050 m, **1 px = 1 m**, centrado en 7.29835 / −72.49520.

Control de que la cuenta cierra: el pin de la **alcaldía** queda a 9 m del
polígono del edificio en OSM, el de la **Virgen de las Angustias** a 22 m de la
parroquia y el del **cementerio** a 23 m. Y `ferre-agro-tk`, cuya ficha dice «a
unos 500 metros del parque», cae a 509 m medidos. Si algún día un control de
estos se dispara, es que se movió la proyección.

- **`data/mapa.json`** lo escribe `gen_mapa.js` y lo lee `app.js`: medidas del
  lienzo y encuadre inicial. Antes esos números estaban a mano en `app.js`
  (1000 × 700) y el día que el dibujo cambió de tamaño nadie los actualizó.
- **El SVG se carga con `L.imageOverlay`, o sea como imagen**: adentro no corre
  JavaScript, no entra CSS de fuera y **no cargan tipografías web**. Solo
  familias que ya estén en el equipo (Georgia, system-ui).
- **La página agrupa los pines.** 74 de los 96 puntos tienen un vecino a menos
  de 16 px: sueltos, el centro del pueblo es una mancha. La rejilla es propia,
  de unas 30 líneas —`markercluster` es un script de CDN y el CSP no lo deja—.
- **Atribución obligatoria.** Los datos son de OpenStreetMap bajo **ODbL**: el
  crédito va escrito en el propio SVG y en la nota bajo el mapa. No se quita.
- Para volver a bajar los datos de OSM (si el pueblo cambia en el mapa), la
  consulta a Overpass está anotada en la cabecera de `mapa/osm_labateca.json`.

### El clima dice si llueve (v198)

El widget mostraba «Nublado / 0 mm» y con eso no se sabía lo único que importa
antes de subir a una cascada. Ahora Open-Meteo entrega también `hourly` y
`daily`, y la tarjeta pinta tres cosas: si **llueve ahora**, **a qué hora
empieza** si no llueve todavía, y una tira de **12 barras** con la probabilidad
hora por hora. El respaldo de met.no arma la misma tira con sus propios campos.

### Los dos videos de «Cómo usar la app» (v199)

`/media/recorrido-por-la-guia.mp4` (1:05) y `/media/como-crear-tu-ruta.mp4`
(1:24), grabados por José con la pantalla del celular y su voz.

**Los originales pesaban 202 y 276 MB**: el celular graba a 27 Mbps. Quedaron
en 15 y 19 MB con `ffmpeg`, **sin bajar la resolución** —el contenido es texto
de pantalla y encogerlo le quita lo único que importa—. Se les recortó la barra
de estado del teléfono, donde el cronómetro rojo de la grabación corría durante
todo el video, y la barra de navegación de abajo: quedan en **1080 × 2180**.

```bash
# lo que se corrió (ffmpeg vino de: pip install imageio-ffmpeg)
ffmpeg -i original.mp4 \n  -vf "crop=1080:2180:0:112,fps=30" \n  -c:v libx264 -preset medium -crf 26 -pix_fmt yuv420p \n  -c:a aac -b:a 80k -ac 1 -movflags +faststart  salida.mp4
```

- **`-movflags +faststart` no es opcional**: sin él el índice del MP4 queda al
  final del archivo y el navegador tiene que bajarlo entero antes de pintar el
  primer fotograma.
- **Cloudflare tiene un tope de 25 MiB por archivo estático.** El de «crear tu
  ruta» salió en 27 MB con CRF fijo, así que va a **bitrate objetivo en dos
  pasadas** (1700 kbps), que sí garantiza el tamaño.
- **Van servidos desde el propio sitio**, como el MP3 del himno y por el mismo
  motivo: nadie de fuera cuenta quién los vio. La **regla 3-bis del service
  worker deja pasar `/media/` sin interceptar**, que es justo lo que un
  `<video>` necesita.
- **La tarjeta entiende dos orígenes**: `data-video` (public_id de Cloudinary,
  que saca la portada del primer fotograma) o `data-video-src` (archivo
  nuestro, que necesita `data-video-poster` hecho a mano). `data-video-dur`
  pinta la duración sobre la portada.
- **La portada se escoge, no se toma del segundo cero.** Los dos videos
  arrancan en la portada del sitio, así que sus miniaturas salían idénticas.
  La de «crear tu ruta» se sacó del segundo 62, donde se ve el cajón de la
  ruta con sus cuatro paradas.
- Los **botones de Wikiloc de las fichas** (Cascada de Siscata, Mirador El
  Pedregal) no tienen nada que ver con esto y siguen funcionando. Lo que se
  quitó fue la **tarjeta de video** de Wikiloc, que nunca tuvo video.

**El service worker sirve archivos viejos al probar en local.** Si un cambio
en `app.js` o `styles.css` «no aparece», casi siempre es eso: hay que
desregistrar el SW y borrar los cachés, o subir la versión.

**Cloudflare no sirve peticiones `Range`** para archivos estáticos: no manda
`Accept-Ranges` y responde 200 en vez de 206. Comprobado otra vez el 3 de
septiembre de 2026 pidiendo `bytes=1000000-1000999` de un video: contestó 200
con los 19 MB enteros. Por eso el himno y **los dos videos se reproducen pero
no se pueden adelantar**: el navegador solo puede ir de corrido desde el
principio. Con `+faststart` arrancan rápido y duran poco más de un minuto, así
que se aguanta; si algún día entra un video largo, hay que servirlo desde un
sitio que sí responda 206.

**`gen_seo.js` con fichas sin fotos ni coordenadas:** omite `geo` e `image`
del JSON-LD y las metas `geo.position`/`ICBM`, cambia «Cómo llegar» por
«Preguntarle al guía local», oculta la sección de fotos, y la portada social
de cada categoría toma **el primer lugar que sí tenga foto**.

**En este PC:** los heredocs de bash se comen las barras invertidas — para
scripts largos, usar la herramienta Write. Y `io.open(p,"w")` **trunca antes
de escribir**: si el `.write()` falla, el archivo queda en cero bytes. Escribir
a temporal y `os.replace`.

---

### Las coordenadas del pueblo: una sola cifra (v200)

**7.29968 / −72.49452.** Es el Parque Principal, medido. Va en tres sitios y
tienen que decir lo mismo:

```
files/index.html   JSON-LD  TouristDestination.geo   <- lo que lee Google
files/pueblo.html  JSON-LD  Place.geo
files/data/guia.json  ES y EN                        <- lo que lee el modelo
```

Hasta la v200 los tres decían **7.3167 / −72.4833**, que es la cifra
redondeada de los directorios genéricos y cae **2,4 km** fuera del pueblo.
Ese es el punto con el que Google arma el panel del municipio y lo ubica en
el mapa de resultados, y era el que el asistente le daba al visitante. Este
archivo ya traía la buena en «Datos del municipio»; nadie las comparó.
**Si se toca una, se tocan las tres.**

### Ninguna cifra en el hero sin ficha que la respalde (v200)

El hero y el `og:description` decían «Cascadas de hasta 100 metros». Ninguna
de las 116 fichas menciona una altura: la única del sitio son los 25 metros
de la copa del samán. Se quitó. **Antes de escribir un número en la portada,
tiene que estar primero en la ficha del lugar, con su fuente.** La portada es
lo único que ve quien comparte el enlace por WhatsApp; si ahí hay un dato
inventado, el sitio entero deja de merecer confianza.

### El candado del chat (v200)

`worker-chat.js` corría `env.AI.run` **sin ningún límite de peticiones**. Lo
único que lo protegía era comparar el `Origin`, y un `Origin` se escribe a
mano con una línea de `curl`. Peor: la guía del municipio y los lugares
llegaban **desde el navegador** y se pegaban tal cual en las instrucciones
del modelo, así que con el `Origin` puesto cualquiera mandaba su propio
contexto y su propia pregunta. Era una IA gratis a cuenta de la factura.

Tres cerrojos, todos dentro del worker:

- **`dentroDelCupo(ip)`** — 8 preguntas por minuto y 60 por hora, contadas en
  la memoria del isolate. No hay nada que configurar. No es global (Cloudflare
  puede levantar varios isolates), pero como cada visitante cae casi siempre
  en el mismo centro de datos, ataja el abuso real. Si además se crea el
  binding **`RATE_LIMITER`** en el panel, el código lo usa y el límite pasa a
  ser global de verdad.
- **`guiaDelSitio(lang)`** — la guía maestra ya no viene del cliente: el
  worker lee `/data/guia.json` del propio sitio y la cachea una hora. El
  cliente sigue mandando `body.guia` y el worker **la ignora**; se dejó así a
  propósito para que nada se rompa mientras el worker no esté pegado.
- **`MAX_CTX_CHARS = 34000`** — el sitio se autolimita a 30.000 caracteres
  (`CTX_PRESUPUESTO` en `app.js`), pero el worker aceptaba hasta 468.000
  (130 lugares × 6 campos × 600). Eso no era un prompt, era una factura.

**Los tres workers se pegan a mano en el panel de Cloudflare** (están en
`.assetsignore`, no se despliegan con el sitio). Un cambio en `worker-chat.js`
no llega solo por hacer push.

### Una ficha puede estar completa y no tener punto en el mapa (v201)

El **Centro de Rehabilitación** entró completo —diez fotos, descripción larga,
datos oficiales— y **sin coordenada**, porque nadie había ido a la puerta a
tomarla. Estuvo así un día: José la levantó y en la v202 ya tiene su pin
(7.299937 / −72.493739, a 41 m del templo). La regla se queda escrita porque
volverá a pasar, y porque el código ya la soportaba:

- `pendiente: true` significa **no hay contenido**. Pinta el aviso «ficha
  pendiente», esconde el bloque de reseñas y `check_rutas.js` prohíbe usarla
  como parada. Se quita cuando hay contenido, no cuando hay pin.
- **Sin `lat`/`lng`** el generador ya se protege solo: `tieneCoord` cambia el
  botón «Cómo llegar» por «Preguntarle al guía local», omite `geo.position` y
  el `GeoCoordinates` del JSON-LD, y `pines_mapa.js` **no la toca**. El botón
  «Verlo en el mapa» sigue sirviendo: `?lugar=ID` abre el visor de fotos, no
  el mapa, así que no depende de la coordenada.

No inventes una coordenada «aproximada» para que no quede el hueco. Eso es
justo lo que se corrigió en la v198 y en la v200. **Esperar un día a que
alguien camine hasta la puerta cuesta menos que un pin equivocado.**

Lo mismo con las horas. El Centro abre «lunes a viernes, en horario de
oficina» y así quedó escrito, sin inventar el 8:00–12:00 y 2:00–5:00 que uno
supondría: es lo que se confirmó y no más. Y a Ateca se le había caído la hora
de cierre en la v201 justamente por eso; volvió en la v202 cuando el negocio
la confirmó.

### Fotos de pacientes en la puerta de un centro de salud (v201)

De las once fotos del Centro de Rehabilitación se publicaron diez. La que
falta es la única toma del edificio completo, y se cayó porque en la entrada
hay dos personas sentadas, de frente, reconocibles. Son pacientes en la puerta
de un servicio de salud: publicarlas es publicar **quién fue a terapia**, que
bajo la Ley 1581 es dato sensible. No hay consentimiento firmado. El letrero
se ve igual de bien en la foto del muro.

La regla de siempre —revisar cada foto a tamaño completo antes de hornear—
aquí tiene un filo extra: en salud no basta con que la persona no sea el tema
de la foto.

### Textos que manda el propio negocio (v201)

Ateca y EXCII mandaron su propio texto y se cambió la ficha. Dos cosas que
**no** se borran cuando eso pasa:

1. **Lo que las fotos ya dicen.** El texto nuevo de EXCII es de moda y
   accesorios, y no menciona los trámites de documentos; pero dos de sus once
   fotos son el cartel de la fachada con la lista de trámites, y sus pies los
   nombran. Se conservó el párrafo. Una ficha no puede contradecir sus propias
   fotos.
2. **Los datos ya verificados que el texto nuevo no contradice** — el nombre
   de quien atiende, por ejemplo.

Y al revés: lo que el texto nuevo **sí** contradice, manda el texto nuevo. La
hora de cierre de Ateca desapareció porque el negocio confirmó la de apertura
y no la de cierre; se prefiere el dato faltante al dato viejo.

Los emojis y el formato de pieza publicitaria no entran en `desc`: esa cadena
va literal al `<meta name="description">`, al `og:description` y al prompt del
asistente.

### Tres generadores no se pueden volver a correr a ciegas (v203)

Al ordenar la carpeta se corrieron los once generadores para comprobar que
ninguno se habia roto. Ninguno se rompio —pero tres **cambian el sitio al
volver a correr**, y eso no se sabia:

1. **`gen_pueblo.js` duplicaba los enlaces del indice** — ARREGLADO en la
   v204. Eran dos fallos encadenados: los `<a>` de «El libro completo» y «La
   biblioteca» se **añadian** en vez de reemplazarse, y al borrar la seccion
   vieja del libro quedaba huerfano el salto de linea que la seguia, que el
   paso 5 volvia a poner. Sumaba dos lineas por corrida. Ahora `reemplaza()`
   se lleva el hueco al borrar, y los dos enlaces se limpian antes de
   insertarlos. **Comprobado corriendo el generador cuatro veces: el archivo
   sale identico byte a byte las cuatro.**
2. **`gen_antiguas.js` borraba el beacon de analitica** — ARREGLADO en la
   v204. La linea de Cloudflare Web Analytics la ponia `poner_beacon.py`
   **despues**, y el generador reescribia la pagina entera sin ella: cada
   corrida dejaba `/historia/fotos-antiguas` sin medir, en silencio. Ahora el
   beacon va dentro de la plantilla del generador, igual que en `gen_seo.js`.
3. **`gen_mapa.js` y `pines_mapa.js` solo tocan la fecha y el numero de
   version.** Esto es lo *bueno*: se volvieron a calcular los 97 pines desde
   cero y salieron en el mismo pixel. La proyeccion es estable.

Y un cuarto, que no es fallo: **`verificar_libro.js` reporta el MP3 del himno
como «pagina ausente»**. Es un comprobador de enlaces que no distingue una
pagina de un archivo de medios. El MP3 esta y responde 200. No lo persigas.

### Una ficha puede publicar la misma foto dos veces (v203)

**Tienda Alex** mostraba diez fotos que eran cinco repetidas: la ficha se
lleno dos veces con el mismo material y hasta con pies distintos para la
misma imagen —uno decia «Fachada» y el otro «Fachada nocturna», sobre una
foto de dia—. Se vio ordenando la carpeta, no mirando el sitio.

**Como se comprueba:** cotejar por tamaño y luego byte a byte todo lo que
hay en `horneado/`, y cruzar cada `public_id` con la ficha que lo usa. Dos
identicos en **la misma** ficha es un fallo; en **dos** fichas puede estar
bien —`estadero-mirador-06` y `hospedaje-mirador-01` son el mismo edificio
y ahi si corresponde.

Cuando sobra un juego, **el que se queda se elige por los pies, no por el
numero**: gana el que describe lo que de verdad se ve en la foto.

### `/en/town` NO es un espejo de `/pueblo`, y es a propósito (v205)

`/pueblo` son 1.551 líneas y **la mitad la escribe `gen_pueblo.js`**: el
resumen, los quince asientos, las fichas de documentos, el crédito y —lo
importante— la **cronología de 40 hitos**, que no es un dato suelto sino algo
que el generador **calcula** emparejando cada hito con el apartado del
manuscrito que lo cuenta (ver `libro/cronologia.js`).

Espejarla en inglés obligaba a una de dos cosas, las dos malas:

1. **Copiarla a mano.** La copia se queda vieja en silencio la próxima vez que
   alguien corra `gen_pueblo.js`, y nadie se entera hasta que un dato no
   coincide entre los dos idiomas.
2. **Traducir el manuscrito.** Son 20.795 palabras del libro más las fuentes.
   Es un proyecto, no una página.

Así que `/en/town` es **la historia de Labateca para un visitante**, escrita
entera: los chitareros, la entrada de Ursúa en 1550, el auto de 1623, los
quince asientos con su explicación de por qué unos dicen doce y otros
veintiuno, la Virgen y el pleito de 1778, la serie de video y las 155 láminas.
Lo que queda detrás —el libro, la cronología, la biblioteca, el acta hoja por
hoja— **se enlaza y se dice que está en español**, con una sección propia al
final que lo declara sin rodeos en vez de dejar al lector descubrirlo a base
de clics.

Los dos `hreflang` se declaran igual: son la misma página en propósito, no en
extensión, y eso Google lo admite.

**Consecuencia práctica:** `/en/town` es un archivo **a mano**. Ningún
generador lo pisa, y por lo mismo ningún generador lo actualiza. Si cambia la
historia en `/pueblo`, hay que tocar las dos.

### Qué se puede traducir, y qué no (v207)

Antes de traducir una página de historia hay que mirar **con qué derecho
está publicada**. Está en el campo `alcance` de `libro/fuentes.js`:

| `alcance` | Qué es | ¿Se puede traducir? |
|---|---|---|
| `completo` · compilación de José | Ficha escrita por él sobre otra obra | **Sí.** Es suya |
| `completo` · Pabón | Obra de Silvano, aquí con su permiso | **Sí, desde el 11 sep 2026** |
| `completo` · anterior a 1930 | Ancízar 1853, por ejemplo | **Sí**, dominio público |
| `citas` | **Pasajes citados, no la obra** | **NO** |
| `existente` | El acta de 1623 y su transcripción | Ver abajo |
| `externo` | PDF de acceso abierto de un tercero | **No es nuestro** |

**Silvano Pabón autorizó la traducción de sus textos el 11 de septiembre de
2026** (confirmado por José). Antes de esa fecha su permiso cubría solo la
publicación en español, que es un derecho distinto. Sus cuatro obras son la
investigación seria del municipio y suman 11.090 palabras.

**Citar está permitido; traducir una cita y publicar la traducción crea una
obra derivada**, que es otro derecho y no lo tenemos. Las tres bajo `citas`
—`corazon-de-mis-recuerdos`, `vivencias-en-mi-pueblo` y `redactando-14`— no
se traducen, y son 46.288 palabras de las que parecían pendientes.

Y una que parece fácil y no lo es: **el acta de 1623**. El documento es de
dominio público, pero la **transcripción paleográfica es obra de Silvano**, y
además el valor de esa página es que *conserva la grafía de su época*.
Traducirla destruye justo lo que la hace útil. Si algún día se hace, se hace
como una edición académica: el acta en su español de 1623 y el aparato —qué
dice cada folio— en inglés.

**Dentro de una ficha que sí se traduce, las citas textuales de terceros se
quedan en español.** Es lo normal en un texto académico y evita convertir la
cita en obra derivada. En el JSON se marcan con `"original": true`.

### `gen_anexos_en.js`: por qué es un generador aparte (v207)

`gen_anexos.js` comparte `libro/render.js`, `libro/plantilla.js` y
`libro/escanear.js` con `gen_libro.js`, `gen_biblioteca.js` y `gen_pueblo.js`.
Meterle un idioma a esos módulos toca **cuatro generadores de golpe**, y tres
escriben páginas ya publicadas y correctas.

Así que el inglés va en un archivo aparte y **aditivo**: si no hay traducción,
no escribe nada, y el lado español no puede romperse por nada que pase allí.
Lo único que reutiliza es `cuerpo()` de `render.js`, que convierte los bloques
`{t,x}` en HTML y no asume idioma.

```
libro/anexos/<obra>.json        ← el texto en español (ya existía)
libro/anexos-en/<slug>.json     ← la traducción; un archivo por página
node gen_anexos_en.js           → files/en/history/<slug>.html
```

El JSON inglés lleva `slug` (la URL), `slugEs` (su hermana), los datos de
cabecera y `bloques`. **El generador aborta** si falta un campo o si la
hermana española no existe: un `hreflang` que apunta a una página que no está
es peor que no tenerlo.

**Lo que entra solo, sin tocar nada más:**

- El `hreflang` de la página **española**: `gen_anexos.js` lee
  `libro/anexos-en/` y pasa `alternos` a `cabeza()`. Ese parámetro es
  **opcional**: sin él la salida es idéntica a la de siempre, por eso se pudo
  añadir a `plantilla.js` aunque dependan de él cuatro generadores.
- Su entrada en el **sitemap**: `gen_seo.js` también lee ese directorio. No
  hay lista a mano, que es justo lo que se desincroniza.

Lo único manual es enlazarla desde `/en/town`.

**Dos avisos que costaron un susto cada uno:**

- **El `hreflang` solo entra solo si la página española la escribe
  `gen_anexos.js`.** Las de `alcance: existente` —`pueblo-de-indios` y
  `auto-1623`— son **a mano**, y a esas hay que ponerles el `hreflang` a
  mano también. En `pueblo-de-indios.html` queda dicho en un comentario,
  justo encima.
- **El generador aborta si encuentra un carácter imposible.** Traduciendo
  se coló dos veces un ideograma CJK suelto en mitad de una frase —«the
  forced移 relocations»—. En 3.600 palabras eso se le pasa a cualquier ojo;
  al generador no. `IMPOSIBLES` en `gen_anexos_en.js` corta la corrida,
  nombra el archivo y el bloque y muestra las cuarenta letras de alrededor.
  Probado a propósito metiendo un U+4E00: aborta con salida 1.

### «Dominio público por su antigüedad» no existe (v212)

`/historia/valle-de-las-angustias` publica **el libro entero** —45.494
palabras— y lo hacía bajo un aviso que decía «Obra en **dominio público** por
su antigüedad». **Eso no es como funciona la ley.** Colombia protege hasta
**80 años después de la MUERTE del autor** (Ley 23 de 1982, art. 21, como
quedó con la Ley 1915 de 2018), no después de la impresión. La fecha de
impresión no dice nada por sí sola.

**Lo que se sabe del Pbro. Samuel Ramírez R.:**

- Fue **párroco de Labateca**. Consta en **1916** —mandó enmarcar el lienzo,
  y así lo cuentan tres transcripciones distintas del proyecto— y en **1924**,
  cuando fue a Toledo a comprar el sitio de la aparición.
- Publicó «Valle de las Angustias» en **1922**, Imprenta Diocesana de
  Pamplona, con prólogo del **padre H. Rochereau**, o sea que eran
  contemporáneos en la diócesis.
- **No se ha podido establecer cuándo murió.** Se buscó el 12 de septiembre
  de 2026 en la web, en catálogos de biblioteca y en las propias
  transcripciones del proyecto. Nada.
- Para que la obra estuviera libre hoy, tendría que haber muerto **en 1945 o
  antes**. Un hombre que ya era párroco en 1916 nació hacia 1885 o antes;
  morir en 1945 le habría dado unos sesenta años. **Posible, pero no
  comprobado, y lo no comprobado no se afirma.**

**Lo que se hizo:** el motivo del dominio público se escribe ahora en el campo
`dominioPublico` de `libro/fuentes.js`. Sin motivo, `gen_anexos.js` **no lo
afirma**: pinta `AVISO_SIN_FECHA`, que dice qué se sabe, reconoce que falta el
dato y pide ayuda para conseguirlo. Ancízar lo tiene escrito —murió en 1882—
y su página sigue diciendo dominio público, que ahí sí se sostiene.

**Dónde está el dato, si alguien va a buscarlo:** en el **archivo parroquial de
Labateca**, que el proyecto ya usa para el Libro de Cofradías 001, y en la
**necrología del clero de la diócesis de Pamplona**. La muerte de un párroco
queda registrada. Es un dato de archivo, no de internet.

**Y una nota de método:** esto se encontró buscando si se podía *traducir* la
obra. La pregunta destapó algo mayor —que ya se estaba publicando entera bajo
una afirmación que no se podía sostener—. Vale la pena revisar los derechos
**antes** de publicar, no cuando a alguien se le ocurre traducir.

### El archivo fotográfico tiene autor, y no es anónimo (v213)

Durante meses los pies de `/historia/fotos-antiguas` dijeron **solo lo que se
veía** —«un puente colgante», «la foto más enigmática del lote»— porque las
copias llegaron sin una sola anotación. El aviso de la página lo decía así:
*«Poner los nombres es el trabajo que sigue, y ese no lo hace nadie sentado
frente a una pantalla.»*

Ese trabajo se hizo. El grueso del archivo lo fotografió **Juan de la Cruz
Peñaloza Orozco, «Juan Puyas»**, con una **Rolleiflex de 120 mm**, y su hijo
**Francisco Javier Peñaloza Jaimes, «Guatoso»**, reconoció copia por copia qué
muestra cada una. En la v213 entraron **43 pies nuevos**: el puente resultó ser
el de la Caulla con Blanca Jaimes de Peñaloza en 1956, y la foto enigmática
resultó ser una **ternera a la llanera en homenaje a monseñor Luis García**.

**Cómo se escribieron:** no se borró la descripción visual, se le antepuso la
identificación. Si alguien duda del nombre, la descripción sigue sirviendo para
reconocer la foto.

**El crédito va acotado, no en bloque.** Decir «todo el archivo es de él» sería
cómodo y falso: la vista aérea en color (052) lleva en el margen la firma de un
estudio —**«Foto Sácaregui»**— y las copias en color con fecha de cámara de
**2003** son de cuarenta años después.

### La autorización del FOTÓGRAFO no desbloquea a los RETRATADOS (v213)

Esto hay que tenerlo claro porque es fácil confundirlo, y se confundió.

Que la familia del autor autorice **resuelve el derecho de autor** sobre las
fotografías —y el derecho de imagen **de él**, que aparece en cinco—. **No
resuelve el derecho de imagen de las demás personas retratadas**, que es de
cada una y no del fotógrafo.

Las **73 fotografías retenidas** no están fuera por autoría: están fuera
porque **una persona identificable es el asunto de la foto y puede estar
viva** —y 24 de ellas son **menores**—. Ver `notas_rest/retenidas.txt`, donde
cada una lleva su motivo. Esas siguen retenidas.

Lo que sí cambia, y conviene mirarlo una por una: hay diferencia entre un
**retrato de estudio de un niño identificable** y una **multitud en una
procesión pública**. Lo segundo se puede revisar caso por caso; lo primero no.

### La copia que estaba al revés se gira en la URL (v213)

Dos copias se publicaron años al revés: la **035** y la **052**. No se vuelven
a subir dadas la vuelta —el original de Cloudinary queda intacto—: se marcan
con `giro:180` en el catálogo y `gen_antiguas.js` le añade **`a_180`** a la
transformación. Una línea.

**Cómo se comprobó la 052, que es una vista aérea y no se ve a simple vista:**
recortando la firma manuscrita del margen y girándola. Al derecho se lee «Foto
Sácaregui»; como estaba, era garabato. **Una foto sin arriba evidente se
orienta por lo escrito, no por la intuición.**

### 1961 contra 1964: la placa gana (v213)

La familia recuerda la construcción del Palacio Municipal **en 1964**. Pero la
ficha de la Alcaldía **ya publica la fotografía de la placa de bronce** de la
entrada, que dice **«agosto 7 de 1961»**, y una placa así marca la entrega de
la obra —con lo cual una foto del edificio **en obra** sería *anterior* a esa
fecha, no posterior.

El pie no afirma ninguna de las dos: dice que la familia la recuerda en los
sesenta, da el dato de la placa y remite a ella. **Cuando la memoria y un
documento fotografiado no coinciden, se publican los dos y se dice cuál es
cuál.**

### El preset sin firma de Cloudinary NO sobrescribe (v214)

Se rehornearon las fotos de El Pedregal desde los originales de 12,2 MP y se
subieron con el mismo `public_id`. **Cloudinary las aceptó, respondió OK y no
cambió nada**: con el preset sin firma `overwrite` no está permitido, así que
devuelve el asset que ya existía. Si no se mira, uno cree que subió.

**Cómo se detecta:** el script imprime el tamaño que **Cloudinary reporta**,
no el del archivo local. Si dice 1600x900 y acabas de hornear 2400x1800, no
sobrescribió. Comprobarlo siempre con `fl_getinfo`:

```
https://res.cloudinary.com/dwotodtoa/image/upload/fl_getinfo/labateca/<id>
```

**Qué hacer:** subir con **id nuevo** y apuntar la ficha ahí. En El Pedregal
las seis que cambiaban de contenido entraron como `pedregal-16` a `-21`. Las
viejas quedan huérfanas en Cloudinary, que no cuesta nada y no se puede
borrar desde aquí —no hay API Secret—.

### Cómo salen las fotos en mejor calidad (v214, corregido en v215)

Tres cosas, en orden de impacto:

1. **WhatsApp es el cuello de botella en el origen.** Mandada «como foto»,
   una toma de 4032x3024 llega a **1600x900**. Mandada **como documento**,
   llega entera. De las seis fotos que tenía El Pedregal, cuatro eran copias
   comprimidas teniendo el original de 12,2 MP en la misma carpeta.
2. **El sitio nunca pide más de 1.600 px** —el visor grande, en `app.js`—. Un
   maestro de **2.400 px** cubre eso con margen. Más no aporta y pesa.
3. **`c_limit` siempre que se pida solo un ancho.** Un `w_1600` a secas es
   `c_scale`, que **amplía**: de los 614 originales del sitio, 355 miden menos
   de 1.600 px de ancho, y la-pena-03 (540 px) salía inflada casi al triple.
   Hasta la v214 el visor lo hacía así; en la v215 lleva `c_limit`.

### Los workers y el cupo compartido de D1 (22 dic 2026)

- `worker-cms-auth.js` **ya está instalado** (versión d804b152; la anterior es
  289e86fb). `worker-reviews.js` **también, desde el 26 dic 2026** (versión
  3261affd; la anterior es d222cbec).
- **`labateca-reviews` devuelve 1101 cuando la cuenta agota las 5 millones de
  lecturas diarias de D1.** El 22 de diciembre las gastó `soul-os-db`, que vive
  en la misma cuenta; Labateca usó 36. Se caen reseñas, visitas y contador de
  contactos hasta las 7:00 p. m. (0:00 UTC). Las cifras de `/stats` pueden
  quedar por debajo de lo real.
- El editor de Cloudflare solo recibe clics con la ventana del navegador en su
  tamaño normal, sin emular otro ancho.

### v226 (26 dic 2026): atajos, tabla de buses, feria y menú

- **Buses:** la hora vive en `horario` (prosa) y `salidas` (tabla) de
  `conductores.json`, y además en `hl_cucuta_d`/`hl_pamplona_d` de `index.html` y
  `app.js`. `gen_seo.js` arma la tabla de `/transporte` y `/en/transport` entre
  marcas `GEN_SEO:BUSES` y **falla si una copia no coincide**.
- Los toques al WhatsApp de cada bus se cuentan como `bus-<id>` en `/stats`.
- **Feria:** `eventos.json` admite `nota`, `viaje` (enlaces a dormir y llegar) y
  `aviso` con `desde`/`hasta`, que pinta la franja de la portada y se quita sola.
  Cuando la Alcaldía dé las fechas se cambian `nota` y `aviso`. No inventarlas.
  **v227 (28 dic 2026):** del 11 al 15 de febrero de 2027, según el anuncio de la Alcaldía en
  su Instagram. Falta la programación por días. Pasada la feria, volver `fecha` a «Febrero».
- **Menú:** entre 1101 y ~1430 px el botón EN y «Mi ruta» se salían de la pantalla
  porque `.nav-bus` se declara después de su regla de 1240 px. La corrección va al
  final de `styles.css`.
- El Pedregal abre todos los días avisando antes; `rutas.json` decía fines de semana.
- **Web Analytics, 30 días al 26 dic:** 160 visitas y 200 páginas (muestreado a
  decenas): Colombia 110, Estados Unidos 50; 100 en celular.

### Afiches de Canva a 300 ppp (22 dic 2026)

17 de los 68 afiches se rehicieron a 2550x3300 (los otros 51 siguen a
1700x2200): Son Delicias por el teléfono y 16 con las fotos `-hd`. Tras cambiar
fotos en Canva, **exportar a 2550x3300 y comparar con el anterior**: un guardado
dio error 502 y Canva conservaba las fotos viejas. En `entregables/pdf-afiches`
van los 68 sueltos y `TODOS-LOS-AFICHES.pdf`; los 68 QR se leyeron con
`zxingcpp` y cada uno abre el lugar de su archivo.

Fotos principales que saldrán blandas impresas, sin original:
`villa-de-las-flores-04` (575 px, la peor), `cielo-isabella-01` y
`galactic-01b` (900 px).

**Folletos y tríptico regenerados el 22 dic 2026** con las fotos `-hd`. Los
horarios del tríptico están escritos a mano en `gen_triptico.py`: si cambia
`horas` en `places.json`, hay que cambiarlos también ahí (Ateca salía sin su
horario de domingo). **No imprimir todavía el tríptico ni el folleto B**: nombran
negocios sin autorización completa (Donde Conchita, Varimania, Maxipan; La Peña).

### 136 fotos cambiadas por su original (v225, 22 dic 2026)

Las que medían 720x1280 venían de WhatsApp; el original estaba en el celular y
ahora vive en `C:\rafa\FOTOS_CELULAR\2026`. Entraron con **sufijo `-hd`**
(`labateca/cascada-lirgua-02-hd`), a 2.400 px, sin EXIF y sin tocar el orden ni
los pies. Las viejas siguen en Cloudinary sin que nadie las use. Quedan **144
fotos pequeñas** cuyo original no apareció.

**Al subir la calidad se empieza a leer lo que antes era mancha.** Cinco llevan
difuminado propio y no se deben reponer desde el original sin repetirlo:
`supermercado-campesino-05` (clientes en la pantalla de las cámaras),
`frikarnes-02` y `-03` (QR de pago; en la 03 también un cuaderno),
`americana-carnes-01` (cuaderno) y `sonia-villamizar-02` (tarjeta personal).

### Las fotos de las fichas salían recortadas y borrosas (v215)

José lo vio así: *«las fotos se ven desenfocadas, y no se ven completas»*.
Eran tres fallos apilados, y el peor no era de Cloudinary sino del CSS.

1. **El atributo `height` le gana a `aspect-ratio`.** La etiqueta llevaba
   `width="800" height="600"` y el CSS `width:100%;aspect-ratio:4/3` **sin
   `height:auto`**. El navegador convierte `height="600"` en `height:600px`, y
   `aspect-ratio` solo actúa si una de las dos medidas es `auto`: cada foto
   salía en una celda de **390x600** con `object-fit:cover`, que le cortaba
   los lados **y** la ampliaba. Las tarjetas `.lista` igual (380x400 en vez de
   16:10). **Toda regla `img{width:100%;aspect-ratio:…}` necesita `height:auto`
   si la etiqueta trae `width`/`height`** —y los tiene que traer, por el CLS—.
2. **Una sola caja para fotos de todas las formas.** El **81 %** de las 614
   fotos son verticales, y la caja 4:3 con `c_fill` cortaba el **48 %** de la
   foto promedio. Una caja vertical fija tampoco sirve: deja las horizontales
   con 40 % de relleno. Ahora **cada foto lleva su caja** (`caja()` en
   `gen_seo.js`, acotada entre 5:8 y 8:5) y se pide con `c_limit`. Relleno
   medio: **8 %**, y solo en las más alargadas.
3. **El visor estiraba**, ver el punto 3 de arriba.

**Las medidas viven en `data/fotos_dim.json`** y las llena
**`node medir_fotos.js`**, que solo consulta las que faltan. Si una foto nueva
no está medida no se rompe nada: sale en caja 4:5 y `gen_seo.js` avisa con
`OJO: N foto(s) sin medir`.

**Qué NO cambió, a propósito:** las tarjetas `.lista` y las de la app siguen
con `c_fill` 16:10 —son portadas, y ahí recortar es lo correcto—, igual que
la `og:image` de 1200x630 y el logo.

**Trampa al comprobarlo en el navegador.** Con `srcset` y descriptores `w`,
`img.naturalWidth` **no** es el ancho del archivo: es el corregido por
densidad, más o menos lo que dice `sizes`. Eso da «ampliada x1,94» donde no
hay ampliación. Los píxeles reales se sacan cargando `img.currentSrc` en un
`new Image()` sin `srcset`. Medido así, en móvil de 375 px a densidad 2 las
15 fotos del Pedregal llegan a 0,75–0,84x: siempre reducidas, nunca estiradas.

### Segunda tanda de Guatoso: identificar también es corregir (v216)

Llegaron **~125 identificaciones más**, casi todas del segundo lote. Viven en
`notas_rest/notas.js` y `partidas.js` —la fuente— y salen a la página con
`node gen_catalogo2.js`; **nunca se editan en `catalogo_lote2.js`**, que se
regenera. El script que las metió es `pies_guatoso_2.js`, en `scripts-hechos/`.

**La identificación desmintió varias descripciones hechas a ojo**, y ahí se
corrigió en vez de sumar: la «religiosa» de la 2122d es **una niña vestida de
monja**; el «laboratorio» de la 2108d es el secretario de la Alcaldía
**sirviendo aguardiente**; el «monumento del Jueves Santo» (2073a-b) es **al
Sagrado Corazón**; y nueve fotos **no son de Labateca** —Pamplona (2068a,
2078a, 2111a, 2116d), Toledo (2059, 2068b, 2076b, 2113d) y Chitagá (2114b)—.

**Los cruces con el libro también se habían equivocado.** El de la 2121b le
ponía al «obispo» el nombre de uno de los dos prelados del libro; es **el
arzobispo de Nueva Pamplona** y el cruce se quitó. El de la 2036 decía que la
bóveda blanca era la cúpula caída y que la foto era anterior al derrumbe; es la
bóveda de la nave, vista desde la torre en obra, y ahora cruza con **don
Jacinto Amaya**, el único arquitecto que nombran *Valle de las Angustias* y
*Vivencias en mi Pueblo*. **Un cruce es una lectura, no una prueba.**

**Se escribe «Juan Puyas»**, no «Pullas»: lo corrigió la familia.

**Dos campos nuevos en las notas:**
- `voltear` — giro **en la URL** (`a_180`, `a_-90`) sobre la foto ya subida.
  `gen_catalogo2.js` lo pasa al catálogo como `giro`. **El `giro` que ya había
  en las notas es el del horneado y no se toca**: aplicarlo otra vez daría la
  vuelta dos veces. Los seis giros se comprobaron mirando la foto ya girada.
  «Girar a la izquierda» es `a_-90`.
- `fuera` — no se publica porque es **repetida**; el texto dice de cuál. No
  cuenta como retenida ni sale en `retenidas.txt`.

**De las repetidas se queda la mejor copia, aunque la familia señale otra.**
De la primera comunión en la puerta del templo llegaron tres copias (2053,
2074b, 2111c); se pidió quitar la 2074b, pero es la más limpia —la 2053 tiene
la emulsión saltada encima de las niñas—, así que salieron las otras dos y la
2074b lleva el pie. dHash confirmó solo 3 de las 12: con copias dañadas o
recortadas distinto no alcanza. **2045, 2069a y 2104b salieron sin pareja
encontrada**, por indicación de la familia.

**Ponerle nombre a un retrato lo vuelve el retrato de alguien.** La 2075a y la
2083c son retratos posados de niños de primera comunión que la pasada de agosto
dejó publicados por descuido —son de la misma clase que la 2107c2 y la 2110c2,
que sí se retuvieron—. Al llegar con nombre y apellido quedaron **retenidas**
(`ret:"menor"`) con el pie ya escrito. Los nombres en fotos de **grupo,
procesión o fiesta** sí entran.

**Dos datos que no salieron del libro, y se verificaron antes de publicarlos:**
Cecilia Caballero de López **nació en Bogotá** según sus biografías —la familia
la recuerda de Silos: se publican las dos cosas, como con 1961 contra 1964—, y
Pamplona es **arquidiócesis desde el 29 de mayo de 1956**, lo que deja las
fotos del arzobispo en ese año o después.

**Cifras:** 237 publicadas (54 + 183), 73 retenidas (11 + 62) y 12 fuera por
repetidas. La cifra también está escrita a mano en `gen_biblioteca.js`.

### La pestaña Lugares sabe qué está abierto (v217)

José lo pidió así: *«hay lugares que no están abiertos en el día y hay otros
que están abiertos en la noche»*. Sofi Burger y Ateca abren a las 6 p. m. e
Intrínseco cierra a las 3: quien los veía al mediodía no tenía cómo saberlo,
porque el horario era solo texto.

- **Una segunda fila de filtros** que se suma a la de categorías: *A
  cualquier hora · Abierto ahora · De día · De noche · Solo fines de
  semana*. Y cada tarjeta con `horas` lleva su estado: «Abierto · cierra 10
  p. m.», «Cierra pronto», «Cerrado · abre el viernes 3 p. m.», «Abre con
  aviso previo». Se refresca sola cada minuto, sin repintar las fotos.
- **Las definiciones son de José** (15 sep 2026): **de noche es desde las 6
  p. m.** —cuenta si atiende por lo menos una hora después—; **el fin de
  semana del pueblo es viernes, sábado y domingo**, y eso es lo que quiere
  decir «fines de semana hasta las 2 a. m.» en los bares; y **los festivos
  cuentan**. «De noche» ordena por la hora de cierre: los bares arriba.
- **Todo en hora de Colombia**, no en la del celular del visitante.
- **Festivos:** los calcula `hrFestivos()` —fijos, Ley Emiliani, Pascua— y,
  desde 2026, el **9 de julio, Virgen de Chiquinquirá (Ley 2578 de 2026)**,
  que también se corre al lunes (en 2026 fue el 13 de julio). Un festivo
  usa las franjas que dicen `fe`; si el lugar dice `fe cierra`, no abre; si
  no dice nada, cuenta como el día de la semana que es, y la página avisa
  arriba que ese día el horario puede cambiar. **`fe cierra` se puso solo
  donde es seguro:** Maxipan, que lo dice su horario, y Alcaldía,
  Concejo, Registraduría, Juzgado, Personería y Banco Agrario, porque un
  festivo no es día hábil.
- **El código vive en un solo bloque** —en `horario.js` desde la v219—,
  entre `HORAS:INICIO` y `HORAS:FIN`, sin DOM ni variables de fuera. **`check_horas.js` ejecuta ese
  bloque tal cual** y le corre pruebas con momentos fijos: Miami Bar un
  sábado a la 1:30 a. m., Tercer Tiempo y Maxipan un lunes festivo, la lista
  de festivos de 2026. Con `--a "2026-09-19 21:30"` lista qué saldría
  abierto a esa hora.
- **Lo que no tiene `horas`, a propósito:** cultura y casi toda naturaleza
  —«visita durante el día» o «abierto siempre» no son horarios de atención—.
  En los filtros de horario no salen, y la página dice cuántos quedaron fuera.
- **Lo que José confirmó y cambió textos:** Antaño, Fama El Corral,
  Automercado Karen, EXCII y Supermercado La Y abren todos los días; Casa del
  Anciano y Personería, de lunes a viernes. **Galactic Bar tiene el horario
  de Teca Bar La Barra**: su ficha decía «fines de semana 8 a 8, entre semana
  reservas para grupos», y se corrigió también en `desc` y `recomendacion`.
  **El Pedregal y Donde Conchita están normalmente abiertos, avisando
  antes**; el Pedregal decía «fines de semana». Los scripts, en `scripts-hechos/`:
  `poner_horas.js` (los datos) y `parche_horario_v217.js` con su `.txt`
  (el código).
- **Lo que José completó en la v218:** Alcaldía, Servicios Parroquiales y
  Concejo atienden de 8:00 a. m. a 12:00 m. y de 2:00 a 6:00 p. m. **Los días
  de los dos últimos se tomaron de la Alcaldía —lunes a viernes— y José
  confirmó que no atienden sábados.** Ateca abre los domingos desde las 11:00 a. m.; se puso
  corrido hasta las 10 p. m. (`horas_v218.js`).
- **Ya no falta ningún horario de negocio:** en la v219 el Juzgado y el
  Centro de Rehabilitación tomaron las horas de la Alcaldía. **El panel del
  CMS (`admin/config.yml`) no conoce `horas`**, como tampoco conoce
  `pendiente`, `mapaFuera` ni `trailhead`.

### El estado también en las fichas, y por qué en un archivo aparte (v219)

Las **232 fichas y las 12 páginas de categoría no cargan `app.js`**, y ahí es
donde aterriza quien llega por Google: busca «Ateca Labateca» y entra a la
ficha, no a la pestaña Lugares. Por eso el cálculo salió de `app.js` a
**`files/horario.js`**, que cargan las dos clases de página —`lugares.html` e
`index.html` antes que `app.js`, y las generadas por su cuenta—.

- **El estado NO se escribe en el HTML generado.** Esa página es estática y
  está cacheada: un «Abierto» horneado mentiría a la hora siguiente. Lo que
  viaja es el horario en `data-horas`, y `pintarEstados()` pinta la etiqueta
  en el navegador, la refresca cada minuto y toma el idioma del `lang`.
- **Un archivo nuevo no puede redeclarar las constantes del viejo.** Al
  probarlo saltó `Identifier 'HR_DIAS' has already been declared`: el
  visitante que vuelve trae el **`app.js` anterior en el caché del service
  worker**, y esa carga junta los dos archivos. Dos `const` con el mismo
  nombre en la misma página es **SyntaxError y tumba el directorio entero**.
  Por eso las de `horario.js` se llaman `HORA_*`. Las `function` sí se pueden
  redeclarar. **Al partir un archivo en dos, pensar siempre en la versión
  vieja que sigue en el caché de quien ya visitó el sitio.**
- **`app.js` usa las funciones con guarda** (`typeof hrEstado === 'function'`):
  si `horario.js` no llegó, la fila de filtros por horario no se pinta y el
  resto del directorio sigue funcionando.
- **El asistente recibe el estado de ahora** (`_forAI`): «¿qué hay abierto?»
  era justo lo que no podía responder, porque no sabe qué hora es en Labateca.
- **Trampa al parchar `gen_seo.js`:** un comentario con comillas invertidas
  dentro del CSS **cierra la plantilla** y rompe el archivo. El parche
  comprobaba la sintaxis de `app.js` y de `horario.js`, pero no la de
  `gen_seo.js`; reventó al correrlo. **Si un parche toca un `.js`, que lo
  compile.**

### Las páginas de aterrizaje medían visitas y CERO contacto (v220)

La pregunta era si poner Google Analytics. La respuesta fue no —el sitio ya
tiene el beacon de Cloudflare en 301 páginas y su propio contador en D1—, pero
la pregunta destapó algo peor: **las 232 fichas y las 12 páginas de ruta no
contaban ni un solo contacto.** `trackEvent` vive en `app.js`, esas páginas no
cargan `app.js` a propósito (190 KB), y sus botones salían sin `onclick`. Todo
lo que había en `/stats` venía de la portada, `lugares.html` y el visor: justo
las páginas donde **no** aterriza Google.

- **La medición va EN LÍNEA**, en la constante `MEDIR` de `gen_seo.js`, al lado
  de `BEACON` y por el mismo motivo. No en `horario.js` —que las rutas no
  cargan, y donde un `function trackEvent` quedaría pisado por el de `app.js`
  en la portada— ni en un `/medir.js` nuevo: **el HTML va `network-first` y el
  JS va `cache-first`**, así que un archivo nuevo solo empezaría a medir cuando
  el service worker renovara su copia. En línea mide desde que aterriza el
  despliegue.
- **Delegación de eventos, no `onclick` por enlace.** Un solo listener sobre
  `[data-medir="tipo:id"]` con un objeto `visto` que deduplica por carga de
  página. Hace falta porque **el WhatsApp sale dos veces en la misma ficha**
  (el botón y la fila del `<dl>`): los dos abren pestaña nueva, así que quien
  vuelve y toca el otro sumaría 2 por una sola intención. Con la deduplicación
  el número de `/stats` significa **«visitas que quisieron contactar»**, no
  clics, que es la cifra útil con 14 visitas al día.
- **Tres tipos y ni uno más:** `ruta`, `whatsapp`, `llamar`. Se descartaron
  `correo` (5 lugares lo tienen), `wikiloc` (2) y `mapa` (es interno, y
  Cloudflare Web Analytics ya lo cuenta como vista). Con ~150-400 eventos al
  año repartidos entre 116 lugares, una columna que reporta anécdotas hace la
  tabla más difícil de leer para los tipos que sí dicen algo.
- **`llamar` llevaba meses perdiéndose en silencio.** `app.js` y
  `lugares.html` lo mandaban desde el botón del teléfono fijo, pero
  `EVENT_TYPES` en `worker-reviews.js` solo admitía dos tipos y el worker
  respondía 400; como `trackEvent` es fire-and-forget con el `catch` vacío,
  nadie se enteró. Son los 7 lugares con `telFijo`, que son los servicios del
  pueblo: centro de salud, alcaldía, policía, banco.
- **`EVENT_TYPES` es ahora la única fuente de verdad.** `/stats` pivota en
  JavaScript y arma sus columnas, totales, ventana de 7 días y `colspan` desde
  esa lista. Antes los dos tipos estaban escritos a mano en cinco sitios del
  panel, y **este worker se actualiza pegándolo a mano** en el panel de
  Cloudflare: cada tipo nuevo costaba cinco ediciones y otra pegada.
- **Las categorías no llevan `MEDIR`, y es a propósito**: sus tarjetas solo
  enlazan a la ficha, así que no hay enlace saliente que contar. Queda dicho
  en un comentario sobre `paginaGrupo()`.
- **La CSP lo permite, comprobado en vivo con `curl -I`:** `script-src` tiene
  `'unsafe-inline'` y `connect-src` tiene el worker de reseñas. Y **no hay que
  tocar `sw.js`**: la línea `if (url.hostname !== self.location.hostname)
  return;` ya deja pasar todo host externo, así que las excepciones por
  dominio de más arriba son documentales.

**Pendiente del mismo fallo:** `/transporte` y `/en/transport` **siguen sin
medir**, y ahí están los WhatsApp de los 12 conductores —el «¿cómo llego a
Labateca?», que es la conversión más valiosa para un visitante—. No cargan
`app.js`, pero ya tienen su propio `<script>` en línea (el lector de
`conductores.json`), así que el arreglo entra ahí sin archivos nuevos.

### El 22 % de los códigos QR estaba mal hecho (v221)

`qr-encoder.js` escribía **al revés el tramo vertical de la segunda copia de
la información de formato**: ponía el bit 8 en la fila `size-1` y el 14 en la
`size-7`, cuando la norma manda justo lo contrario. Son 4 módulos mal puestos
de 2.401, todos en la columna 8.

**Se descubrió de casualidad**, al generar el QR de una ficha para un afiche.
Llevaba meses sin verse por dos motivos que conviene recordar:

1. **La copia 1 estaba bien.** Un lector que la lea primero funciona, así que
   el fallo solo se nota a veces.
2. **`gen_qr.js` solo codifica la URL de la portada**, que por casualidad
   tiene esos 7 bits simétricos y salía bien. El código que lleva años pegado
   en los carteles del pueblo **nunca estuvo roto**; comprobado antes y
   después del arreglo.

Pero la página `/qr` genera los 116 carteles de lugar con ese mismo
codificador. Medido con un decodificador real sobre los 116: **26 no se
leían**. Después del arreglo, **0 de 116**.

**Cómo se diagnosticó, por si vuelve a pasar:** se generó la misma URL con una
implementación independiente (`qrcode` de Python) y se compararon las matrices
módulo a módulo, forzando cada una de las 8 máscaras. Con la máscara 6 solo
diferían 4 módulos, y los 4 caían en la franja de formato: eso descartó que los
datos estuvieran mal y señaló la línea exacta. **Comparar contra otra
implementación vale más que leer el código mirando.**

**Dos trampas al verificar un QR, las dos reales:**

- **El detector de OpenCV es inconsistente.** El mismo símbolo correcto lee a
  4, 5 y 6 píxeles por módulo y **no** a 8 ni a 12. No sirve como juez
  absoluto: si el código coincide con una implementación de referencia, está
  bien aunque OpenCV no lo lea. **La prueba que manda es escanear con un
  teléfono.**
- **No reescales un PNG de QR.** Aunque la cuenta dé exacta, el reescalado
  corre medio píxel algunos módulos y el código deja de leerse.
  `gen_afiche_lugar.py` lo resuelve remuestreando a mano: mira el centro de
  cada módulo y vuelve a pintarlo a tamaño entero.

### Cada ficha lleva su propio código QR (v224)

`gen_seo.js` pinta al final de cada ficha (`/lugar/<id>` y
`/en/place/<id>`) un bloque `.qr-ficha` con el QR de **esa misma URL**,
hecho con `qr-encoder.js` en el momento de generar (SVG en línea, sin
imágenes ni scripts nuevos, así que la CSP no se toca). Sirve para que un
visitante pase la ficha a otro celular o la guarde con una captura.

Verificado al publicar: se dibujaron los 232 SVG a PNG y se leyeron con
`zxingcpp`; 232 de 232 abren su propia ficha. Si se cambia el codificador,
**repetir esa prueba sobre todas las fichas**, no sobre una (ver v221).

Los afiches impresos de Canva apuntan a la misma URL `/lugar/<id>`: si un
`id` cambia, el afiche impreso queda roto. **No renombrar ids de lugares que
ya tienen afiche.**

### Auditoría completa (v225, 21 dic 2026)

El informe está en `documentos/AUDITORIA-2026-12-21.md`. Lo que conviene no
volver a romper:

- **El teléfono se copia del formato firmado, cifra por cifra.** Son Delicias
  estuvo desde el 18 de agosto con 315 290 8856 cuando su formato dice
  **311 529 0856**; el error pasó a la ficha, al chat y al afiche.
- **`worker-cms-auth.js` ya no usa `'*'`**: el token de GitHub se entrega solo a
  los orígenes de `ALLOWED_SITES`. `worker-reviews.js` valida la foto con
  `PHOTO_RE` y borra la IP pasado un día. **Los dos se pegan a mano en
  Cloudflare**: mientras no se peguen, en producción sigue lo anterior.
- **El velo del menú móvil usa la clase `open`**, no `show`.
- **`trailhead` manda** en todo enlace a Google Maps: tarjeta, «Mi ruta» y la
  lista de lugares fuera del mapa.
- **La foto ampliada carga en dos pasos**: 1.600 y luego 2.400 si el original
  da y la conexión no es lenta. 278 de las 627 fotos llegaron por WhatsApp a
  1.600 px o menos y no hay original mayor: pedir las nuevas «como documento».
- **met.no entrega UTC**; `_aBogota()` lo pasa a hora de Colombia.
- **Los horarios de bus están dos veces**: en `data/conductores.json` y,
  resumidos, en `data/guia.json` para el chat. Se cambian juntos.
- `404.html` lo sirve Cloudflare por `not_found_handling` en `wrangler.toml`;
  el servidor local de Python no lo muestra.

### La etiqueta de una fila no es una bandera (v220)

`gen_seo.js` decidía si escapar cada celda del `<dl>` **olfateando la
etiqueta** con `/Tel|Landline|Correo|Email|Horario|Hours/`. La etiqueta
inglesa de `telFijo` se renombró de `Landline` a `Phone` y la regex se quedó
con el nombre viejo: **las 7 fichas EN con teléfono mostraban el `<a>` crudo
como texto** —`&lt;a href=&quot;tel:…`— y el número no era clicable. Estuvo así
sin que nadie lo viera.

Ahora cada fila es `[etiqueta, contenido, yaEsHtml]` y la condición es
`f[2] ? f[1] : esc(f[1])`. **La etiqueta es texto para el visitante y cambia de
idioma; no sirve para decidir nada.**

### El horario sí se puede declarar en schema.org (v220)

El JSON-LD no llevaba `openingHoursSpecification`, y el comentario que ocupaba
su hueco decía que «el horario viene en prosa, no en el formato que pide
schema.org». **Eso fue verdad hasta la v217**, que añadió el campo `horas`,
legible por máquina. La premisa caducó y el comentario se quedó dos versiones
de más. Hoy lo declaran **92 lugares, 184 páginas**.

- **`gen_seo.js` se PRESTA `hrParse` de `horario.js` con `vm`**, con el mismo
  patrón que ya usaba `check_horas.js` (que corre antes en el orden canónico,
  así que el bloque llega probado). **No se copia la gramática:** la expansión
  de rangos tiene una rareza que invita al error —`vi-do` es viernes, sábado y
  domingo, porque corren de lunes a domingo— y una segunda copia se
  desincroniza en silencio. Si el bloque `HORAS:INICIO`/`HORAS:FIN` no está
  donde se espera, **el generador falla** en vez de escribir 232 fichas sin
  horario y que nadie lo note.
- **Lo que sobrevive del criterio viejo es la cautela, pero por lugar:**
  `horasSchema()` devuelve `null` —y no se declara nada— cuando el horario no
  se puede escribir con honestidad. `aviso` (2 lugares) se omite entero;
  `"do ?"` omite esa franja, no el lugar; si `hrParse` no entiende el horario
  devuelve `null` y esa prudencia se hereda gratis.
- Los casos: `24h` → 00:00-23:59 los siete días; `fe cierra` →
  `PublicHolidays` con `opens` y `closes` iguales, que es como schema.org dice
  «cerrado»; franja que cruza medianoche → `hrParse` devuelve el cierre pasado
  de 1440 (un bar que cierra a las 2 a. m. da 1560) y se baja con módulo.

### El PDF llevaba a un dominio que no existe (v220)

`app.js` imprimía `labateca-turismo.co` en la portada y en el pie de **cada
página** del PDF descargable. Ese dominio es **NXDOMAIN**. El mismo error se
había arreglado en `qr.html` —donde los carteles impresos del pueblo llevaban
ahí— y el PDF se quedó sin el arreglo. Ahora sale de `DIRECCION_SITIO`, que
deriva de `location.host`, así que se ajusta solo el día que haya dominio
propio. Medido con `getTextWidth`: en producción el pie ocupa 85 mm de los
166 disponibles, y la portada 67 de 174.

**Trampa al comprobarlo, y costó un rato:** el navegador ejecutaba el `app.js`
viejo **de su caché en memoria** aunque el disco, la red y el service worker ya
tuvieran el nuevo —`fetch` con `cache:'reload'` devolvía el bueno y la página
seguía corriendo el malo—. Desregistrar el SW y borrar los cachés **no basta**;
hizo falta una pestaña nueva. La forma de saberlo con certeza es preguntarle al
propio código: `generatePDF.toString().includes('DIRECCION_SITIO')`.

### La primera ficha pendiente que se levantó entera (v221)

La **Cascada Angelina** llevaba meses en `pendiente: true` con `fotos: []`.
El 29 de octubre de 2026 entró completa: **13 fotos de campo** (lote 18),
el recorrido medido sobre el track de Wikiloc —corregido, ver abajo— y la entrada marcada por José
en Google Maps. Es la primera de las ocho pendientes de naturaleza que se
cierra, y deja el patrón para las siete que quedan:

1. Hornear con `bake_lote18.py` y subir con `subir_cloudinary_lugares.py`.
2. `add_lote18.py` escribe `fotos`, `fotosCap`, `verified: true` y **borra la
   clave `pendiente`** —no la pone en `false`—, que es como están las otras
   seis fichas de naturaleza con contenido.
3. `node gen_mapa.js && node pines_mapa.js` → `pines_mapa.js` le puso
   `mapaFuera: true` solo (está a 9,9 km del centro).
4. **`node medir_fotos.js` antes del último `gen_seo.js`.** El generador avisa
   «OJO: 13 foto(s) sin medir; saldrán en caja 4:5» y hay que hacerle caso:
   son 720×1280 y en caja 4:5 se recortan.

**Dos coordenadas que se confirman entre sí.** El `trailhead` deducido del
track (7.36021 / −72.558627) y la entrada que marcó José en Maps
(7.360065 / −72.559461) quedaron a **94 m**. Manda la de José: la pone
alguien que estuvo ahí. Si alguna vez discrepan de verdad, gana el humano y
se anota por qué.

**Lo que no se puede arreglar:** las 14 llegaron por WhatsApp a **720×1280,
sin EXIF y sin GPS**. Es la mitad del `MAX_LADO` habitual (2400). No se
reescalan hacia arriba —eso solo inventa píxeles—. Si aparecen los
originales, se vuelve a hornear el lote entero.

**De 14 se publicaron 13.** Dos tomas eran la misma vuelta de la quebrada con
segundos de diferencia. Y la que lleva una persona entra porque es la única
que da escala real del salto: está de espaldas y con gorra, no es
reconocible. Queda anotado para confirmarlo con quien aparece.

### Un track de GPS tambien mide el rato de estar alli (v221)

Cazada por la auditoria previa al despliegue, y por poco se publica.

De la traza de Wikiloc de la Angelina salié con «3 km a pie, 50 minutos,
148 m de desnivel». La auditoría lo tumbó con una sola cuenta: **las propias
coordenadas de la ficha dejan la cascada a 271 m en línea recta del sitio
donde se dejan los carros**. 3.000 m de camino para 271 m de distancia es 11:1,
y eso no es un sendero.

Al volver a los 4.280 puntos quedó claro. Había partido el track **por
velocidad** y llamado «caminata» a todo lo que iba a menos de 6 km/h. Pero
llegan a la cascada en el **km 1,33** del tramo a pie, a los 26 minutos; los
1,6 km y 24 minutos que siguen son **moverse por el sitio** tomando las fotos
del lote 18. Nunca se alejan más de 278 m del carro.

| | publicado (mal) | real |
|---|---|---|
| a pie | 3 km | **1,3 km** |
| tiempo | 50 min | **26 min** |
| desnivel | 148 m | **+61 m acumulado** |
| altitud del parqueo | 2.488 m | **2.470 m** |

Es **el mismo error dos veces, a dos escalas**. Ya habíamos cazado que Wikiloc
anuncia «13,47 millas, dificultad difícil» porque suma el trayecto en carro.
La suma de más que se escapó fue la de adentro: el rato de estar allí.

**La regla:** un track no mide un recorrido, mide **lo que hizo el GPS**. Antes
de publicar una distancia sacada de una traza hay que separar tres cosas
distintas —llegar, recorrer y quedarse— y la prueba barata que las separa es
**comparar la distancia del camino con la distancia en línea recta entre sus
extremos**. Por encima de 3:1 o 4:1 en terreno abierto, algo sobra. También
sirve mirar la distancia al punto final a lo largo del tramo: si baja a casi
cero y luego vuelve a subir, ya llegaron y están dando vueltas.

Publicar de más también hace daño: 3 km y 50 minutos espantan a quien habría
hecho sin problema una caminata de 1,3 km y 26 minutos.

**Y la entrada que marcó José en Google Maps cayó a 10 m del punto 2.833 del
track**, justo donde la velocidad se desploma de 13,8 km/h a 2,1 km/h. El
humano y el GPS coincidieron; el que se equivocó fue el análisis.

### Una foto vertical en una caja apaisada pierde la mitad (v221)

En el tríptico, `pedregal-17` (900×1600, vertical) caía en una caja de
1017×889 (apaisada). `encaja()` tiene que tirar el **49 % del alto**, y con
`foco=0.62` el borde superior cortaba justo por el caserío: desaparecía el
pueblo, que era **toda la gracia de la foto** —el plato de la casa con
Labateca al fondo—. Con `foco=0.45` entran la iglesia, el valle y las lomas,
y lo que se cede es el filo de abajo del plato, que no cuenta nada.

La regla general: **cuando la fuente es vertical y la caja es apaisada, el
`foco` no es un ajuste fino, decide qué mitad de la foto se publica.** Antes
de fijarlo conviene mirar la fuente entera y preguntarse dónde está el tema.
Y si el pie dice lo que se ve —ahora dice «con el pueblo al fondo»—, el pie
también es una prueba: si el recorte se lo come, el pie miente.

El mismo `pedregal-17` sale en el mosaico de 12 del folleto A5 con `foco=0.45`
compartido por las doce; ahí el pueblo queda pegado al borde de arriba, pero
es una miniatura de 371×268 y no se toca, porque ese `foco` lo comparten las
otras once.

### La galería, la página y el mapa de un lugar ya se conectan (v222)

Había dos puertas que no se comunicaban: la tarjeta abría las fotos y el
buscador abría la página. Ahora la galería trae «Ver página del lugar», el
nombre de la tarjeta es un enlace y el globo del mapa ilustrado también lleva.

- **`rutaFicha(id)`** es la única que arma `/lugar/` o `/en/place/`. El
  buscador tenía `/lugar/` fijo y sacaba del inglés.
- **Tres parámetros distintos, no mezclarlos.** `?lugar=ID` abre la galería y
  está IMPRESO en los QR: no se toca. `?lugar=ID&resenas=1` abre reseñas.
  `?mapa=ID` lleva al mapa ilustrado con ese punto abierto.
- El botón «Verlo en el mapa» solo sale si hay `mapaX` y no `mapaFuera`
  (97 de 116). Antes salía en todos y abría las fotos.
- **La galería ocupa una entrada del historial**, para que «Atrás» la cierre.
  Para cerrarla por código se usa `closeLightbox()`; `_ocultarLightbox()` es
  solo para cuando el historial ya se movió.
- Al volver con «Atrás» el listado recupera filtro y altura (sessionStorage).
- **`_irA()` usa un reloj, no ResizeObserver.** Las rutas cargan tarde y
  empujan el mapa 1.800 px; ResizeObserver no avisa en una pestaña de fondo y
  el salto quedaba en Rutas. Suelta en cuanto el visitante toca algo.

### El WhatsApp existía y no se veía (v223)

En las fichas el botón quedaba debajo de toda la descripción: en un celular no
aparecía al entrar. Ahora hay una barra fija abajo (`.barra`, solo hasta
700 px) con WhatsApp y «Cómo llegar».

- **El guía local sale en naturaleza y cultura**, en ficha y tarjeta, tenga o no
  número propio el lugar (La Peña y Soma muestran los dos). También donde falte
  coordenada. **No en servicios**: policía, alcaldía y salud no pasan por él.
- La regla está en DOS sitios y deben coincidir: `conGuia` en `gen_seo.js` y la
  tarjeta en `renderPlaces()` de `app.js`.
- Los clics cuentan como `whatsapp:guia-local`, no como contacto del lugar.

## 5. Principios del proyecto

1. **Datos de campo y de la comunidad, no de internet.** Lo que hay en línea
   sobre Labateca está desactualizado o mal.
2. **No inventar nada.** Ni coordenadas, ni horarios, ni nombres de lugares.
   Si no se sabe, se marca como pendiente o se dice que no se sabe. La IA del
   chat tiene esta regla en su prompt y una guarda dura que la obliga.
3. **Si el dueño no firmó, no entra.** Los negocios están porque quisieron.
   Ver `NO_AUTORIZADOS.md` (fuera de `files/`, no se publica) y las fotos
   retenidas en `notas_rest/`.
4. **Sin fotos de menores identificables** ni de terceros sin consentimiento.
5. **Nunca publicar cédulas.** Están en los formatos de Ley 1581, no en el sitio.
6. La salida cuando falta un dato es siempre **el guía local: 321 273 7469**.

---

## 6. Pendiente de verdad

- **Dominio propio.** Sigue en `labateca-turismo.labatecacolombia.workers.dev`.
  Al comprarlo: cambiar `SITIO` en `gen_seo.js`, `ALLOWED_ORIGINS` en los
  workers, y volver a correr los generadores.
- **Ruta del Café.** La cadena está completa y es caminable —Comité de
  Cafeteros, Cooperacafé (pesan, trillan y pagan de contado), Café BTK
  (tostión y empaque) y los cafés que la sirven—, y los horarios dejan una
  sola ventana: **sábado en la mañana**. Falta la ficha de una **finca
  cafetera**; sin ella la ruta no se publica. Es la ficha con más retorno
  del proyecto.
- **Levantar el páramo en campo.** La ruta existe como tarjeta «en
  preparación» y remite al guía. Laguna Negra y La Ovejera siguen sin
  coordenadas.
- **`/pueblo` lleva desde la v197 un aviso de «a la espera de verificación
  oficial»**, arriba del todo. No dice que la historia sea dudosa —las fuentes
  están enlazadas— sino que **ninguna entidad la ha revisado ni certificado**,
  que es distinto. Si algún día la Alcaldía o una academia lo revisa, se quita.
- **Traducir el cuerpo** de `libro` (18.710 palabras), `biblioteca` (1.545)
  y `proponer` (983).
- **De historia NO QUEDA NADA por traducir.** En las v207 a v211 entraron las
  nueve fichas que se pueden traducir: las cuatro que firma José, la
  *Peregrinación de Alpha* de Ancízar y las cuatro de Pabón. **Lo que falta
  no se traduce nunca** —las tres bajo derecho de cita, el acta de 1623 y el
  PDF externo—: ver «Qué se puede traducir, y qué no». La única que
  quedaría es `valle-de-las-angustias`. **Se buscó la fecha de muerte del
  autor el 12 de septiembre de 2026 y NO APARECE** —ni en la web, ni en
  catálogos, ni en las transcripciones del propio proyecto—. Ver abajo. En la v204 se tradujeron
  `viva`, `privacidad` y `terminos`, y en la v205 entró `/en/town`; el molde y
  los cinco pasos del cableado están arriba, en «Qué es bilingüe de verdad y
  qué no».
  **`biblioteca` no es una plantilla, es un dato:** su texto vive en
  `libro/fuentes.js` (901 palabras) y en `libro/cruces.js` (669), que también
  alimentan a `gen_anexos.js`, `gen_libro.js` y `gen_pueblo.js`. Traducirla
  es añadir una capa `en` a esos módulos compartidos, con respaldo al español
  para que nada se rompa mientras esté a medias.
  `proponer` es la más cara de su tamaño: son 270 líneas de JavaScript con
  sus cadenas dentro, así que la gemela **duplica lógica** y las dos copias
  se van a separar con el tiempo. Conviene sacar los textos a un objeto
  antes de traducirla.
- **`guias.json` ya no está vacío:** el guía local es **Ciro Montañez** (v213),
  con el mismo número que ya se publicaba. La sección se enciende sola. **Falta
  su formato de autorización firmado**, como el de cualquier colaborador: si no
  aparece, se quita la entrada y el teléfono vuelve a ir solo.
- **Segundo guía (v228, 28 dic 2026): Francisco Javier Peñaloza Jaimes, «Guatoso»**,
  350 637 1551, a pedido de José. José dio el visto bueno el 30 dic 2026; **falta su autorización firmada.** Sale en la
  sección de guías, en `guia.json` (chat) y por el enlace de `/lugares`. Los botones
  de cada ficha siguen yendo a Ciro (`CONFIG.guiaLocal`).
- **Falta la firma de los siete intermunicipales** de `conductores.json`
  (hoja 2 del registro). José decidió publicarlos igual: son empresas y rutas
  cuyos teléfonos y horarios ellas mismas hacen circular en avisos. Conviene
  recogerlas, y quedan dos hojas del registro (3 y 4) sin escanear.
- **Quedan las hojas 3 y 4 del registro sin escanear.** La 1 llegó dos veces:
  la segunda vez traía la fila 7 llena, que era Goyo. Vale la pena volver a
  pedirlas cuando se llenen más filas.
- **Los cinco avisos de Cotranal son provisionales.** José los publicó para
  que la tarjeta no quedara vacía, con el plan de **reemplazarlos por fotos
  de verdad del bus**. Cuando lleguen: hornear con `bake_transporte.py`,
  subir como `labateca/transporte-…`, cambiar el `foto` y **quitar el
  `fotoTipo`** —con eso el pie desaparece solo—. Falta también la del carro
  de Javier Arturo, que es el único sin imagen.
- **El formulario no llega por correo:** `web3formsKey` sigue en
  `"TU_ACCESS_KEY"`, así que `app.js` cae al respaldo de WhatsApp. El plan
  gratuito de Web3Forms son 250 envíos al mes; solo falta registrarse.
- **Google Search Console: VERIFICADO el 17 de octubre de 2026** (v220), por
  **prefijo de URL** y con la meta `google-site-verification` que está en el
  `<head>` de `index.html` —solo ahí, no en `CABEZA_COMUN`: la raíz es la
  única que la necesita—. **Esa línea no se borra**: si se quita, la propiedad
  se desverifica. Los otros métodos **no sirven aquí** y no hay que
  intentarlos: la propiedad de Dominio exige DNS y `workers.dev` está en la
  Public Suffix List; el archivo `googleXXXX.html` da 404 porque Workers
  Assets responde 307 a las rutas terminadas en `.html`; y Analytics y Tag
  Manager exigen instalar justo lo que se decidió no poner.
  El `sitemap.xml` se envió el mismo día: 299 URLs, servido con
  `Content-Type: application/xml` y sin redirecciones. **Queda esperar la
  primera lectura de Google**; hasta que ocurra, el panel muestra «No se ha
  podido obtener» con «Última lectura» vacía, que es lo normal y no es un
  fallo. Los informes de consultas tardan días en llenarse.
- **`/transporte` y `/en/transport` no miden los WhatsApp de los 12
  conductores.** Es el mismo fallo que la v220 arregló en las fichas. Ver «Las
  páginas de aterrizaje medían visitas y CERO contacto».
- **Reseñas en cero.** El sistema funciona; falta pedirlas. Revisar `/moderar`
  por si hay enviadas y sin aprobar.
- **Hospedaje: solo 3**, y el hotel principal dijo que no. Es el hueco de
  producto más grande de la guía.
- **73 fotos antiguas retenidas** esperando firmas de Ley 1581 —11 del primer
  lote y 62 del segundo—. Las 62 del segundo están listadas una por una en
  `notas_rest/retenidas.txt`: 24 con menores y 38 con adultos identificables.
  (Aquí decía 69, que eran las líneas del archivo, no las fotos.)


---

## 7. Datos del municipio (verificados)

Labateca, «volcanes de Dios» en lengua chitarera. Poblada como **pueblo de
indios el 19 de julio de 1623** por el oidor Juan de Villabona y Zubiaurre,
juntando trece capitanías indígenas; municipio desde **1930**. **7.123
habitantes** (DANE 2023), 253 km², **1.566 m s. n. m.**, ~20 °C, a 113 km de
Cúcuta (~3,5 h). Más de 2.000 ha en el **Páramo de Santurbán**. Patrona:
**Nuestra Señora de las Angustias**, aparecida en **Bochagá, vereda de
Toledo**. Casco urbano: 7.2996816, −72.49452.

**Himno:** letra de Adolfo León Capacho Peñaloza, música de **Pedro Rafael
Vera Bastos** (confirmado por José, sept. 2026; coincide con «Vivencias en mi
Pueblo», que lo imprime con sus créditos al pie), **interpretación de Carlos
Alberto Rojas** (corregido por José el 3 sep 2026; antes decía «profesor Iván
Delgado», que era el dato equivocado —no volver a ponerlo—), estrenado el 21 de
noviembre de 1997. El libro atribuía la
música a *Luis Raúl* Vera Bastos, el número 17 de la promoción de 1968: esa
anotación se quitó del manuscrito v24, el nombre del graduado se dejó como lo
trae el mosaico.

Historia documentada por **Silvano Pabón Villamizar** (UIS). Las fuentes están
transcritas en `LIBRO LABATECA/` y publicadas en `/historia/` y `/biblioteca`.
